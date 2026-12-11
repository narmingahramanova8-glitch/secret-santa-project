// Group, personal and organizer links (specs/004-online-draw/contracts/links.md).
// Everything after "#" stays in the browser and is never sent to a server.

const SECRET_RE = /^[A-Za-z0-9_-]{22}$/;

/** 128 random bits as 22 base64url characters. getRandomValues also works on plain-http LAN addresses. */
export function newSecret(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const isSecret = (v: unknown): v is string => typeof v === "string" && SECRET_RE.test(v);

export const groupLink = (base: string, eventId: string) => `${base}#/e/${eventId}`;
export const personalLink = (base: string, eventId: string, token: string) => `${base}#/p/${eventId}/${token}`;
export const organizerLink = (base: string, eventId: string, token: string) => `${base}#/o/${eventId}/${token}`;

/** The page address without its hash: where links point. */
export function appBase(loc: Pick<Location, "origin" | "pathname">): string {
  return `${loc.origin}${loc.pathname}`;
}

export type Route =
  | { kind: "home" }
  | { kind: "new" }
  | { kind: "group"; eventId: string }
  | { kind: "personal"; eventId: string; token: string }
  | { kind: "organizer"; eventId: string; token: string }
  | { kind: "old" }
  | { kind: "broken" };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, "");
  if (path === "" || path === "/") return { kind: "home" };
  if (path === "/new") return { kind: "new" };
  if (path.startsWith("/r/")) return { kind: "old" };
  const parts = path.split("/").slice(1);
  const [kind, id, token, ...rest] = parts;
  if (rest.length || !isSecret(id)) return { kind: "broken" };
  if (kind === "e" && token === undefined) return { kind: "group", eventId: id };
  if ((kind === "p" || kind === "o") && isSecret(token)) {
    return { kind: kind === "p" ? "personal" : "organizer", eventId: id, token };
  }
  return { kind: "broken" };
}
