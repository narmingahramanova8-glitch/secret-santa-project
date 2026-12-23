// The stored event (specs/005-user-accounts/data-model.md). One JSON document per event.
import type { EventDetailsDto, EventStatus, RuleDto, WishItem } from "../src/domain/api.js";
import { LIMITS } from "../src/domain/types.js";

export interface ServerParticipant {
  id: string;
  name: string;
  /** The account that holds the name. */
  accountId: string | null;
  /** The feature 004 token that holds the name, only until it moves to an account. */
  claimHash: string | null;
  /** Hash of a one-time invite nobody has opened yet. Only while drawn, and never with `accountId`. */
  inviteHash: string | null;
  claimedAt: string | null;
  wishlist: WishItem[];
  seenAt: string | null;
}

export interface ServerDraw {
  /** giverId → recipientId */
  assignments: Record<string, string>;
  drawnAt: string;
  round: number;
}

export interface EventDoc {
  schemaVersion: 2;
  rev: number;
  id: string;
  createdAt: string;
  expiresAt: string;
  /** The organizer's account. */
  ownerId: string | null;
  /** The feature 004 organizer token, only until the role moves to an account. */
  organizerHash: string | null;
  details: EventDetailsDto;
  participants: ServerParticipant[];
  exclusions: RuleDto[];
  status: EventStatus;
  draw: ServerDraw | null;
}

/** Someone holds this name: an account, or a feature 004 device that has not moved yet. */
export const isHeld = (p: ServerParticipant) => p.accountId !== null || p.claimHash !== null;

export const eventKey = (id: string) => `ss:event:${id}`;

const DAY = 86_400_000;

/** Exchange date + 30 days at 23:59:59 UTC+14 (so no time zone loses it early), else created + 60 days. */
export function expiryFor(exchangeDate: string | null, createdAt: string): string {
  const m = exchangeDate ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(exchangeDate) : null;
  if (m) return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 30, 9, 59, 59)).toISOString();
  return new Date(Date.parse(createdAt) + 60 * DAY).toISOString();
}

export const expirySeconds = (doc: EventDoc) => Math.floor(Date.parse(doc.expiresAt) / 1000);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isStrOrNull = (v: unknown) => v === null || isStr(v);

function isWishItem(w: unknown): boolean {
  return isObj(w) && isStr(w.id) && isStr(w.title) && isStrOrNull(w.url);
}

function isParticipant(p: unknown): p is ServerParticipant {
  return (
    isObj(p) &&
    isStr(p.id) &&
    p.id !== "" &&
    isStr(p.name) &&
    isStrOrNull(p.accountId) &&
    isStrOrNull(p.claimHash) &&
    isStrOrNull(p.inviteHash) &&
    isStrOrNull(p.claimedAt) &&
    isStrOrNull(p.seenAt) &&
    Array.isArray(p.wishlist) &&
    p.wishlist.length <= LIMITS.wishItems &&
    p.wishlist.every(isWishItem)
  );
}

/** Shape check on read: an unknown version or broken document fails safe (constitution VI). */
export function isEventDoc(doc: unknown): doc is EventDoc {
  if (!isObj(doc) || doc.schemaVersion !== 2) return false;
  if (typeof doc.rev !== "number" || !Number.isInteger(doc.rev) || doc.rev < 1) return false;
  if (!isStr(doc.id) || !isStr(doc.createdAt) || !isStr(doc.expiresAt)) return false;
  if (!isStrOrNull(doc.ownerId) || !isStrOrNull(doc.organizerHash)) return false;
  const d = doc.details;
  if (!isObj(d) || !isStr(d.name) || !isStrOrNull(d.exchangeDate) || !isStr(d.budget) || typeof d.exclusionsEnabled !== "boolean") return false;
  if (!Array.isArray(doc.participants) || !doc.participants.every(isParticipant)) return false;
  const ids = new Set(doc.participants.map((p) => (p as ServerParticipant).id));
  if (ids.size !== doc.participants.length) return false;
  if (!Array.isArray(doc.exclusions)) return false;
  for (const r of doc.exclusions) if (!isObj(r) || !isStr(r.id) || !ids.has(r.a as string) || !ids.has(r.b as string)) return false;
  if (doc.status === "joining") return doc.draw === null;
  if (doc.status !== "drawn") return false;
  const draw = doc.draw;
  return isObj(draw) && isObj(draw.assignments) && isStr(draw.drawnAt) && typeof draw.round === "number" && draw.round >= 1;
}

/** Feature 004 documents gain the account fields; nothing they hold changes (FR-052). */
function upgrade(doc: unknown): unknown {
  if (!isObj(doc) || doc.schemaVersion !== 1 || !Array.isArray(doc.participants)) return doc;
  const participants = doc.participants.map((p: unknown) => (isObj(p) ? { ...p, accountId: null, inviteHash: null } : p));
  return { ...doc, schemaVersion: 2, ownerId: null, participants };
}

/** Parse a stored event of any known version, or throw. */
export function readEventDoc(raw: string): EventDoc {
  const doc = upgrade(JSON.parse(raw));
  if (!isEventDoc(doc)) throw new Error("unreadable event");
  return doc;
}
