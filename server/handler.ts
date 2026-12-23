// POST /api/rpc (specs/005-user-accounts/contracts/rpc-api.md): parse, find the caller, rate-limit,
// authorize, run a pure operation, and save it with compare-and-set. Never logs bodies, cookies,
// addresses, codes, names or wishlists.
import type { ErrorCode } from "../src/domain/api.js";
import { isSecret } from "../src/share/links.js";
import { authenticate, closeSession, deleteAccount, listEvents, rememberEvent, stillThere, touch, type Caller } from "./accounts.js";
import { eventKey, expirySeconds, readEventDoc, type EventDoc, type ServerParticipant } from "./eventDoc.js";
import * as ops from "./ops.js";
import { callerIp, checkRateLimit } from "./rateLimit.js";
import { hashToken } from "./secrets.js";
import { clearSessionCookie, sessionCookie } from "./session.js";
import { requestCode, verifyCode, type SignInDeps } from "./signIn.js";
import { matchView, meView, organizerView, publicCard, publicView } from "./views.js";

export interface HandlerDeps extends SignInDeps {
  now: () => number;
  /** Send the cookie over https only. Off in development, which also runs over plain http on the LAN. */
  secureCookies: boolean;
}

type Params = Record<string, unknown>;

/** What an operation on an event may use besides the document and the params. */
interface Who {
  accountId: string;
  /** The caller's own name, for participant actions. */
  me: ServerParticipant | null;
  /** Hash of the secret in the request: an invite, or a feature 004 token. */
  tokenHash: string | null;
}

type Run = (doc: EventDoc, p: Params, who: Who, ctx: ops.Ctx) => ops.Done<unknown> | ops.Fail;

interface EventAction {
  /** `account`: anyone signed in. The other two are roles in this event. */
  access: "account" | "participant" | "organizer";
  /** The param that holds a secret, if there is one. */
  token?: (p: Params) => unknown;
  run: Run;
}

const oldToken = (p: Params) => (p.organizerToken !== undefined ? p.organizerToken : p.token);

const EVENT_ACTIONS: Record<string, EventAction> = {
  getEvent: { access: "account", run: (_d, _p, who) => ({ ok: true, doc: null, result: (saved) => publicView(saved, who.accountId) }) },
  claim: { access: "account", run: (doc, p, who, ctx) => ops.claim(doc, p.participantId, who.accountId, ctx) },
  adopt: {
    access: "account",
    token: oldToken,
    run: (doc, p, who) => ops.adopt(doc, who.accountId, p.organizerToken !== undefined ? "organizer" : "participant", who.tokenHash!),
  },
  getInvite: { access: "account", token: (p) => p.inviteToken, run: (doc, _p, who) => ops.getInvite(doc, who.tokenHash!, who.accountId) },
  acceptInvite: { access: "account", token: (p) => p.inviteToken, run: (doc, _p, who, ctx) => ops.acceptInvite(doc, who.tokenHash!, who.accountId, ctx) },

  getMe: { access: "participant", run: (_d, _p, who) => ({ ok: true, doc: null, result: (saved) => meView(saved, who.me!) }) },
  saveWishlist: { access: "participant", run: (doc, p, who) => ops.saveWishlist(doc, who.me!, p.items) },
  revealMatch: {
    access: "participant",
    run: (doc, _p, who, ctx) => {
      const done = ops.reveal(doc, who.me!, ctx);
      return done.ok ? { ...done, result: (saved) => matchView(saved, who.me!) } : done;
    },
  },

  getOrganizer: { access: "organizer", run: () => ({ ok: true, doc: null, result: organizerView }) },
  updateDetails: { access: "organizer", run: (doc, p) => ops.updateDetails(doc, p.details) },
  addParticipant: { access: "organizer", run: (doc, p) => ops.addParticipant(doc, p.name, p.confirm) },
  renameParticipant: { access: "organizer", run: (doc, p) => ops.renameParticipant(doc, p.participantId, p.name) },
  removeParticipant: { access: "organizer", run: (doc, p, _w, ctx) => ops.removeParticipant(doc, p.participantId, p.confirm, ctx) },
  setExclusions: { access: "organizer", run: (doc, p, _w, ctx) => ops.setExclusions(doc, p.exclusionsEnabled, p.exclusions, p.confirm, ctx) },
  resetClaim: {
    access: "organizer",
    // Optional, because before the draw a reset simply frees the name.
    token: (p) => p.inviteToken,
    run: (doc, p, who) => ops.resetClaim(doc, p.participantId, who.tokenHash),
  },
  draw: { access: "organizer", run: (doc, _p, _w, ctx) => ops.draw(doc, ctx) },
};

