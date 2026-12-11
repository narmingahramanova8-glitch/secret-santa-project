// POST /api/rpc (contracts/rpc-api.md): parse, rate-limit, authorize, run a pure operation, and save it
// with compare-and-set. Never logs bodies, tokens, names or wishlists (research R15).
import type { ErrorCode } from "../src/domain/api.js";
import type { Rng } from "../src/domain/random.js";
import { isSecret } from "../src/share/links.js";
import { eventKey, expirySeconds, isEventDoc, type EventDoc, type ServerParticipant } from "./eventDoc.js";
import * as ops from "./ops.js";
import { callerIp, checkRateLimit } from "./rateLimit.js";
import { hashToken, sameHash } from "./secrets.js";
import type { Store } from "./store/store.js";
import { matchView, meView, organizerView, publicView } from "./views.js";

export interface HandlerDeps {
  store: Store;
  now: () => number;
  rng: Rng;
  salt: string;
}

type Params = Record<string, unknown>;

interface Caller {
  me: ServerParticipant | null;
  /** Hash of the token in the request (participant token, or the claiming token for `claim`). */
  tokenHash: string | null;
  newTokenHash: string | null;
}

type Auth = "public" | "participant" | "organizer";
type Run = (doc: EventDoc, p: Params, caller: Caller, ctx: ops.Ctx) => ops.Done<unknown> | ops.Fail;

const ACTIONS: Record<string, { auth: Auth; run: Run }> = {
  getEvent: { auth: "public", run: () => ({ ok: true, doc: null, result: publicView }) },
  claim: { auth: "public", run: (doc, p, c, ctx) => ops.claim(doc, p.participantId, c.tokenHash!, ctx) },
  getMe: { auth: "participant", run: (_d, _p, c) => ({ ok: true, doc: null, result: (saved) => meView(saved, c.me!) }) },
  saveWishlist: { auth: "participant", run: (doc, p, c) => ops.saveWishlist(doc, c.me!, p.items) },
  revealMatch: {
    auth: "participant",
    run: (doc, _p, c, ctx) => {
      const done = ops.reveal(doc, c.me!, ctx);
      return done.ok ? { ...done, result: (saved) => matchView(saved, c.me!) } : done;
    },
  },
  getOrganizer: { auth: "organizer", run: () => ({ ok: true, doc: null, result: organizerView }) },
  updateDetails: { auth: "organizer", run: (doc, p) => ops.updateDetails(doc, p.details) },
  addParticipant: { auth: "organizer", run: (doc, p) => ops.addParticipant(doc, p.name, p.confirm) },
  renameParticipant: { auth: "organizer", run: (doc, p) => ops.renameParticipant(doc, p.participantId, p.name) },
  removeParticipant: { auth: "organizer", run: (doc, p, _c, ctx) => ops.removeParticipant(doc, p.participantId, p.confirm, ctx) },
  setExclusions: { auth: "organizer", run: (doc, p, _c, ctx) => ops.setExclusions(doc, p.exclusionsEnabled, p.exclusions, p.confirm, ctx) },
  resetClaim: { auth: "organizer", run: (doc, p, c, ctx) => ops.resetClaim(doc, p.participantId, c.newTokenHash, ctx) },
  draw: { auth: "organizer", run: (doc, _p, _c, ctx) => ops.draw(doc, ctx) },
};

