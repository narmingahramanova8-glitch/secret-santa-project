// The stored account (specs/005-user-accounts/data-model.md). It never holds the address (research R2).
import { sameHash } from "./secrets.js";
import { SESSION_DAYS } from "./session.js";

export interface AccountSession {
  hash: string;
  lastUsedAt: string;
}

/** An event this account may have a role in. The event document decides; this only says where to look. */
export interface EventHint {
  eventId: string;
  addedAt: string;
  expiresAt: string;
}

export interface AccountDoc {
  schemaVersion: 1;
  rev: number;
  /** Random; what event documents refer to. */
  id: string;
  createdAt: string;
  lastUsedAt: string;
  /** Newest first. */
  sessions: AccountSession[];
  /** Newest first. */
  events: EventHint[];
  /** Set while the account is being deleted: it takes no new roles. */
  closingAt?: string;
}

export const accountDocKey = (key: string) => `ss:account:${key}`;

const DAY = 86_400_000;
const MAX_SESSIONS = 20;
const MAX_EVENTS = 100;
const UNUSED_DAYS = 365;
/** Longer than any request runs, so a deletion that broke off does not close the account for good. */
const CLOSING_MS = 2 * 60_000;

const age = (iso: string, nowIso: string) => Date.parse(nowIso) - Date.parse(iso);
const alive = (s: AccountSession, nowIso: string) => age(s.lastUsedAt, nowIso) <= SESSION_DAYS * DAY;

export const newAccount = (id: string, nowIso: string): AccountDoc => ({
  schemaVersion: 1,
  rev: 1,
  id,
  createdAt: nowIso,
  lastUsedAt: nowIso,
  sessions: [],
  events: [],
});

export function addSession(doc: AccountDoc, hash: string, nowIso: string): AccountDoc {
  const sessions = [{ hash, lastUsedAt: nowIso }, ...doc.sessions.filter((s) => alive(s, nowIso))].slice(0, MAX_SESSIONS);
  return { ...doc, lastUsedAt: nowIso, sessions };
}

export const findSession = (doc: AccountDoc, hash: string, nowIso: string): AccountSession | null =>
  doc.sessions.find((s) => sameHash(hash, s.hash) && alive(s, nowIso)) ?? null;

/** Record that a session was used; null when that was already done less than a day ago. */
export function touchSession(doc: AccountDoc, hash: string, nowIso: string): AccountDoc | null {
  const session = findSession(doc, hash, nowIso);
  if (!session || age(session.lastUsedAt, nowIso) < DAY) return null;
  return { ...doc, lastUsedAt: nowIso, sessions: doc.sessions.map((s) => (s === session ? { ...s, lastUsedAt: nowIso } : s)) };
}

export const dropSession = (doc: AccountDoc, hash: string): AccountDoc => ({ ...doc, sessions: doc.sessions.filter((s) => !sameHash(hash, s.hash)) });

export const isClosing = (doc: AccountDoc, nowIso: string): boolean => doc.closingAt !== undefined && age(doc.closingAt, nowIso) < CLOSING_MS;

/** Unix seconds: 365 days after last use, but never before the account's events have ended (FR-044). */
export function accountExpiry(doc: AccountDoc): number {
  const ends = doc.events.map((e) => Date.parse(e.expiresAt) + DAY);
  return Math.floor(Math.max(Date.parse(doc.lastUsedAt) + UNUSED_DAYS * DAY, ...ends) / 1000);
}

export type HintResult = { kind: "same" } | { kind: "full" } | { kind: "changed"; doc: AccountDoc };

/** List an event, or follow a change of its end date. */
export function addEventHint(doc: AccountDoc, eventId: string, expiresAt: string, nowIso: string): HintResult {
  const known = doc.events.find((e) => e.eventId === eventId);
  if (known) {
    if (known.expiresAt === expiresAt) return { kind: "same" };
    return { kind: "changed", doc: { ...doc, events: doc.events.map((e) => (e === known ? { ...e, expiresAt } : e)) } };
  }
  // An end date listed here can be out of date, so it never decides that an event is over (see `listEvents`).
  if (doc.events.length >= MAX_EVENTS) return { kind: "full" };
  return { kind: "changed", doc: { ...doc, events: [{ eventId, addedAt: nowIso, expiresAt }, ...doc.events] } };
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";

/** Shape check on read: an unknown version or broken document fails safe (constitution VI). */
export function isAccountDoc(doc: unknown): doc is AccountDoc {
  if (!isObj(doc) || doc.schemaVersion !== 1) return false;
  if (typeof doc.rev !== "number" || !isStr(doc.id) || doc.id === "" || !isStr(doc.createdAt) || !isStr(doc.lastUsedAt)) return false;
  if (doc.closingAt !== undefined && !isStr(doc.closingAt)) return false;
  if (!Array.isArray(doc.sessions) || !doc.sessions.every((s) => isObj(s) && isStr(s.hash) && isStr(s.lastUsedAt))) return false;
  return Array.isArray(doc.events) && doc.events.every((e) => isObj(e) && isStr(e.eventId) && isStr(e.addedAt) && isStr(e.expiresAt));
}
