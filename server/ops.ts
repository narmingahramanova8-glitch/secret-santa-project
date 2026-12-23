// Pure operations over one EventDoc (data-model.md). No I/O: the handler reads, calls these, and writes
// the result with compare-and-set. Every rule the server enforces lives here.
import type { EventDetailsDto, ErrorCode, WishItem } from "../src/domain/api.js";
import { draw as drawNames } from "../src/domain/draw.js";
import { newId } from "../src/domain/ids.js";
import type { Rng } from "../src/domain/random.js";
import { LIMITS } from "../src/domain/types.js";
import { cleanWishItem, normalizeName, validateBudget, validateEventName, validateParticipantName, validateWishItems } from "../src/domain/validation.js";
import { sameHash } from "./secrets.js";
import { expiryFor, isHeld, type EventDoc, type ServerParticipant } from "./eventDoc.js";

export interface Ctx {
  /** ISO time of this request. */
  now: string;
  rng: Rng;
}

export type Fail = { ok: false; error: ErrorCode; detail?: unknown };
/** `doc` is the changed document, or null when nothing changed (nothing is written). */
export type Done<R> = { ok: true; doc: EventDoc | null; result: (saved: EventDoc) => R };

export const fail = (error: ErrorCode, detail?: unknown): Fail => ({ ok: false, error, detail });
const unchanged = <R>(result: (saved: EventDoc) => R): Done<R> => ({ ok: true, doc: null, result });
const changed = <R>(doc: EventDoc, result: (saved: EventDoc) => R): Done<R> => ({ ok: true, doc, result });
const revOnly = (saved: EventDoc) => ({ rev: saved.rev });

// ── Input cleaning ──────────────────────────────────────────────────────────

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function cleanDetails(raw: unknown): EventDetailsDto | Fail {
  if (typeof raw !== "object" || raw === null) return fail("invalid");
  const d = raw as Record<string, unknown>;
  if (typeof d.name !== "string" || typeof d.budget !== "string" || typeof d.exclusionsEnabled !== "boolean") return fail("invalid");
  if (!(d.exchangeDate === null || (typeof d.exchangeDate === "string" && DATE_RE.test(d.exchangeDate)))) return fail("invalid");
  const nameErr = validateEventName(d.name);
  if (nameErr) return fail("invalid", { name: nameErr });
  const budgetErr = validateBudget(d.budget);
  if (budgetErr) return fail("invalid", { budget: budgetErr });
  return { name: d.name.trim(), exchangeDate: d.exchangeDate as string | null, budget: d.budget.trim(), exclusionsEnabled: d.exclusionsEnabled };
}

/** A participant name: 1–40 characters after normalising, unique by case-insensitive key (001 FR-004). */
export function cleanName(raw: unknown, others: { id: string; name: string }[], exceptId?: string): string | Fail {
  if (typeof raw !== "string") return fail("invalid");
  const problem = validateParticipantName(raw, others, exceptId);
  return problem ? fail("invalid", { name: problem }) : normalizeName(raw);
}

/** Two-way rules by participant id: no self pairs, no duplicates in either order, at most 200. */
export function cleanRules(raw: unknown, ids: Set<string>): { id: string; a: string; b: string }[] | Fail {
  if (!Array.isArray(raw) || raw.length > LIMITS.rulesMax) return fail("invalid");
  const seen = new Set<string>();
  const rules: { id: string; a: string; b: string }[] = [];
  for (const r of raw) {
    if (typeof r !== "object" || r === null) return fail("invalid");
    const { a, b } = r as { a: unknown; b: unknown };
    if (typeof a !== "string" || typeof b !== "string" || a === b || !ids.has(a) || !ids.has(b)) return fail("invalid");
    const key = [a, b].sort().join("|");
    if (seen.has(key)) return fail("invalid");
    seen.add(key);
    rules.push({ id: newId(), a, b });
  }
  return rules;
}

const newParticipant = (name: string): ServerParticipant => ({
  id: newId(),
  name,
  accountId: null,
  claimHash: null,
  inviteHash: null,
  claimedAt: null,
  wishlist: [],
  seenAt: null,
});

const withParticipant = (doc: EventDoc, id: string, change: Partial<ServerParticipant>): EventDoc => ({
  ...doc,
  participants: doc.participants.map((p) => (p.id === id ? { ...p, ...change } : p)),
});