const STATUS: Record<ErrorCode, number> = {
  invalid: 400,
  forbidden: 403,
  "not-found": 404,
  taken: 409,
  "not-allowed": 409,
  "confirm-required": 409,
  impossible: 422,
  "rate-limited": 429,
  "server-error": 500,
  busy: 503,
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

export function createHandler(deps: HandlerDeps) {
  const { store } = deps;

  async function readDoc(key: string): Promise<{ raw: string; doc: EventDoc } | null> {
    const raw = await store.get(key);
    if (raw === null) return null;
    const doc: unknown = JSON.parse(raw);
    if (!isEventDoc(doc)) throw new Error("unreadable event");
    return { raw, doc };
  }

  async function create(p: Params, nowIso: string): Promise<Response> {
    if (!isSecret(p.organizerToken)) return failure("invalid");
    const organizerHash = await hashToken(p.organizerToken);
    const doc = ops.createEvent(
      { eventId: p.eventId as string, organizerHash, details: p.details, names: p.names, exclusions: p.exclusions },
      { now: nowIso, rng: deps.rng },
    );
    if ("ok" in doc) return failure(doc.error, doc.detail);
    const key = eventKey(doc.id);
    if (await store.createIfAbsent(key, JSON.stringify(doc), expirySeconds(doc))) return success({ rev: doc.rev });
    // Same id again: a retry by the same organizer succeeds, anyone else is refused (FR-070).
    const existing = await readDoc(key);
    if (existing && sameHash(existing.doc.organizerHash, organizerHash)) return success({ rev: existing.doc.rev });
    return failure("invalid");
  }

  async function remove(p: Params): Promise<Response> {
    if (p.confirm !== true || !isSecret(p.organizerToken)) return failure(p.confirm !== true ? "invalid" : "forbidden");
    const key = eventKey(p.eventId as string);
    const found = await readDoc(key);
    if (!found) return success({});
    if (!sameHash(found.doc.organizerHash, await hashToken(p.organizerToken))) return failure("forbidden");
    await store.delete(key);
    return success({});
  }

  async function run(action: string, p: Params, nowIso: string): Promise<Response> {
    const spec = ACTIONS[action]!;
    const key = eventKey(p.eventId as string);

    // Hash once, before reading: the stored document holds only hashes (research R4).
    const caller: Caller = { me: null, tokenHash: null, newTokenHash: null };
    let organizerHash: string | null = null;
    if (spec.auth === "organizer") {
      if (!isSecret(p.organizerToken)) return failure("forbidden");
      organizerHash = await hashToken(p.organizerToken);
      if (action === "resetClaim" && p.newToken !== undefined) {
        if (!isSecret(p.newToken)) return failure("invalid");
        caller.newTokenHash = await hashToken(p.newToken);
      }
    } else if (spec.auth === "participant" || action === "claim") {
      if (!isSecret(p.token)) return failure(action === "claim" ? "invalid" : "forbidden");
      caller.tokenHash = await hashToken(p.token);
    }

    for (let attempt = 0; attempt < CAS_ATTEMPTS; attempt++) {
      const found = await readDoc(key);
      if (!found) return failure("not-found");
      const { raw, doc } = found;

      if (organizerHash !== null && !sameHash(doc.organizerHash, organizerHash)) return failure("forbidden");
      if (spec.auth === "participant") {
        caller.me = doc.participants.find((x) => sameHash(caller.tokenHash!, x.claimHash)) ?? null;
        if (!caller.me) return failure("forbidden");
      }

      const out = spec.run(doc, p, caller, { now: nowIso, rng: deps.rng });
      if (!out.ok) return failure(out.error, out.detail);
      if (out.doc === null) return success(out.result(doc));

      const next: EventDoc = { ...out.doc, rev: doc.rev + 1 };
      const newExpiry = next.expiresAt !== doc.expiresAt ? expirySeconds(next) : null;
      const cas = await store.compareAndSet(key, raw, JSON.stringify(next), newExpiry);
      if (cas === "ok") return success(out.result(next));
      if (cas === "missing") return failure("not-found");
      // "conflict": someone else wrote first; read again and re-apply (research R3).
    }
    return failure("busy");
  }

  return async function handle(request: Request): Promise<Response> {
    if (request.method !== "POST") return reply(405, { ok: false, error: "invalid" });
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
      action = typeof p.action === "string" ? p.action : "unknown";
      if (action !== "createEvent" && action !== "deleteEvent" && !(action in ACTIONS)) return failure("invalid");

      const nowMs = deps.now();
      if (!(await checkRateLimit(store, deps.salt, callerIp(request.headers), action, nowMs))) return failure("rate-limited");
      if (!isSecret(p.eventId)) return failure("invalid");

      const nowIso = new Date(nowMs).toISOString();
      if (action === "createEvent") return await create(p, nowIso);
      if (action === "deleteEvent") return await remove(p);
      return await run(action, p, nowIso);
    } catch {
      // Only the action name: never the body, tokens or personal data.
      console.error(`rpc ${action} failed`);
      return failure("server-error");
    }
  };
}
