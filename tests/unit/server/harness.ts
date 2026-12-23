import { makeSeededRng } from "../../../src/domain/random";
import { createHandler } from "../../../server/handler";
import { createMemoryStore } from "../../../server/store/memoryStore";
import type { Store } from "../../../server/store/store";

export const EVENT = "AbCdEfGhIjKlMnOpQrStUv";
export const EVENT2 = "BbCdEfGhIjKlMnOpQrStUv";
/** The organizer, and players 1..n. Each name is an address and, unless told otherwise, one device. */
export const ORG = "org@example.com";
export const tok = (n: number) => `p${n}@example.com`;
/** A valid 22-character secret, for invite links and 004 tokens. */
export const secret = (n: number) => `sec${String(n).padStart(19, "0")}`;
export const AUTH_SECRET = "test-auth-secret";

type Body = Record<string, any>;

/** A handler over an in-memory store with a fixed clock, seeded randomness and a mailbox. */
export function harness(opts: { store?: Store; seed?: number; secure?: boolean } = {}) {
  let now = Date.parse("2026-12-11T10:00:00.000Z");
  const store = opts.store ?? createMemoryStore(() => now);
  const mail: { to: string; code: string }[] = [];
  const mailbox = { fail: false };
  const handler = createHandler({
    store,
    mailer: {
      sendCode: async (to, code) => {
        if (mailbox.fail) throw new Error("mail down");
        mail.push({ to, code });
      },
    },
    now: () => now,
    rng: makeSeededRng(opts.seed ?? 7),
    salt: "test-salt",
    authSecret: AUTH_SECRET,
    secureCookies: opts.secure ?? false,
  });
  /** Device → its cookie. */
  const jar = new Map<string, string>();

  const raw = (init: RequestInit, headers: Record<string, string> = {}) =>
    handler(new Request("http://app.test/api/rpc", { method: "POST", ...init, headers: { "content-type": "application/json", ...headers, ...(init.headers as Record<string, string>) } }));

  /** Send as a device (its cookie goes along and is updated), without signing it in first. */
  const send = async (body: Body, device?: string, ip = "1.1.1.1") => {
    const cookie = device ? jar.get(device) : undefined;
    const res = await raw({ body: JSON.stringify(body) }, { "x-forwarded-for": ip, ...(cookie ? { cookie } : {}) });
    const set = res.headers.get("set-cookie");
    if (device && set) {
      if (/Max-Age=0/.test(set)) jar.delete(device);
      else jar.set(device, set.split(";")[0]!);
    }
    return { status: res.status, body: (await res.json()) as Body, cookie: set };
  };

  const lastCode = (email: string) => mail.filter((m) => m.to === email).at(-1)!.code;

  /** Sign a device in to an address (the device is the address unless named). */
  const signIn = async (email: string, device = email, ip = "1.1.1.1") => {
    if (mail.some((m) => m.to === email)) now += 60_000; // past the wait for a new code
    const asked = await send({ action: "requestCode", email }, device, ip);
    if (asked.status !== 200) throw new Error(JSON.stringify(asked.body));
    const done = await send({ action: "verifyCode", email, code: lastCode(email) }, device, ip);
    if (done.status !== 200) throw new Error(JSON.stringify(done.body));
  };

  /** Send as `as` (an address or a device already signed in), signing it in when needed. No `as` = signed out. */
  const call = async ({ as, ...body }: Body, ip = "1.1.1.1") => {
    if (as && !jar.has(as)) await signIn(as);
    return send(body, as, ip);
  };

  return { store, mail, mailbox, jar, call, send, signIn, lastCode, raw, now: () => now, tick: (ms: number) => (now += ms) };
}

export type Harness = ReturnType<typeof harness>;

/** Create a standard event: names Ana, Ben, Cem, Dan unless given. */
export async function created(h: Harness, names = ["Ana", "Ben", "Cem", "Dan"], extra: Body = {}) {
  const res = await h.call({
    action: "createEvent",
    eventId: EVENT,
    as: ORG,
    details: { name: "Office Party", exchangeDate: "2026-12-20", budget: "$25", exclusionsEnabled: false },
    names,
    exclusions: [],
    ...extra,
  });
  if (res.status !== 200) throw new Error(JSON.stringify(res.body));
  const org = await h.call({ action: "getOrganizer", eventId: extra.eventId ?? EVENT, as: extra.as ?? ORG });
  const ids: string[] = org.body.participants.map((p: { id: string }) => p.id);
  return { ids };
}

/** Claim every name as players 1..n. */
export async function claimAll(h: Harness, ids: string[], eventId = EVENT) {
  for (const [i, id] of ids.entries()) {
    const r = await h.call({ action: "claim", eventId, participantId: id, as: tok(i + 1) });
    if (r.status !== 200) throw new Error(JSON.stringify(r.body));
  }
}

/** A standard event with everyone in and the names drawn. */
export async function drawn(h: Harness, names?: string[]) {
  const { ids } = await created(h, names);
  await claimAll(h, ids);
  const r = await h.call({ action: "draw", eventId: EVENT, as: ORG });
  if (r.status !== 200) throw new Error(JSON.stringify(r.body));
  return { ids };
}
