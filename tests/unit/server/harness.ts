import { makeSeededRng } from "../../../src/domain/random";
import { createHandler } from "../../../server/handler";
import { createMemoryStore } from "../../../server/store/memoryStore";
import type { Store } from "../../../server/store/store";

export const EVENT = "AbCdEfGhIjKlMnOpQrStUv";
export const ORG = "OrGaNiZeRtOkEn12345678";
/** Distinct, valid 22-character tokens. */
export const tok = (n: number) => `tok${String(n).padStart(19, "0")}`;

/** A handler over an in-memory store with a fixed clock and seeded randomness. */
export function harness(opts: { store?: Store; seed?: number } = {}) {
  let now = Date.parse("2026-12-11T10:00:00.000Z");
  const store = opts.store ?? createMemoryStore(() => now);
  const handler = createHandler({ store, now: () => now, rng: makeSeededRng(opts.seed ?? 7), salt: "test-salt" });
  const raw = (init: RequestInit, headers: Record<string, string> = {}) =>
    handler(new Request("http://app.test/api/rpc", { method: "POST", ...init, headers: { "content-type": "application/json", ...headers, ...(init.headers as Record<string, string>) } }));
  const call = async (body: Record<string, unknown>, ip = "1.1.1.1") => {
    const res = await raw({ body: JSON.stringify(body) }, { "x-forwarded-for": ip });
    return { status: res.status, body: (await res.json()) as Record<string, any> };
  };
  return { store, call, raw, tick: (ms: number) => (now += ms) };
}

/** Create a standard event: names Ana, Ben, Cem, Dan unless given. */
export async function created(h: ReturnType<typeof harness>, names = ["Ana", "Ben", "Cem", "Dan"], extra: Record<string, unknown> = {}) {
  const res = await h.call({
    action: "createEvent",
    eventId: EVENT,
    organizerToken: ORG,
    details: { name: "Office Party", exchangeDate: "2026-12-20", budget: "$25", exclusionsEnabled: false },
    names,
    exclusions: [],
    ...extra,
  });
  if (res.status !== 200) throw new Error(JSON.stringify(res.body));
  const org = await h.call({ action: "getOrganizer", eventId: EVENT, organizerToken: ORG });
  const ids: string[] = org.body.participants.map((p: { id: string }) => p.id);
  return { ids };
}

/** Claim every name with tokens tok(1..n). */
export async function claimAll(h: ReturnType<typeof harness>, ids: string[]) {
  for (const [i, id] of ids.entries()) {
    const r = await h.call({ action: "claim", eventId: EVENT, participantId: id, token: tok(i + 1) });
    if (r.status !== 200) throw new Error(JSON.stringify(r.body));
  }
}
