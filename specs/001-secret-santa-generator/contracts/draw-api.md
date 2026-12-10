# Contract: Draw Module

Covers FR-011 – FR-017 and Principle II. Algorithm: [research.md](../research.md) R3, R4.

```ts
type Rng = (maxExclusive: number) => number; // unbiased integer in [0, maxExclusive)

type DrawInput = {
  participantIds: string[];                  // length 3..50, unique
  exclusions: { a: string; b: string }[];    // already filtered to active rules, ≤ 200
};

type DrawResult =
  | { ok: true; assignments: Record<string, string> }
  | { ok: false; reason: "too-few" | "too-many" }
  | { ok: false; reason: "impossible"; blocked: string[] }; // Hall-violating participant ids

function draw(input: DrawInput, rng?: Rng): DrawResult; // rng defaults to crypto-backed
function isFeasible(input: DrawInput): { feasible: true } | { feasible: false; blocked: string[] };
function cryptoRng(): Rng;
```

Guarantees (each is a unit-test obligation):

1. `ok: true` ⇒ `assignments` is a bijection over `participantIds` (FR-011).
2. `ok: true` ⇒ no `assignments[x] === x` (FR-012).
3. `ok: true` ⇒ for every exclusion, `assignments[a] !== b` and `assignments[b] !== a` (FR-013).
4. `reason: "impossible"` ⇔ no valid assignment exists. Cross-checked against brute force for
   n ≤ 7 (FR-015).
5. `blocked` is non-empty and every id in it is a participant (FR-014).
6. Fairness, tested with a fixed seed so it is deterministic: for n = 4 with no rules, all 9
   derangements appear across 9,000 draws and a chi-square goodness-of-fit test against the
   uniform distribution gives p > 0.001 (FR-016, FR-015a). A separate check confirms two
   crypto-backed draws of the same 10-person group differ at least once in 20 tries.
7. n = 50 with 200 rules (the FR-010 cap, chosen to make sampling fall back to matching)
   completes in < 100 ms in Node (headroom for FR-017's 1 s on a phone; the phone check is a
   manual step in quickstart).
8. Pure: no I/O, no global state; deterministic for a deterministic `rng`.
