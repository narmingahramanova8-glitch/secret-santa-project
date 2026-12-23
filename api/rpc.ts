// Vercel Function for POST /api/rpc. All logic lives in server/. The variables it needs are listed in
// specs/005-user-accounts/contracts/mail.md.
import { cryptoRng } from "../src/domain/random.js";
import { createHandler } from "../server/handler.js";
import { mailConfig, smtpMailer } from "../server/mail/smtpMailer.js";
import { upstashFromEnv } from "../server/store/upstashStore.js";

const env = process.env;
const store = upstashFromEnv(env);
const mail = mailConfig(env);
// Every account depends on this value, so there is no fallback, and a guessable one counts as missing.
const authSecret = env.AUTH_SECRET && env.AUTH_SECRET.length >= 32 ? env.AUTH_SECRET : null;

const missing = [
  store ? null : "the Redis variables",
  authSecret ? null : "AUTH_SECRET (at least 32 characters)",
  mail ? null : "SMTP_USER and SMTP_PASS (nobody can sign in without them)",
].filter(Boolean);
if (missing.length) console.error(`rpc: missing ${missing.join(", ")}`);

const handler =
  store && authSecret
    ? createHandler({
        store,
        mailer: mail && smtpMailer(mail),
        now: Date.now,
        rng: cryptoRng(),
        // A secret salt keeps hashed IPs unguessable; the Redis token is secret too, so it serves as a fallback.
        salt: env.RATE_LIMIT_SALT ?? env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN ?? "",
        authSecret,
        secureCookies: true,
      })
    : null;

/** Seconds. Sending a code gives up after 20, and a hung request should not run for the default of 300. */
export const config = { maxDuration: 30 };

export default {
  async fetch(request: Request): Promise<Response> {
    if (handler) return handler(request);
    return new Response(JSON.stringify({ ok: false, error: "server-error" }), {
      status: 500,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  },
};
