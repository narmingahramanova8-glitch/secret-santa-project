// Fixed-window limits (004 research R11, 005 research R5 and R6). Callers are hashed with a secret salt,
// so neither an IP nor an account can be read from a key.
import { hashToken } from "./secrets.js";
import type { Store } from "./store/store.js";

export const LIMITS = {
  /** Every signed-in request, per account: people on one network do not block each other. */
  account: { max: 300, windowSeconds: 600 },
  /** Every signed-out request, per IP. */
  ip: { max: 600, windowSeconds: 600 },
  createEvent: { max: 10, windowSeconds: 3600 },
  claim: { max: 30, windowSeconds: 600 },
  codeAddress: { max: 5, windowSeconds: 3600 },
  codeIp: { max: 150, windowSeconds: 86_400 },
  codeTotal: { max: 240, windowSeconds: 86_400 },
} as const;

export type Limit = keyof typeof LIMITS;

export function callerIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "local";
}

async function windowKey(salt: string, limit: Limit, who: string, nowMs: number): Promise<string> {
  const caller = (await hashToken(`${salt}:${who}`)).slice(0, 32);
  return `ss:rl:${limit}:${caller}:${Math.floor(nowMs / (LIMITS[limit].windowSeconds * 1000))}`;
}

/** Counts this call; true while the caller is within the limit. */
export async function checkRateLimit(store: Store, salt: string, limit: Limit, who: string, nowMs: number): Promise<boolean> {
  const { max, windowSeconds } = LIMITS[limit];
  return (await store.incrWindow(await windowKey(salt, limit, who, nowMs), windowSeconds)) <= max;
}

/** Takes back a call that `checkRateLimit` counted at the same `nowMs`. */
export const uncount = async (store: Store, salt: string, limit: Limit, who: string, nowMs: number): Promise<void> =>
  store.decrWindow(await windowKey(salt, limit, who, nowMs));