const ACCOUNT_ACTIONS = new Set(["requestCode", "verifyCode", "getAccount", "signOut", "deleteAccount"]);
const KNOWN = new Set([...ACCOUNT_ACTIONS, ...Object.keys(EVENT_ACTIONS), "createEvent", "deleteEvent"]);
/** These work without an account. `getEvent` then answers with the event's name and date only. */
const OPEN = new Set(["requestCode", "verifyCode", "signOut", "getEvent"]);

const STATUS: Record<ErrorCode, number> = {
  invalid: 400,
  "code-wrong": 400,
  "code-expired": 400,
  "signed-out": 401,
  forbidden: 403,
  "not-found": 404,
  taken: 409,
  "not-allowed": 409,
  "confirm-required": 409,
  impossible: 422,
  "rate-limited": 429,
  "server-error": 500,
  busy: 503,
  "mail-unavailable": 503,
};

const MAX_BODY = 64 * 1024;
const CAS_ATTEMPTS = 3;

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

const failure = (error: ErrorCode, detail?: unknown) =>
  reply(STATUS[error], detail === undefined ? { ok: false, error } : { ok: false, error, detail });
const success = (result: unknown) => reply(200, { ok: true, ...(result as object) });

function withCookie(response: Response, cookie: string): Response {
  response.headers.set("set-cookie", cookie);
  return response;
}

