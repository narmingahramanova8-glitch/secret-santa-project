import { describe, expect, it } from "vitest";
import { callerIp, checkRateLimit, LIMITS } from "../../../server/rateLimit";
import { createMemoryStore } from "../../../server/store/memoryStore";

describe("caller IP (research R11)", () => {
  it("takes the first x-forwarded-for value, then x-real-ip, else local", () => {
    expect(callerIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
    expect(callerIp(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(callerIp(new Headers())).toBe("local");
  });
});

describe("rate limits", () => {
  it("allows createEvent 10 times an hour per caller", async () => {
    let t = 0;
    const store = createMemoryStore(() => t);
    const ok: boolean[] = [];
    for (let i = 0; i < 11; i++) ok.push(await checkRateLimit(store, "salt", "createEvent", "1.2.3.4", t));
    expect(ok.filter(Boolean)).toHaveLength(10);
    expect(ok[10]).toBe(false);
    // Another IP is unaffected; the next window starts fresh.
    expect(await checkRateLimit(store, "salt", "createEvent", "9.9.9.9", t)).toBe(true);
    t += 3_600_000;
    expect(await checkRateLimit(store, "salt", "createEvent", "1.2.3.4", t)).toBe(true);
  });

  it("keeps callers out of keys", async () => {
    const keys: string[] = [];
    const store = createMemoryStore(() => 0);
    const spy = { ...store, incrWindow: (k: string, s: number) => (keys.push(k), store.incrWindow(k, s)) };
    await checkRateLimit(spy, "salt", "claim", "1.2.3.4", 0);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(k).not.toContain("1.2.3.4");
  });

  it("has the documented limits", () => {
    expect(LIMITS.createEvent).toEqual({ max: 10, windowSeconds: 3600 });
    expect(LIMITS.claim).toEqual({ max: 30, windowSeconds: 600 });
    expect(LIMITS.account).toEqual({ max: 300, windowSeconds: 600 });
    expect(LIMITS.ip).toEqual({ max: 600, windowSeconds: 600 });
    expect(LIMITS.codeAddress).toEqual({ max: 5, windowSeconds: 3600 });
    expect(LIMITS.codeIp).toEqual({ max: 150, windowSeconds: 86_400 });
    // Half of Gmail's rolling daily limit of about 500, because two windows can meet in one rolling day.
    expect(LIMITS.codeTotal).toEqual({ max: 240, windowSeconds: 86_400 });
  });
});
