// Mounts the RPC handler at /api/rpc in `npm run dev` and `npm run preview` (research R10).
// Uses Redis when its variables are set, otherwise an in-memory store that empties on restart. Without a
// mailbox, sign-in codes are printed in the terminal.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Connect } from "vite";
import { cryptoRng } from "../src/domain/random.js";
import { createHandler } from "./handler.js";
import { consoleMailer } from "./mail/mailer.js";
import { mailConfig, smtpMailer } from "./mail/smtpMailer.js";
import { createMemoryStore } from "./store/memoryStore.js";
import { upstashFromEnv } from "./store/upstashStore.js";

export function rpcMiddleware(env: Record<string, string | undefined>): Connect.NextHandleFunction {
  const mail = mailConfig(env);
  const handler = createHandler({
    store: upstashFromEnv(env) ?? createMemoryStore(),
    mailer: mail ? smtpMailer(mail) : consoleMailer(),
    now: Date.now,
    rng: cryptoRng(),
    salt: env.RATE_LIMIT_SALT ?? "dev-salt",
    authSecret: env.AUTH_SECRET ?? "dev-only-secret",
    secureCookies: false,
  });

  const middleware: Connect.NextHandleFunction = (req: IncomingMessage, res: ServerResponse, next) => {
    const path = (req.url ?? "").split("?")[0]!;
    if (!path.endsWith("/api/rpc")) return next();
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
      // Dev callers on the LAN have no proxy in front: use the socket address like Vercel's header.
      if (!headers.has("x-forwarded-for") && req.socket.remoteAddress) headers.set("x-forwarded-for", req.socket.remoteAddress);
      const body = req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(chunks);
      handler(new Request(`http://localhost${path}`, { method: req.method, headers, body }))
        .then(async (response) => {
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        })
        .catch(() => {
          res.statusCode = 500;
          res.end();
        });
    });
  };

  return middleware;
}