const isFail = (v: unknown): v is Fail => typeof v === "object" && v !== null && (v as Fail).ok === false;

// ── Draw helper ─────────────────────────────────────────────────────────────

/** Draw for the doc's current people and active rules, as `round`. Clears every "seen" marker. */
function withDraw(doc: EventDoc, ctx: Ctx, round: number): EventDoc | Fail {
  const exclusions = doc.details.exclusionsEnabled ? doc.exclusions.map(({ a, b }) => ({ a, b })) : [];
  const result = drawNames({ participantIds: doc.participants.map((p) => p.id), exclusions }, ctx.rng);
  if (!result.ok) {
    if (result.reason === "impossible") return fail("impossible", { blocked: result.blocked });
    return fail("not-allowed", { reason: result.reason });
  }
  return {
    ...doc,
    status: "drawn",
    draw: { assignments: result.assignments, drawnAt: ctx.now, round },
    participants: doc.participants.map((p) => ({ ...p, seenAt: null })),
  };
}

const needsConfirm = (doc: EventDoc, confirm: unknown) => doc.status === "drawn" && confirm !== true;

// ── Create ──────────────────────────────────────────────────────────────────

export function createEvent(
  p: { eventId: string; ownerId: string; details: unknown; names: unknown; exclusions: unknown },
  ctx: Ctx,
): EventDoc | Fail {
  const details = cleanDetails(p.details);
  if (isFail(details)) return details;
  if (!Array.isArray(p.names) || p.names.length < LIMITS.participantsMin || p.names.length > LIMITS.participantsMax) {
    return fail("invalid", { names: "count" });
  }
  const participants: ServerParticipant[] = [];
  for (const raw of p.names) {
    const name = cleanName(raw, participants);
    if (isFail(name)) return name;
    participants.push(newParticipant(name));
  }
  if (!Array.isArray(p.exclusions)) return fail("invalid");
  const byId = p.exclusions.map((r: unknown) => {
    const { a, b } = (r ?? {}) as { a?: unknown; b?: unknown };
    return {
      a: typeof a === "number" ? participants[a]?.id : undefined,
      b: typeof b === "number" ? participants[b]?.id : undefined,
    };
  });
  const rules = cleanRules(byId, new Set(participants.map((x) => x.id)));
  if (isFail(rules)) return rules;
  return {
    schemaVersion: 2,
    rev: 1,
    id: p.eventId,
    createdAt: ctx.now,
    expiresAt: expiryFor(details.exchangeDate, ctx.now),
    ownerId: p.ownerId,
    organizerHash: null,
    details,
    participants,
    exclusions: rules,
    status: "joining",
    draw: null,
  };
}

// ── Joining ─────────────────────────────────────────────────────────────────

const heldBy = (doc: EventDoc, accountId: string) => doc.participants.find((p) => p.accountId === accountId);

export function claim(doc: EventDoc, participantId: unknown, accountId: string, ctx: Ctx): Done<{ participantId: string }> | Fail {
  const target = doc.participants.find((x) => x.id === participantId);
  if (!target) return fail("invalid");
  const result = () => ({ participantId: target.id });
  if (target.accountId === accountId) return unchanged(result); // a retry of a claim that already worked
  if (heldBy(doc, accountId)) return fail("not-allowed", { reason: "has-name" }); // one name per account (FR-030)
  if (isHeld(target)) return fail("taken");
  if (doc.status === "drawn") return fail("not-allowed", { reason: "drawn" });
  return changed(withParticipant(doc, target.id, { accountId, claimedAt: ctx.now }), result);
}

/** Nobody holds the name any more, and what its holder wrote is gone (FR-031). The match stays. */
const LET_GO = { accountId: null, claimHash: null, claimedAt: null, wishlist: [], seenAt: null } satisfies Partial<ServerParticipant>;

/** Before the draw the name becomes free. After it, it waits for whoever opens the new invite (FR-032, FR-033). */
export function resetClaim(doc: EventDoc, participantId: unknown, inviteHash: string | null): Done<{ rev: number }> | Fail {
  const target = doc.participants.find((x) => x.id === participantId);
  if (!target) return fail("invalid");
  if (doc.status !== "drawn") return isHeld(target) ? changed(withParticipant(doc, target.id, LET_GO), revOnly) : unchanged(revOnly);
  if (inviteHash === null) return fail("invalid", { inviteToken: "required" });
  if (target.inviteHash === inviteHash) return unchanged(revOnly); // a retry
  if (doc.participants.some((x) => x.inviteHash === inviteHash)) return fail("invalid");
  return changed(withParticipant(doc, target.id, { ...LET_GO, inviteHash }), revOnly);
}

