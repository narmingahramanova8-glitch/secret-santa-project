// Tokens are stored only as SHA-256 hashes (research R4).

export async function hashToken(token: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time comparison of two hex hashes. */
export function sameHash(a: string, b: string | null): boolean {
  if (b === null || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function hmac(secret: string, text: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await globalThis.crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

/** HMAC-SHA256 as hex: for values short enough to guess, such as 6-digit codes (005 research R7). */
export async function keyedHash(secret: string, text: string): Promise<string> {
  return Array.from(await hmac(secret, text), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** What an address is stored under. It cannot be turned back into the address (005 research R2). */
export async function accountKey(secret: string, email: string): Promise<string> {
  return base64url((await hmac(secret, `email:${email}`)).slice(0, 16));
}
