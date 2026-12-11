import { isValidAssignment } from "../domain/draw";
import { LIMITS, type AppState } from "../domain/types";

export const SCHEMA_VERSION = 3;

export interface StoredStateV2 extends AppState {
  schemaVersion: 2;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max = Infinity): v is string => typeof v === "string" && v.length <= max;
const isDate = (v: unknown) => v === null || (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v));

/** A list of distinct ids of current participants (viewed and sent markers). */
const isIdList = (v: unknown, ids: Set<string>) =>
  Array.isArray(v) && v.every((x) => isStr(x) && ids.has(x)) && new Set(v).size === v.length;

/** Shape and integrity check for a version-2 document (contracts/storage-schema.md). */
export function isStoredStateV2(doc: unknown): doc is StoredStateV2 {
  if (!isObj(doc) || doc.schemaVersion !== 2) return false;

  const ev = doc.event;
  if (
    !isObj(ev) ||
    !isStr(ev.name, LIMITS.eventName) ||
    !isDate(ev.exchangeDate) ||
    !isStr(ev.budget, LIMITS.budget) ||
    typeof ev.exclusionsEnabled !== "boolean" ||
    !isStr(ev.createdAt)
  )
    return false;

  const people = doc.participants;
  if (!Array.isArray(people) || people.length > LIMITS.participantsMax) return false;
  for (const p of people) {
    if (!isObj(p) || !isStr(p.id) || !p.id || !isStr(p.name, LIMITS.name * 2) || !isStr(p.email) || !isStr(p.wishlist, LIMITS.wishlist))
      return false;
  }
  const ids = people.map((p) => (p as Obj).id as string);
  if (new Set(ids).size !== ids.length) return false;
  const idSet = new Set(ids);

  const rules = doc.exclusions;
  if (!Array.isArray(rules) || rules.length > LIMITS.rulesMax) return false;
  for (const r of rules) {
    if (!isObj(r) || !isStr(r.id) || !isStr(r.a) || !isStr(r.b) || r.a === r.b || !idSet.has(r.a) || !idSet.has(r.b))
      return false;
  }

  const d = doc.draw;
  if (d === null) return true;
  if (!isObj(d) || !isObj(d.assignments) || !isStr(d.createdAt)) return false;
  if (!Array.isArray(d.viewed) || !d.viewed.every((v) => isStr(v) && idSet.has(v))) return false;
  if (!isIdList(d.sent, idSet)) return false;
  const assignments = d.assignments as Record<string, unknown>;
  if (!Object.values(assignments).every((v) => typeof v === "string")) return false;
  // Rules count only when they were active (the switch is locked after a draw).
  const activeRules = ev.exclusionsEnabled ? (rules as { a: string; b: string }[]) : [];
  return isValidAssignment(ids, assignments as Record<string, string>, activeRules);
}

// Version 3 (feature 004): what this device remembers about online events (contracts/device-storage.md).

export interface DeviceEvent {
  eventId: string;
  name: string;
  exchangeDate: string | null;
  organizerToken: string | null;
  participantToken: string | null;
  participantId: string | null;
  addedAt: string;
}

export interface DeviceState {
  events: DeviceEvent[];
  /** The old device-only event (schema 2), kept until imported or discarded (FR-061). */
  legacy: StoredStateV2 | null;
}

export interface StoredStateV3 extends DeviceState {
  schemaVersion: 3;
}

export const MAX_DEVICE_EVENTS = 100;
const SECRET = /^[A-Za-z0-9_-]{22}$/;
const isSecretOrNull = (v: unknown) => v === null || (typeof v === "string" && SECRET.test(v));

function isDeviceEvent(e: unknown): e is DeviceEvent {
  if (!isObj(e)) return false;
  const claimOk =
    (e.participantToken === null && e.participantId === null) ||
    (typeof e.participantToken === "string" && SECRET.test(e.participantToken) && isStr(e.participantId) && e.participantId !== "");
  return (
    typeof e.eventId === "string" &&
    SECRET.test(e.eventId) &&
    isStr(e.name, LIMITS.eventName * 2) &&
    isDate(e.exchangeDate) &&
    isSecretOrNull(e.organizerToken) &&
    claimOk &&
    isStr(e.addedAt)
  );
}

export function isStoredStateV3(doc: unknown): doc is StoredStateV3 {
  if (!isObj(doc) || doc.schemaVersion !== 3) return false;
  const events = doc.events;
  if (!Array.isArray(events) || events.length > MAX_DEVICE_EVENTS || !events.every(isDeviceEvent)) return false;
  const ids = events.map((e) => e.eventId);
  if (new Set(ids).size !== ids.length) return false;
  return doc.legacy === null || isStoredStateV2(doc.legacy);
}
