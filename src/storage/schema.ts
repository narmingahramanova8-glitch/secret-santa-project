import { isValidAssignment } from "../domain/draw";
import { LIMITS, type AppState } from "../domain/types";

export const SCHEMA_VERSION = 1;

export interface StoredStateV1 extends AppState {
  schemaVersion: 1;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max = Infinity): v is string => typeof v === "string" && v.length <= max;
const isDate = (v: unknown) => v === null || (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v));

/** Shape and integrity check for a version-1 document (contracts/storage-schema.md). */
export function isStoredStateV1(doc: unknown): doc is StoredStateV1 {
  if (!isObj(doc) || doc.schemaVersion !== 1) return false;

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
  if (!isObj(d) || !isObj(d.assignments) || !isStr(d.createdAt) || !Array.isArray(d.viewed)) return false;
  if (!d.viewed.every((v) => isStr(v) && idSet.has(v))) return false;
  const assignments = d.assignments as Record<string, unknown>;
  if (!Object.values(assignments).every((v) => typeof v === "string")) return false;
  // Rules count only when they were active (the switch is locked after a draw).
  const activeRules = ev.exclusionsEnabled ? (rules as { a: string; b: string }[]) : [];
  return isValidAssignment(ids, assignments as Record<string, string>, activeRules);
}
