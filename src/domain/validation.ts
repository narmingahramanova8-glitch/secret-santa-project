import { copy } from "../copy.js";
import { LIMITS, type Id } from "./types.js";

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

/**
 * A participant name being added (editingId undefined) or renamed (001 FR-004).
 * Returns the problem, or undefined when the name can be used.
 */
export function validateParticipantName(raw: string, existing: { id: Id; name: string }[], editingId?: Id): string | undefined {
  const name = normalizeName(raw);
  if (!name) return copy.errNameRequired;
  if ([...name].length > LIMITS.name) return copy.errNameLong;
  if (existing.some((p) => p.id !== editingId && nameKey(p.name) === nameKey(name))) return copy.errNameTaken;
  if (editingId === undefined && existing.length >= LIMITS.participantsMax) return copy.errTooMany;
  return undefined;
}

export function validateRule(a: Id, b: Id, rules: { a: Id; b: Id }[]): string | undefined {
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

// Wishlist items (feature 004, FR-020)

export interface WishItemDraft {
  title: string;
  url?: string | null;
}

export type WishItemErrors = Partial<Record<"title" | "url", string>>;

const collapse = (v: string) => v.normalize("NFC").replace(/\s+/g, " ").trim();

export function cleanWishItem(item: WishItemDraft): { title: string; url: string | null } {
  const url = (item.url ?? "").trim();
  return { title: collapse(item.title), url: url || null };
}

function isWebLink(url: string): boolean {
  try {
    const u = new URL(url);
    return (u.protocol === "http:" || u.protocol === "https:") && u.hostname !== "";
  } catch {
    return false;
  }
}

export function validateWishItem(item: WishItemDraft): WishItemErrors {
  const { title, url } = cleanWishItem(item);
  const errors: WishItemErrors = {};
  if (!title) errors.title = copy.errWishTitleRequired;
  else if ([...title].length > LIMITS.wishTitle) errors.title = copy.errWishTitleLong;
  if (url !== null) {
    if (url.length > LIMITS.wishUrl) errors.url = copy.errWishUrlLong;
    else if (!/^https?:\/\//i.test(url) || !isWebLink(url)) errors.url = copy.errWishUrl;
  }
  return errors;
}

/** First problem in a whole wishlist, or undefined when it can be saved. */
export function validateWishItems(items: WishItemDraft[]): string | undefined {
  if (items.length > LIMITS.wishItems) return copy.errWishTooMany;
  for (const item of items) {
    const e = validateWishItem(item);
    if (e.title || e.url) return e.title ?? e.url;
  }
  return undefined;
}

// Signing in (feature 005)

/** One address, one account: surrounding spaces and capitals do not matter (FR-011). */
export const normalizeEmail = (raw: string): string => raw.trim().toLowerCase();

/** One plain address. Nothing that could be read as a second address or a mail header. */
const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9][a-z0-9-]*[a-z0-9]$/;

export function validateEmail(raw: string): string | undefined {
  const email = normalizeEmail(raw);
  if (!email) return copy.errEmailRequired;
  return email.length > 254 || !EMAIL_RE.test(email) ? copy.errEmail : undefined;
}

/** The 6 digits of a code as typed or pasted, such as "123 456", or null (FR-005). */
export function cleanCode(raw: string): string | null {
  const code = raw.replace(/[\s-]/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}