/** The name behind an invite, before it is accepted. */
export function getInvite(doc: EventDoc, inviteHash: string, accountId: string): Done<{ name: string; eventName: string }> | Fail {
  if (heldBy(doc, accountId)) return fail("not-allowed", { reason: "has-name" });
  const target = doc.participants.find((x) => x.inviteHash === inviteHash);
  if (!target) return fail("forbidden");
  return unchanged(() => ({ name: target.name, eventName: doc.details.name }));
}

export function acceptInvite(doc: EventDoc, inviteHash: string, accountId: string, ctx: Ctx): Done<{ participantId: string }> | Fail {
  const target = doc.participants.find((x) => x.inviteHash === inviteHash);
  const mine = heldBy(doc, accountId);
  if (mine) {
    // An invite that is used up, opened by someone with a name: most likely theirs, sent twice.
    return target ? fail("not-allowed", { reason: "has-name" }) : unchanged(() => ({ participantId: mine.id }));
  }
  if (!target) return fail("forbidden");
  return changed(withParticipant(doc, target.id, { accountId, inviteHash: null, claimedAt: ctx.now }), () => ({ participantId: target.id }));
}

/** Move a feature 004 role from a token to an account, once (US6). Repeating it is safe. */
export function adopt(doc: EventDoc, accountId: string, role: "organizer" | "participant", tokenHash: string): Done<null> | Fail {
  if (role === "organizer") {
    if (doc.ownerId === accountId) return unchanged(() => null);
    if (!sameHash(tokenHash, doc.organizerHash)) return fail("forbidden");
    return changed({ ...doc, ownerId: accountId, organizerHash: null }, () => null);
  }
  const target = doc.participants.find((x) => sameHash(tokenHash, x.claimHash));
  const mine = heldBy(doc, accountId);
  if (mine) return target ? fail("not-allowed", { reason: "has-name" }) : unchanged(() => null);
  if (!target) return fail("forbidden");
  return changed(withParticipant(doc, target.id, { accountId, claimHash: null }), () => null);
}

/** The account is being deleted: its name becomes free, or waits for an invite after the draw (FR-043). */
export function releaseAccount(doc: EventDoc, accountId: string): Done<null> {
  const mine = heldBy(doc, accountId);
  return mine ? changed(withParticipant(doc, mine.id, LET_GO), () => null) : unchanged(() => null);
}

// ── Wishlist ────────────────────────────────────────────────────────────────

export function saveWishlist(doc: EventDoc, me: ServerParticipant, raw: unknown): Done<{ wishlist: WishItem[] }> | Fail {
  if (!Array.isArray(raw)) return fail("invalid");
  const drafts = raw.map((r: unknown) => (typeof r === "object" && r !== null ? (r as Record<string, unknown>) : {}));
  if (drafts.some((d) => typeof d.title !== "string" || !(d.url === undefined || d.url === null || typeof d.url === "string"))) {
    return fail("invalid");
  }
  const problem = validateWishItems(drafts as { title: string; url?: string | null }[]);
  if (problem) return fail("invalid", { wishlist: problem });
  const used = new Set<string>();
  const wishlist: WishItem[] = drafts.map((d) => {
    const { title, url } = cleanWishItem(d as { title: string; url?: string | null });
    const id = typeof d.id === "string" && /^[\w-]{1,64}$/.test(d.id) && !used.has(d.id) ? d.id : newId();
    used.add(id);
    return { id, title, url };
  });
  return changed(withParticipant(doc, me.id, { wishlist }), (saved) => ({ wishlist: saved.participants.find((x) => x.id === me.id)!.wishlist }));
}

// ── Draw and reveal ─────────────────────────────────────────────────────────

export function draw(doc: EventDoc, ctx: Ctx): Done<{ rev: number; round: number }> | Fail {
  if (doc.status === "drawn") return unchanged((saved) => ({ rev: saved.rev, round: saved.draw!.round }));
  const n = doc.participants.length;
  if (n < LIMITS.participantsMin) return fail("not-allowed", { reason: "too-few" });
  if (n > LIMITS.participantsMax) return fail("not-allowed", { reason: "too-many" });
  if (!doc.participants.every(isHeld)) return fail("not-allowed", { reason: "names-free" });
  const next = withDraw(doc, ctx, 1);
  if (isFail(next)) return next;
  return changed(next, (saved) => ({ rev: saved.rev, round: saved.draw!.round }));
}

