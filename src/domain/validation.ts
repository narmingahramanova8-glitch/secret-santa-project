import { copy } from "../copy";
import { LIMITS, type ExclusionRule, type Id, type Participant } from "./types";

/** Trim, collapse inner whitespace, Unicode NFC (FR-004). */
export function normalizeName(raw: string): string {
  return raw.normalize("NFC").replace(/\s+/g, " ").trim();
}

/** Comparison key for uniqueness: normalised and case-folded. */
export function nameKey(raw: string): string {
  return normalizeName(raw).toLocaleLowerCase();
}

export function validateEventName(raw: string): string | undefined {
  const v = raw.trim();
  if (!v) return copy.errEventNameRequired;
  if (v.length > LIMITS.eventName) return copy.errEventNameLong;
  return undefined;
}

export function validateBudget(raw: string): string | undefined {
  return raw.trim().length > LIMITS.budget ? copy.errBudgetLong : undefined;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(raw: string): string | undefined {
  const v = raw.trim();
  if (!v) return undefined;
  return EMAIL_RE.test(v) ? undefined : copy.errEmail;
}

export function validateWishlist(raw: string): string | undefined {
  return raw.trim().length > LIMITS.wishlist ? copy.errWishlistLong : undefined;
}

export interface ParticipantInput {
  name: string;
  email: string;
  wishlist: string;
}

export type ParticipantErrors = Partial<Record<keyof ParticipantInput, string>>;

/**
 * Validate a participant being added (editingId undefined) or edited.
 * Returns an empty object when valid.
 */
export function validateParticipant(
  input: ParticipantInput,
  existing: Participant[],
  editingId?: Id,
): ParticipantErrors {
  const errors: ParticipantErrors = {};
  const name = normalizeName(input.name);
  if (!name) errors.name = copy.errNameRequired;
  else if ([...name].length > LIMITS.name) errors.name = copy.errNameLong;
  else if (existing.some((p) => p.id !== editingId && nameKey(p.name) === nameKey(name)))
    errors.name = copy.errNameTaken;
  else if (editingId === undefined && existing.length >= LIMITS.participantsMax)
    errors.name = copy.errTooMany;

  const email = validateEmail(input.email);
  if (email) errors.email = email;
  const wishlist = validateWishlist(input.wishlist);
  if (wishlist) errors.wishlist = wishlist;
  return errors;
}

export function cleanParticipant(input: ParticipantInput): ParticipantInput {
  return { name: normalizeName(input.name), email: input.email.trim(), wishlist: input.wishlist.trim() };
}

export function validateRule(a: Id, b: Id, rules: ExclusionRule[]): string | undefined {
  if (!a || !b) return copy.errRuleBoth;
  if (a === b) return copy.errRuleSelf;
  if (rules.some((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a))) return copy.errRuleDuplicate;
  if (rules.length >= LIMITS.rulesMax) return copy.errRuleMax;
  return undefined;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Today's date as YYYY-MM-DD from local fields (never UTC). */
export function todayLocal(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** True when the calendar date is strictly before today on this device (FR-002). */
export function isPastDate(date: string | null, now: Date = new Date()): boolean {
  if (!date) return false;
  return date < todayLocal(now); // YYYY-MM-DD compares correctly as a string
}

/** Parse YYYY-MM-DD as a local date (not UTC) for display. */
export function parseLocalDate(date: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(date: string | null): string {
  if (!date) return "";
  const d = parseLocalDate(date);
  if (!d) return date;
  return d.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}
