// Vercel Function for POST /api/rpc (plan.md, research R1). All logic lives in server/.
import { cryptoRng } from "../src/domain/random.js";
import { createHandler } from "../server/handler.js";
import { upstashFromEnv } from "../server/store/upstashStore.js";

const env = process.env;
const store = upstashFromEnv(env);
const handler = store
  ? createHandler({
      store,
      now: Date.now,
      rng: cryptoRng(),
      // A secret salt keeps hashed IPs unguessable; the Redis token is secret too, so it serves as a fallback.
      salt: env.RATE_LIMIT_SALT ?? env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN ?? "",
    })
  : null;

export default {
  async fetch(request: Request): Promise<Response> {
    if (handler) return handler(request);
    console.error("rpc: no Redis store configured");
    return new Response(JSON.stringify({ ok: false, error: "server-error" }), {
      status: 500,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  },
};