export function createHandler(deps: HandlerDeps) {
  const { store } = deps;

  async function readDoc(key: string): Promise<{ raw: string; doc: EventDoc } | null> {
    const raw = await store.get(key);
    return raw === null ? null : { raw, doc: readEventDoc(raw) };
  }

  /** Put the event in the caller's list before giving them a role in it. A failure answers the request. */
  async function remember(caller: Caller, doc: EventDoc, nowIso: string): Promise<Response | null> {
    const done = await rememberEvent(store, caller, doc.id, doc.expiresAt, nowIso);
    if (done === "full") return failure("not-allowed", { reason: "too-many-events" });
    return done === "busy" || done === "signed-out" ? failure(done) : null;
  }

  async function create(p: Params, caller: Caller, nowIso: string): Promise<Response> {
    const doc = ops.createEvent(
      { eventId: p.eventId as string, ownerId: caller.doc.id, details: p.details, names: p.names, exclusions: p.exclusions },
      { now: nowIso, rng: deps.rng },
    );
    if ("ok" in doc) return failure(doc.error, doc.detail);
    const problem = await remember(caller, doc, nowIso);
    if (problem) return problem;
    const key = eventKey(doc.id);
    if (await store.createIfAbsent(key, JSON.stringify(doc), expirySeconds(doc))) {
      if (await stillThere(store, caller, nowIso)) return success({ rev: doc.rev });
      await store.delete(key);
      return failure("signed-out");
    }
    // Same id again: a retry by the same account succeeds, anyone else is refused.
    const existing = await readDoc(key);
    return existing?.doc.ownerId === caller.doc.id ? success({ rev: existing.doc.rev }) : failure("invalid");
  }

  async function remove(p: Params, caller: Caller): Promise<Response> {
    if (p.confirm !== true) return failure("invalid");
    const key = eventKey(p.eventId as string);
    const found = await readDoc(key);
    if (!found) return success({});
    if (found.doc.ownerId !== caller.doc.id) return failure("forbidden");
    await store.delete(key);
    return success({});
  }

  async function run(action: string, p: Params, caller: Caller, nowIso: string): Promise<Response> {
    const spec = EVENT_ACTIONS[action]!;
    const key = eventKey(p.eventId as string);
    const accountId = caller.doc.id;
    const who: Who = { accountId, me: null, tokenHash: null };
    const token = spec.token?.(p);
    const tokenIsBad = spec.token !== undefined && !isSecret(token) && !(action === "resetClaim" && token === undefined);
    if (!tokenIsBad && isSecret(token)) who.tokenHash = await hashToken(token);

    for (let attempt = 0; attempt < CAS_ATTEMPTS; attempt++) {
      const found = await readDoc(key);
      if (!found) return failure("not-found");
      const { raw, doc } = found;

      const organizer = doc.ownerId === accountId;
      who.me = doc.participants.find((x) => x.accountId === accountId) ?? null;
      if ((spec.access === "organizer" && !organizer) || (spec.access === "participant" && !who.me)) return failure("forbidden");
      if (tokenIsBad) return failure("invalid");

      const out = spec.run(doc, p, who, { now: nowIso, rng: deps.rng });
      if (!out.ok) return failure(out.error, out.detail);
      if (out.doc === null) {
        // Opening an event also mends the list, should it ever miss one. Never a reason to fail.
        if (organizer || who.me) await rememberEvent(store, caller, doc.id, doc.expiresAt, nowIso);
        return success(out.result(doc));
      }

      const next: EventDoc = { ...out.doc, rev: doc.rev + 1 };
      if (spec.access === "account") {
        const problem = await remember(caller, next, nowIso);
        if (problem) return problem;
      }
      const newExpiry = next.expiresAt !== doc.expiresAt ? expirySeconds(next) : null;
      const saved = JSON.stringify(next);
      const cas = await store.compareAndSet(key, raw, saved, newExpiry);
      if (cas === "ok") {
        if (spec.access !== "account" || (await stillThere(store, caller, nowIso))) return success(out.result(next));
        await store.compareAndSet(key, saved, JSON.stringify({ ...doc, rev: next.rev + 1 }), null);
        return failure("signed-out");
      }
      if (cas === "missing") return failure("not-found");
      // "conflict": someone else wrote first; read again and re-apply (004 research R3).
    }
    return failure("busy");
  }

  async function account(action: string, p: Params, caller: Caller | null, ip: string, nowMs: number): Promise<Response> {
    const nowIso = new Date(nowMs).toISOString();
    if (action === "requestCode") {
      const out = await requestCode(deps, p.email, ip, nowMs);
      return out.ok ? success(out.result) : failure(out.error, out.detail);
    }
    if (action === "verifyCode") {
      const out = await verifyCode(deps, p.email, p.code, nowMs);
      return out.ok ? withCookie(success({ email: out.result.email }), sessionCookie(out.result, deps.secureCookies)) : failure(out.error, out.detail);
    }
    if (action === "getAccount") return success({ email: caller!.email, events: await listEvents(store, caller!, nowIso) });
    if (action === "deleteAccount" && p.confirm !== true) return failure("confirm-required");
    const named = new Set(Array.isArray(p.events) ? p.events.filter((e) => typeof e === "string") : []);
    const done = action === "deleteAccount" ? await deleteAccount(store, caller!, named, nowIso) : caller && (await closeSession(store, caller, nowIso));
    if (done === "unnamed") return failure("confirm-required");
    return done === "busy" ? failure("busy") : withCookie(success({}), clearSessionCookie(deps.secureCookies));
  }

  /** Signed out, a group link shows only what the event is (FR-024). */
  async function card(p: Params): Promise<Response> {
    const found = await readDoc(eventKey(p.eventId as string));
    return found ? success(publicCard(found.doc)) : failure("not-found");
  }

  return async function handle(request: Request): Promise<Response> {
    if (request.method !== "POST") return reply(405, { ok: false, error: "invalid" });
    // Other sites cannot send this type without permission, so they cannot use the visitor's cookie (research R1).
    if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return failure("invalid");
    let action = "unknown";
    try {
      const text = await request.text();
      if (text.length > MAX_BODY) return failure("invalid");
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch {
        return failure("invalid");
      }
      if (typeof body !== "object" || body === null || Array.isArray(body)) return failure("invalid");
      const p = body as Params;
      if (typeof p.action !== "string" || !KNOWN.has(p.action)) return failure("invalid");
      action = p.action;

      const nowMs = deps.now();
      const nowIso = new Date(nowMs).toISOString();
      const ip = callerIp(request.headers);
      const caller = await authenticate(deps, request.headers, nowIso);
      const allowed = (limit: "account" | "ip" | "createEvent" | "claim") =>
        checkRateLimit(store, deps.salt, limit, caller ? caller.doc.id : ip, nowMs);
      if (!(await allowed(caller ? "account" : "ip"))) return failure("rate-limited");
      if (!caller && !OPEN.has(action)) return failure("signed-out");
      // The page was opened for another account: this browser has since signed out, or in as someone else.
      if (p.account !== undefined && p.account !== caller?.email) return failure("signed-out");
      if ((action === "createEvent" || action === "claim") && !(await allowed(action))) return failure("rate-limited");

      const renew = caller !== null && (await touch(store, caller, nowIso));
      let response: Response;
      if (ACCOUNT_ACTIONS.has(action)) response = await account(action, p, caller, ip, nowMs);
      else if (!isSecret(p.eventId)) response = failure("invalid");
      else if (!caller) response = await card(p);
      else if (action === "createEvent") response = await create(p, caller, nowIso);
      else if (action === "deleteEvent") response = await remove(p, caller);
      else response = await run(action, p, caller, nowIso);
      return renew && caller && !response.headers.has("set-cookie") ? withCookie(response, sessionCookie(caller, deps.secureCookies)) : response;
    } catch {
      // Only the action name: never the body, the cookie or personal data.
      console.error(`rpc ${action} failed`);
      return failure("server-error");
    }
  };
}
