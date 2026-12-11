import { cryptoRng, shuffle, type Rng } from "./random.js";
import { LIMITS, type Id } from "./types.js";

export interface DrawInput {
  participantIds: Id[];
  /** Active rules only (already filtered by the exclusions switch). */
  exclusions: { a: Id; b: Id }[];
}

export type DrawResult =
  | { ok: true; assignments: Record<Id, Id> }
  | { ok: false; reason: "too-few" | "too-many" }
  | { ok: false; reason: "impossible"; blocked: Id[] };

export type Feasibility = { feasible: true } | { feasible: false; blocked: Id[] };

const SAMPLING_ATTEMPTS = 2000;

/** allowed[g] = recipient indexes giver g may draw (not self, not excluded either way). */
function buildAllowed(input: DrawInput): number[][] {
  const index = new Map(input.participantIds.map((id, i) => [id, i]));
  const n = input.participantIds.length;
  const banned = Array.from({ length: n }, () => new Set<number>());
  for (const { a, b } of input.exclusions) {
    const i = index.get(a);
    const j = index.get(b);
    if (i === undefined || j === undefined) continue;
    banned[i]!.add(j);
    banned[j]!.add(i);
  }
  return Array.from({ length: n }, (_, g) => {
    const list: number[] = [];
    for (let r = 0; r < n; r++) if (r !== g && !banned[g]!.has(r)) list.push(r);
    return list;
  });
}

/**
 * Maximum bipartite matching (Kuhn's augmenting paths), visiting givers in `order`.
 * Returns matchOfRecipient on success, or the Hall-violating giver set on failure.
 */
function match(
  allowed: number[][],
  order: number[],
): { ok: true; recipientOf: number[] } | { ok: false; blocked: number[] } {
  const n = allowed.length;
  const giverOf = new Array<number>(n).fill(-1); // recipient → giver

  const tryAugment = (g: number, seen: boolean[]): boolean => {
    for (const r of allowed[g]!) {
      if (seen[r]) continue;
      seen[r] = true;
      if (giverOf[r] === -1 || tryAugment(giverOf[r]!, seen)) {
        giverOf[r] = g;
        return true;
      }
    }
    return false;
  };

  for (const g of order) {
    const seen = new Array<boolean>(n).fill(false);
    if (!tryAugment(g, seen)) {
      // Every recipient reached is already matched; the givers reachable by alternating
      // paths (g plus the owners of reached recipients) outnumber those recipients.
      const blocked = new Set<number>([g]);
      seen.forEach((wasSeen, r) => {
        if (wasSeen && giverOf[r] !== -1) blocked.add(giverOf[r]!);
      });
      return { ok: false, blocked: [...blocked].sort((x, y) => x - y) };
    }
  }
  const recipientOf = new Array<number>(n).fill(-1);
  giverOf.forEach((g, r) => (recipientOf[g] = r));
  return { ok: true, recipientOf };
}

export function isFeasible(input: DrawInput): Feasibility {
  const allowed = buildAllowed(input);
  const result = match(
    allowed,
    allowed.map((_, i) => i),
  );
  if (result.ok) return { feasible: true };
  return { feasible: false, blocked: result.blocked.map((i) => input.participantIds[i]!) };
}

export function draw(input: DrawInput, rng: Rng = cryptoRng()): DrawResult {
  const ids = input.participantIds;
  const n = ids.length;
  if (n < LIMITS.participantsMin) return { ok: false, reason: "too-few" };
  if (n > LIMITS.participantsMax) return { ok: false, reason: "too-many" };

  const allowed = buildAllowed(input);
  const ordered = allowed.map((_, i) => i);
  const feasible = match(allowed, ordered);
  if (!feasible.ok) {
    return { ok: false, reason: "impossible", blocked: feasible.blocked.map((i) => ids[i]!) };
  }

  const allowedSets = allowed.map((list) => new Set(list));
  const toAssignments = (recipientOf: number[]) =>
    Object.fromEntries(recipientOf.map((r, g) => [ids[g]!, ids[r]!])) as Record<Id, Id>;

  // Uniform over valid assignments when it succeeds (rejection sampling).
  for (let attempt = 0; attempt < SAMPLING_ATTEMPTS; attempt++) {
    const perm = shuffle(ordered, rng);
    if (perm.every((r, g) => allowedSets[g]!.has(r))) return { ok: true, assignments: toAssignments(perm) };
  }

  // Heavily constrained but feasible: randomised matching always succeeds here.
  const shuffledAllowed = allowed.map((list) => shuffle(list, rng));
  const fallback = match(shuffledAllowed, shuffle(ordered, rng));
  if (!fallback.ok) throw new Error("unreachable: feasibility already proven");
  return { ok: true, assignments: toAssignments(fallback.recipientOf) };
}

/** True when `assignments` is a valid draw for these participants and active rules. */
export function isValidAssignment(
  participantIds: Id[],
  assignments: Record<Id, Id>,
  activeRules: { a: Id; b: Id }[],
): boolean {
  const ids = new Set(participantIds);
  const keys = Object.keys(assignments);
  if (keys.length !== ids.size || !keys.every((k) => ids.has(k))) return false;
  const recipients = new Set(Object.values(assignments));
  if (recipients.size !== ids.size || ![...recipients].every((r) => ids.has(r))) return false;
  if (keys.some((g) => assignments[g] === g)) return false;
  return activeRules.every(({ a, b }) => assignments[a] !== b && assignments[b] !== a);
}
