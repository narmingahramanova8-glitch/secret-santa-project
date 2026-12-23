// Signing in with a 6-digit code (specs/005-user-accounts, US1; research R5 and R7).
import type { ErrorCode } from "../src/domain/api.js";
import type { Rng } from "../src/domain/random.js";
import { cleanCode, normalizeEmail, validateEmail } from "../src/domain/validation.js";
import { openSession, type AccountDeps } from "./accounts.js";
import type { Mailer } from "./mail/mailer.js";
import { checkRateLimit, uncount } from "./rateLimit.js";
import { accountKey, keyedHash, sameHash } from "./secrets.js";

export interface SignInDeps extends AccountDeps {
  /** Null when no mailbox is configured. */
  mailer: Mailer | null;
  rng: Rng;
  salt: string;
}

interface CodeDoc {
  schemaVersion: 1;
  codeHash: string;
  requestedAt: string;
  /** False until the mail server has accepted the message. */
  sent: boolean;
  /** Wrong tries. */
  tries: number;
  used: boolean;
}

export type Outcome<R> = { ok: true; result: R } | { ok: false; error: ErrorCode; detail?: unknown };
const fail = (error: ErrorCode, detail?: unknown) => ({ ok: false, error, detail }) as const;

const VALID_MS = 10 * 60_000;
const RESEND_MS = 60_000;
/** Sending gives up after 20 seconds, so a code still "sending" after this was lost with its request. */
const SENDING_MS = 30_000;
const MAX_TRIES = 5;
const ATTEMPTS = 5;

function readCode(raw: string | null, nowMs: number): { doc: CodeDoc; age: number } | null {
  if (raw === null) return null;
  const doc = JSON.parse(raw) as CodeDoc;
  const age = nowMs - Date.parse(doc.requestedAt);
  return doc.schemaVersion === 1 && age <= VALID_MS ? { doc, age } : null;
}

const codeHash = (secret: string, key: string, code: string) => keyedHash(secret, `code:${key}:${code}`);

/** Email a new code. Says the same for new and known addresses (FR-010). */
export async function requestCode(deps: SignInDeps, rawEmail: unknown, ip: string, nowMs: number): Promise<Outcome<{ resendIn: number }>> {
  if (typeof rawEmail !== "string" || validateEmail(rawEmail)) return fail("invalid");
  const { store, mailer, salt } = deps;
  if (!mailer) return fail("mail-unavailable");
  const email = normalizeEmail(rawEmail);
  const id = await accountKey(deps.authSecret, email);
  const key = `ss:code:${id}`;

  const before = await store.get(key);
  const last = readCode(before, nowMs);
  if (last && last.age < RESEND_MS) {
    const resendIn = Math.ceil((RESEND_MS - last.age) / 1000);
    if (!last.doc.sent) {
      if (last.age < SENDING_MS) return fail("busy");
    } else if (last.doc.used || last.doc.tries >= MAX_TRIES) {
      return fail("rate-limited", { resendIn });
    } else {
      return { ok: true, result: { resendIn } };
    }
  }

  // Counted only here, where a message is really about to be sent. The network comes first, so one that is
  // over its limit cannot use up the codes of other people's addresses.
  if (!(await checkRateLimit(store, salt, "codeIp", ip, nowMs))) return fail("rate-limited");
  if (!(await checkRateLimit(store, salt, "codeAddress", id, nowMs))) return fail("rate-limited");
  if (!(await checkRateLimit(store, salt, "codeTotal", "all", nowMs))) return fail("mail-unavailable");

  const code = String(deps.rng(1_000_000)).padStart(6, "0");
  const doc: CodeDoc = {
    schemaVersion: 1,
    codeHash: await codeHash(deps.authSecret, id, code),
    requestedAt: new Date(nowMs).toISOString(),
    sent: false,
    tries: 0,
    used: false,
  };
  const raw = JSON.stringify(doc);
  const expiry = Math.ceil((nowMs + VALID_MS) / 1000);
  const replaced = before === null ? "missing" : await store.compareAndSet(key, before, raw, expiry);
  // Of several requests at the same moment, one writes its code and sends it.
  if (replaced === "conflict" || (replaced === "missing" && !(await store.createIfAbsent(key, raw, expiry)))) return fail("busy");

  try {
    await mailer.sendCode(email, code);
  } catch (e) {
    // The kind of failure only: messages from the mail server can contain the address.
    const { code: kind, responseCode } = (e ?? {}) as { code?: unknown; responseCode?: unknown };
    console.error(`mail failed: ${typeof kind === "string" ? kind : "unknown"} ${typeof responseCode === "number" ? responseCode : ""}`.trim());
    await store.delete(key);
    // Nothing arrived, so it costs neither the address nor the day. The network's count stays, as a brake.
    await uncount(store, salt, "codeAddress", id, nowMs);
    await uncount(store, salt, "codeTotal", "all", nowMs);
    return fail("mail-unavailable");
  }
  await store.compareAndSet(key, raw, JSON.stringify({ ...doc, sent: true }), null);
  return { ok: true, result: { resendIn: RESEND_MS / 1000 } };
}

/** Check a code and start a session. A code works once, and allows five wrong tries (FR-003). */
export async function verifyCode(deps: SignInDeps, rawEmail: unknown, rawCode: unknown, nowMs: number): Promise<Outcome<{ email: string; secret: string }>> {
  if (typeof rawEmail !== "string" || validateEmail(rawEmail)) return fail("invalid");
  const code = typeof rawCode === "string" ? cleanCode(rawCode) : null;
  if (code === null) return fail("invalid");
  const { store } = deps;
  const email = normalizeEmail(rawEmail);
  const id = await accountKey(deps.authSecret, email);
  const key = `ss:code:${id}`;
  const hash = await codeHash(deps.authSecret, id, code);

  for (let i = 0; i < ATTEMPTS; i++) {
    const raw = await store.get(key);
    const found = readCode(raw, nowMs);
    if (!found || !found.doc.sent || found.doc.used || found.doc.tries >= MAX_TRIES) return fail("code-expired");
    const right = sameHash(hash, found.doc.codeHash);
    const next: CodeDoc = right ? { ...found.doc, used: true } : { ...found.doc, tries: found.doc.tries + 1 };
    // Compare-and-set, so tries that arrive together are all counted and only one can use the code.
    const cas = await store.compareAndSet(key, raw!, JSON.stringify(next), null);
    if (cas !== "ok") continue;
    if (!right) return fail("code-wrong", { triesLeft: MAX_TRIES - next.tries });
    const secret = await openSession(deps, email, new Date(nowMs).toISOString());
    return secret ? { ok: true, result: { email, secret } } : fail("busy");
  }
  return fail("busy");
}
