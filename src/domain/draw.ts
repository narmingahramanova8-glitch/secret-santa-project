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
const REPAIR_ATTEMPTS = 50;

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

/** Pairs who drew each other (A→B and B→A). */
function countMutual(recipientOf: number[]): number {
  return recipientOf.filter((r, g) => g < r && recipientOf[r] === g).length;
}

/** Breaks up mutual pairs by swapping recipients between two givers, as long as each swap leaves fewer. */
function separatePairs(start: number[], allowed: Set<number>[], rng: Rng): number[] {
  const out = start.slice();
  const order = shuffle(out.map((_, i) => i), rng);
  let mutual = countMutual(out);
  for (const a of order) {
    for (const b of order) {
      if (out[out[a]!] !== a) break; // a is not (or no longer) in a mutual pair
      if (a === b || !allowed[a]!.has(out[b]!) || !allowed[b]!.has(out[a]!)) continue;
      [out[a], out[b]] = [out[b]!, out[a]!];
      const now = countMutual(out);
      if (now < mutual) mutual = now;
      else [out[a], out[b]] = [out[b]!, out[a]!];
    }
  }
  return out;
}

/**
 * Draws names. "Impossible" is exact. Two people never draw each other unless the rules leave no
 * other way (006 FR-001): that part is a preference, so it can never turn a possible draw down.
 */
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
  // The valid assignment with the fewest mutual pairs so far; none at all ends the search.
  let best = feasible.recipientOf;
  let fewest = Infinity;
  const consider = (recipientOf: number[]) => {
    const mutual = countMutual(recipientOf);
    if (mutual < fewest) [best, fewest] = [recipientOf, mutual];
  };

  // Uniform over the assignments without mutual pairs when it finds one (rejection sampling).
  for (let attempt = 0; attempt < SAMPLING_ATTEMPTS && fewest > 0; attempt++) {
    const perm = shuffle(ordered, rng);
    if (perm.every((r, g) => allowedSets[g]!.has(r))) consider(perm);
  }

  // Heavily constrained: randomised matchings, which always exist here, with their pairs broken up.
  for (let attempt = 0; attempt < REPAIR_ATTEMPTS && fewest > 0; attempt++) {
    const shuffledAllowed = allowed.map((list) => shuffle(list, rng));
    const matched = match(shuffledAllowed, shuffle(ordered, rng));
    if (!matched.ok) throw new Error("unreachable: feasibility already proven");
    consider(separatePairs(matched.recipientOf, allowedSets, rng));
  }
  return { ok: true, assignments: Object.fromEntries(best.map((r, g) => [ids[g]!, ids[r]!])) };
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
