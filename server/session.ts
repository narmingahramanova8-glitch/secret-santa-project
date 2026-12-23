// The session cookie (specs/005-user-accounts/contracts/rpc-api.md, research R1):
// `<secret>.<base64url(address)>`. The server keeps only the secret's hash, and never the address.
import { normalizeEmail, validateEmail } from "../src/domain/validation.js";
import { isSecret } from "../src/share/links.js";

export interface Session {
  secret: string;
  email: string;
}

const NAME = "ss_session";
export const SESSION_DAYS = 90;

const encode = (text: string) => btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function decode(text: string): string | null {
  if (!/^[\w-]+$/.test(text)) return null;
  try {
    return atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    return null;
  }
}

/** The session in the request, or null. Whether it is still valid is for the account document to say. */
export function readSession(headers: Headers): Session | null {
  const pair = (headers.get("cookie") ?? "").split(";").map((c) => c.trim()).find((c) => c.startsWith(`${NAME}=`));
  const [secret, encoded, ...rest] = (pair ?? "").slice(NAME.length + 1).split(".");
  if (!isSecret(secret) || !encoded || rest.length) return null;
  const email = decode(encoded);
  if (email === null || validateEmail(email) || normalizeEmail(email) !== email) return null;
  return { secret, email };
}

const cookie = (value: string, maxAge: number, secure: boolean) =>
  `${NAME}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;

/** Addresses are plain ASCII (validateEmail), so base64 needs no further encoding. */
export const sessionCookie = (s: Session, secure: boolean) => cookie(`${s.secret}.${encode(s.email)}`, SESSION_DAYS * 86_400, secure);
export const clearSessionCookie = (secure: boolean) => cookie("", 0, secure);
