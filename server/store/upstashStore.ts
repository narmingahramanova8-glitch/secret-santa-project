// Upstash Redis over its REST API with plain fetch (research R2): POST a JSON command array with a
// Bearer token. Configure with either variable pair, as the Vercel Marketplace may inject:
//   KV_REST_API_URL / KV_REST_API_TOKEN, or UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.
// RATE_LIMIT_SALT is a random string used to hash caller IPs (research R11).
import type { CasResult, Store } from "./store.js";

/** Replace only if the stored text is unchanged; keep the TTL unless a new EXAT is given. */
const CAS_SCRIPT = `local cur = redis.call('GET', KEYS[1])
if not cur then return -1 end
if cur ~= ARGV[1] then return 0 end
if ARGV[3] == '' then redis.call('SET', KEYS[1], ARGV[2], 'KEEPTTL') else redis.call('SET', KEYS[1], ARGV[2], 'EXAT', ARGV[3]) end
return 1`;

const INCR_SCRIPT = `local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return n`;

/** Only while the counter exists: a bare DECR would leave a new one that never expires. */
const DECR_SCRIPT = `if redis.call('EXISTS', KEYS[1]) == 1 then redis.call('DECR', KEYS[1]) end
return 1`;

type FetchFn = (url: string | URL | Request, init?: RequestInit) => Promise<Response>;

export function createUpstashStore({ url, token, fetchFn = fetch }: { url: string; token: string; fetchFn?: FetchFn }): Store {
  const run = async (command: (string | number)[]): Promise<unknown> => {
    const res = await fetchFn(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(command),
    });
    const body = (await res.json().catch(() => ({}))) as { result?: unknown; error?: string };
    if (!res.ok || body.error !== undefined) throw new Error(`Redis ${command[0]} failed`);
    return body.result ?? null;
  };

  return {
    async get(key) {
      const v = await run(["GET", key]);
      return typeof v === "string" ? v : null;
    },
    async getMany(keys) {
      if (!keys.length) return [];
      const values = (await run(["MGET", ...keys])) as unknown[];
      return keys.map((_, i) => (typeof values[i] === "string" ? values[i] : null));
    },
    async createIfAbsent(key, value, expireAtSec) {
      return (await run(["SET", key, value, "NX", "EXAT", expireAtSec])) === "OK";
    },
    async compareAndSet(key, expected, value, expireAtSec): Promise<CasResult> {
      const r = Number(await run(["EVAL", CAS_SCRIPT, 1, key, expected, value, expireAtSec === null ? "" : String(expireAtSec)]));
      return r === 1 ? "ok" : r === 0 ? "conflict" : "missing";
    },
    async delete(key) {
      await run(["DEL", key]);
    },
    async incrWindow(key, windowSeconds) {
      return Number(await run(["EVAL", INCR_SCRIPT, 1, key, windowSeconds]));
    },
    async decrWindow(key) {
      await run(["EVAL", DECR_SCRIPT, 1, key]);
    },
  };
}

/** Build the store from the environment, or null when no Redis is configured. */
export function upstashFromEnv(env: Record<string, string | undefined>): Store | null {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? createUpstashStore({ url, token }) : null;
}
