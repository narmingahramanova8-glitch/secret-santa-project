// Fixed-window limits per caller (research R11). IPs are hashed with a secret salt and never stored.
import { hashToken } from "./secrets.js";
import type { Store } from "./store/store.js";

export const LIMITS_BY_ACTION = {
  createEvent: { max: 10, windowSeconds: 3600 },
  claim: { max: 30, windowSeconds: 600 },
  all: { max: 300, windowSeconds: 600 },
} as const;

export function callerIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "local";
}

/** True when the call is allowed. Counts the call against "all" and, if it has one, its own limit. */
export async function checkRateLimit(store: Store, salt: string, ip: string, action: string, nowMs: number): Promise<boolean> {
  const who = (await hashToken(`${salt}:${ip}`)).slice(0, 32);
  const buckets: (keyof typeof LIMITS_BY_ACTION)[] = ["all"];
  if (action === "createEvent" || action === "claim") buckets.push(action);
  for (const bucket of buckets) {
    const { max, windowSeconds } = LIMITS_BY_ACTION[bucket];
    const window = Math.floor(nowMs / (windowSeconds * 1000));
    const n = await store.incrWindow(`ss:rl:${bucket}:${who}:${window}`, windowSeconds);
    if (n > max) return false;
  }
  return true;
}