/** Records the first reveal of this round; the match itself comes from views.matchView. */
export function reveal(doc: EventDoc, me: ServerParticipant, ctx: Ctx): Done<null> | Fail {
  if (doc.status !== "drawn") return fail("not-allowed", { reason: "not-drawn" });
  if (me.seenAt !== null) return unchanged(() => null);
  return changed(withParticipant(doc, me.id, { seenAt: ctx.now }), () => null);
}

// ── Organizer management ────────────────────────────────────────────────────

export function updateDetails(doc: EventDoc, raw: unknown): Done<{ rev: number }> | Fail {
  const details = cleanDetails(raw);
  if (isFail(details)) return details;
  // The exclusions switch decides the draw, so it changes only through setExclusions.
  const next = { ...doc, details: { ...details, exclusionsEnabled: doc.details.exclusionsEnabled } };
  next.expiresAt = expiryFor(next.details.exchangeDate, doc.createdAt);
  return changed(next, revOnly);
}

export function addParticipant(doc: EventDoc, rawName: unknown, confirm: unknown): Done<{ rev: number; participantId: string }> | Fail {
  const name = cleanName(rawName, doc.participants);
  if (isFail(name)) return name;
  if (needsConfirm(doc, confirm)) return fail("confirm-required");
  const added = newParticipant(name);
  // Adding someone cancels the draw: they join first, then the organizer draws again (004 FR-041). A name
  // that waited for an invite is simply free now, and the invite is over (005 FR-037).
  const participants = [...doc.participants.map((p) => ({ ...p, seenAt: null, inviteHash: null })), added];
  return changed({ ...doc, participants, status: "joining", draw: null }, (saved) => ({ rev: saved.rev, participantId: added.id }));
}

export function renameParticipant(doc: EventDoc, participantId: unknown, rawName: unknown): Done<{ rev: number }> | Fail {
  if (!doc.participants.some((p) => p.id === participantId)) return fail("invalid");
  const name = cleanName(rawName, doc.participants, participantId as string);
  if (isFail(name)) return name;
  return changed(withParticipant(doc, participantId as string, { name }), revOnly);
}

export function removeParticipant(doc: EventDoc, participantId: unknown, confirm: unknown, ctx: Ctx): Done<{ rev: number }> | Fail {
  if (!doc.participants.some((p) => p.id === participantId)) return fail("invalid");
  const remaining = doc.participants.filter((p) => p.id !== participantId);
  if (doc.status === "drawn" && remaining.length < LIMITS.participantsMin) return fail("not-allowed", { reason: "too-few" });
  if (needsConfirm(doc, confirm)) return fail("confirm-required");
  const next: EventDoc = { ...doc, participants: remaining, exclusions: doc.exclusions.filter((r) => r.a !== participantId && r.b !== participantId) };
  if (doc.status !== "drawn") return changed(next, revOnly);
  const redrawn = withDraw(next, ctx, doc.draw!.round + 1);
  return isFail(redrawn) ? redrawn : changed(redrawn, revOnly);
}

export function setExclusions(doc: EventDoc, enabled: unknown, raw: unknown, confirm: unknown, ctx: Ctx): Done<{ rev: number }> | Fail {
  if (typeof enabled !== "boolean") return fail("invalid");
  const rules = cleanRules(raw, new Set(doc.participants.map((p) => p.id)));
  if (isFail(rules)) return rules;
  // Keep existing rule ids for rules that did not change, so the list stays stable on screen.
  const known = new Map(doc.exclusions.map((r) => [[r.a, r.b].sort().join("|"), r.id]));
  const stable = rules.map((r) => ({ ...r, id: known.get([r.a, r.b].sort().join("|")) ?? r.id }));
  if (needsConfirm(doc, confirm)) return fail("confirm-required");
  const next: EventDoc = { ...doc, details: { ...doc.details, exclusionsEnabled: enabled }, exclusions: stable };
  if (doc.status !== "drawn") return changed(next, revOnly);
  const redrawn = withDraw(next, ctx, doc.draw!.round + 1);
  return isFail(redrawn) ? redrawn : changed(redrawn, revOnly);
}
