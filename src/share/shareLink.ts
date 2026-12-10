import { LIMITS, type AppState, type Id } from "../domain/types";

/** contracts/share-link.md. Only one participant's own assignment. */
export interface SharePayloadV1 {
  v: 1;
  e: string;
  d: string | null;
  b: string;
  g: string;
  r: string;
  w: string;
  t: string;
}

export type DecodeResult = { ok: true; payload: SharePayloadV1 } | { ok: false; error: "broken" | "newer" };

export const SHARE_ROUTE = "#/r/";
const MAX_PAYLOAD_CHARS = 8000;
const KEYS = ["v", "e", "d", "b", "g", "r", "w", "t"] as const;

export function makeSharePayload(state: AppState, giverId: Id, today: string): SharePayloadV1 | null {
  const recipientId = state.draw?.assignments[giverId];
  const giver = state.participants.find((p) => p.id === giverId);
  const recipient = state.participants.find((p) => p.id === recipientId);
  if (!giver || !recipient) return null;
  return {
    v: 1,
    e: state.event.name,
    d: state.event.exchangeDate,
    b: state.event.budget,
    g: giver.name,
    r: recipient.name,
    w: recipient.wishlist,
    t: today,
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1) throw new Error("bad base64url");
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function encodePayload(p: SharePayloadV1): string {
  const ordered = Object.fromEntries(KEYS.map((k) => [k, p[k]]));
  return toBase64Url(new TextEncoder().encode(JSON.stringify(ordered)));
}

const len = (s: string) => [...s].length;
const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const str = (v: unknown, max: number): v is string => typeof v === "string" && len(v) <= max;

export function decodePayload(encoded: string): DecodeResult {
  if (!encoded || encoded.length > MAX_PAYLOAD_CHARS) return { ok: false, error: "broken" };
  let obj: unknown;
  try {
    obj = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(fromBase64Url(encoded)));
  } catch {
    return { ok: false, error: "broken" };
  }
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) return { ok: false, error: "broken" };
  const o = obj as Record<string, unknown>;
  if (typeof o.v === "number" && o.v > 1) return { ok: false, error: "newer" };
  const keys = Object.keys(o);
  const valid =
    o.v === 1 &&
    keys.length === KEYS.length &&
    keys.every((k) => (KEYS as readonly string[]).includes(k)) &&
    str(o.e, LIMITS.eventName) &&
    o.e.trim() !== "" &&
    (o.d === null || isDate(o.d)) &&
    str(o.b, LIMITS.budget) &&
    str(o.g, LIMITS.name) &&
    o.g.trim() !== "" &&
    str(o.r, LIMITS.name) &&
    o.r.trim() !== "" &&
    str(o.w, LIMITS.wishlist) &&
    isDate(o.t);
  return valid ? { ok: true, payload: o as unknown as SharePayloadV1 } : { ok: false, error: "broken" };
}

/** base = origin + pathname of the organizer's app. Data lives only after '#'. */
export function buildShareLink(base: string, p: SharePayloadV1): string {
  return `${base}${SHARE_ROUTE}${encodePayload(p)}`;
}

export function appBase(loc: Pick<Location, "origin" | "pathname">): string {
  return `${loc.origin}${loc.pathname}`;
}

/** Returns the encoded payload when the hash is a share route. */
export function readShareHash(hash: string): string | null {
  return hash.startsWith(SHARE_ROUTE) ? hash.slice(SHARE_ROUTE.length) : null;
}
