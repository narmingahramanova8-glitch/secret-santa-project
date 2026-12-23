// In-memory store for `npm run dev`, `npm run preview` and tests (research R10). Data is lost on restart.
import type { CasResult, Store } from "./store.js";

export function createMemoryStore(now: () => number = Date.now): Store & { keys(): string[] } {
  const data = new Map<string, { value: string; expiresAt: number | null }>();
  const live = (key: string) => {
    const e = data.get(key);
    if (e && e.expiresAt !== null && e.expiresAt <= now()) {
      data.delete(key);
      return undefined;
    }
    return e;
  };
  return {
    async get(key) {
      return live(key)?.value ?? null;
    },
    async getMany(keys) {
      return keys.map((key) => live(key)?.value ?? null);
    },
    async createIfAbsent(key, value, expireAtSec) {
      if (live(key)) return false;
      data.set(key, { value, expiresAt: expireAtSec * 1000 });
      return true;
    },
    async compareAndSet(key, expected, value, expireAtSec): Promise<CasResult> {
      const e = live(key);
      if (!e) return "missing";
      if (e.value !== expected) return "conflict";
      data.set(key, { value, expiresAt: expireAtSec === null ? e.expiresAt : expireAtSec * 1000 });
      return "ok";
    },
    async delete(key) {
      data.delete(key);
    },
    async incrWindow(key, windowSeconds) {
      const e = live(key);
      const n = (e ? Number(e.value) : 0) + 1;
      data.set(key, { value: String(n), expiresAt: e ? e.expiresAt : now() + windowSeconds * 1000 });
      return n;
    },
    async decrWindow(key) {
      const e = live(key);
      if (e) data.set(key, { ...e, value: String(Number(e.value) - 1) });
    },
    /** For tests. */
    keys: () => [...data.keys()].filter((key) => live(key)),
  };
}
