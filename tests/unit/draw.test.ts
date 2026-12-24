import { describe, expect, it } from "vitest";
import { draw, isFeasible, isValidAssignment, type DrawInput } from "../../src/domain/draw";
import { cryptoRng, makeSeededRng, type Rng } from "../../src/domain/random";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

function randomRules(people: string[], count: number, rng: Rng) {
  const rules: { a: string; b: string }[] = [];
  const seen = new Set<string>();
  for (let tries = 0; rules.length < count && tries < count * 20; tries++) {
    const a = people[rng(people.length)]!;
    const b = people[rng(people.length)]!;
    const key = [a, b].sort().join("|");
    if (a === b || seen.has(key)) continue;
    seen.add(key);
    rules.push({ a, b });
  }
  return rules;
}

/** Exhaustive check: does any valid assignment exist? */
function bruteForceFeasible(input: DrawInput): boolean {
  const people = input.participantIds;
  const used = new Set<string>();
  const assignment: Record<string, string> = {};
  const go = (i: number): boolean => {
    if (i === people.length) return isValidAssignment(people, assignment, input.exclusions);
    for (const r of people) {
      if (used.has(r) || r === people[i]) continue;
      used.add(r);
      assignment[people[i]!] = r;
      if (go(i + 1)) return true;
      used.delete(r);
    }
    return false;
  };
  return go(0);
}

describe("draw: size limits", () => {
  it("needs at least 3 people", () => {
    expect(draw({ participantIds: ids(2), exclusions: [] })).toEqual({ ok: false, reason: "too-few" });
  });
  it("allows at most 50 people", () => {
    expect(draw({ participantIds: ids(51), exclusions: [] })).toEqual({ ok: false, reason: "too-many" });
    expect(draw({ participantIds: ids(50), exclusions: [] }).ok).toBe(true);
  });
});

describe("draw: guarantees", () => {
  it("returns a bijection with no self-draws", () => {
    const people = ids(10);
    const res = draw({ participantIds: people, exclusions: [] });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(Object.keys(res.assignments).sort()).toEqual([...people].sort());
    expect(new Set(Object.values(res.assignments)).size).toBe(10);
    for (const g of people) expect(res.assignments[g]).not.toBe(g);
  });

  it("respects exclusions in both directions", () => {
    const people = ["alex", "blair", "casey", "dana"];
    for (let i = 0; i < 300; i++) {
      const res = draw({ participantIds: people, exclusions: [{ a: "alex", b: "blair" }] });
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.assignments.alex).not.toBe("blair");
      expect(res.assignments.blair).not.toBe("alex");
    }
  });

  it("reports the classic 3-person impossible case and names both people", () => {
    const res = draw({ participantIds: ["alex", "blair", "casey"], exclusions: [{ a: "alex", b: "blair" }] });
    expect(res).toMatchObject({ ok: false, reason: "impossible" });
    if (res.ok || res.reason !== "impossible") return;
    expect([...res.blocked].sort()).toEqual(["alex", "blair"]);
  });

  it("names a person excluded from everyone", () => {
    const people = ids(5);
    const exclusions = people.slice(1).map((b) => ({ a: "p0", b }));
    const res = draw({ participantIds: people, exclusions });
    expect(res).toMatchObject({ ok: false, reason: "impossible" });
    if (res.ok || res.reason !== "impossible") return;
    expect(res.blocked).toContain("p0");
  });

  it("is deterministic for a deterministic rng", () => {
    const input = { participantIds: ids(12), exclusions: [{ a: "p1", b: "p2" }] };
    expect(draw(input, makeSeededRng(7))).toEqual(draw(input, makeSeededRng(7)));
  });

  it("varies between crypto-backed draws", () => {
    const input = { participantIds: ids(10), exclusions: [] };
    const first = JSON.stringify(draw(input));
    const differs = Array.from({ length: 20 }, () => JSON.stringify(draw(input))).some((d) => d !== first);
    expect(differs).toBe(true);
  });
});

describe("draw: feasibility is exact (brute force, n ≤ 7)", () => {
  it("agrees with exhaustive search on random groups and rule sets", () => {
    const rng = makeSeededRng(2026);
    let impossibleSeen = 0;
    for (let trial = 0; trial < 1500; trial++) {
      const n = 3 + rng(5); // 3..7
      const people = ids(n);
      const maxPairs = (n * (n - 1)) / 2;
      const rules = randomRules(people, rng(maxPairs + 1), rng);
      const input = { participantIds: people, exclusions: rules };
      const expected = bruteForceFeasible(input);
      const feas = isFeasible(input);
      expect(feas.feasible).toBe(expected);
      const res = draw(input, rng);
      expect(res.ok).toBe(expected);
      if (res.ok) {
        expect(isValidAssignment(people, res.assignments, rules)).toBe(true);
      } else if (res.reason === "impossible") {
        impossibleSeen++;
        expect(res.blocked.length).toBeGreaterThan(0);
        for (const id of res.blocked) expect(people).toContain(id);
      }
    }
    expect(impossibleSeen).toBeGreaterThan(50); // the generator really exercises the impossible path
  });
});

describe("draw: property test", () => {
  it("10,000 draws over 3–50 people with random rules are all valid or truly impossible", () => {
    const rng = makeSeededRng(99);
    for (let trial = 0; trial < 10_000; trial++) {
      const n = 3 + rng(48);
      const people = ids(n);
      const rules = randomRules(people, rng(Math.min(200, n * 2)), rng);
      const input = { participantIds: people, exclusions: rules };
      const res = draw(input, rng);
      if (res.ok) expect(isValidAssignment(people, res.assignments, rules)).toBe(true);
      else expect(isFeasible(input).feasible).toBe(false);
    }
  });
});

/** Pairs who drew each other. */
const mutualPairs = (assignments: Record<string, string>) =>
  Object.keys(assignments).filter((g) => assignments[assignments[g]!] === g).length / 2;

/** The fewest mutual pairs any valid assignment can have, by exhaustive search (Infinity: none is valid). */
function bruteForceFewestMutual(input: DrawInput): number {
  const people = input.participantIds;
  const banned = new Set(input.exclusions.flatMap(({ a, b }) => [`${a}|${b}`, `${b}|${a}`]));
  const used = new Set<string>();
  const assignment: Record<string, string> = {};
  let fewest = Infinity;
  const go = (i: number): void => {
    if (i === people.length) {
      fewest = Math.min(fewest, mutualPairs(assignment));
      return;
    }
    const g = people[i]!;
    for (const r of people) {
      if (r === g || used.has(r) || banned.has(`${g}|${r}`)) continue;
      used.add(r);
      assignment[g] = r;
      go(i + 1);
      used.delete(r);
    }
  };
  go(0);
  return fewest;
}

describe("draw: people don't draw each other when it can be avoided (006 FR-001)", () => {
  it("never pairs people up in a group of 4", () => {
    for (let i = 0; i < 500; i++) {
      const res = draw({ participantIds: ids(4), exclusions: [] });
      if (!res.ok) throw new Error("unexpected");
      expect(mutualPairs(res.assignments)).toBe(0);
    }
  });

  it("has the fewest mutual pairs possible on random groups and rule sets (brute force, n ≤ 7)", () => {
    const rng = makeSeededRng(606);
    let forced = 0;
    for (let trial = 0; trial < 600; trial++) {
      const n = 3 + rng(5); // 3..7
      const people = ids(n);
      const input = { participantIds: people, exclusions: randomRules(people, rng((n * (n - 1)) / 2 + 1), rng) };
      const fewest = bruteForceFewestMutual(input);
      const res = draw(input, rng);
      expect(res.ok).toBe(fewest !== Infinity);
      if (!res.ok) continue;
      expect(mutualPairs(res.assignments)).toBe(fewest);
      if (fewest > 0) forced++;
    }
    expect(forced).toBeGreaterThan(20); // rules that force a mutual pair really occur
  });

  it("holds for two families who only draw across, where plain shuffling rarely finds a draw", () => {
    const rng = makeSeededRng(66);
    for (const size of [2, 3, 6, 12, 25]) {
      const people = ids(size * 2);
      const exclusions = people.flatMap((a, i) =>
        people.slice(i + 1).flatMap((b, j) => (i < size === i + 1 + j < size ? [{ a, b }] : [])),
      );
      for (let i = 0; i < 20; i++) {
        const res = draw({ participantIds: people, exclusions }, rng);
        if (!res.ok) throw new Error("unexpected");
        expect(isValidAssignment(people, res.assignments, exclusions)).toBe(true);
        expect(mutualPairs(res.assignments)).toBe(0);
      }
    }
  });

  it("still draws when the rules leave someone only one partner", () => {
    // p0 may only give to and get from p3, so they must draw each other.
    const res = draw({ participantIds: ids(4), exclusions: [{ a: "p0", b: "p1" }, { a: "p0", b: "p2" }] });
    expect(res).toEqual({ ok: true, assignments: { p0: "p3", p3: "p0", p1: "p2", p2: "p1" } });
  });
});

describe("draw: fairness", () => {
  it("picks all 6 draws of 4 people without mutual pairs uniformly (chi-square, seeded)", () => {
    const people = ids(4);
    const rng = makeSeededRng(12345);
    const counts = new Map<string, number>();
    const N = 9000;
    for (let i = 0; i < N; i++) {
      const res = draw({ participantIds: people, exclusions: [] }, rng);
      if (!res.ok) throw new Error("unexpected");
      const key = people.map((p) => res.assignments[p]).join(",");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(6);
    const expected = N / 6;
    const chi = [...counts.values()].reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
    expect(chi).toBeLessThan(20.52); // χ² critical value, 5 df, p = 0.001
  });
});

describe("draw: performance", () => {
  it("50 people with 200 rules finishes in under 100 ms", () => {
    const people = ids(50);
    const rules = randomRules(people, 200, makeSeededRng(5));
    const rng = cryptoRng();
    const start = performance.now();
    const res = draw({ participantIds: people, exclusions: rules }, rng);
    const ms = performance.now() - start;
    expect(res.ok).toBe(true);
    if (res.ok) expect(isValidAssignment(people, res.assignments, rules)).toBe(true);
    expect(ms).toBeLessThan(100);
  });
});

describe("draw: performance when a mutual pair can't be avoided", () => {
  it("50 people, one of them with a single possible partner, finishes in under 100 ms", () => {
    const people = ids(50);
    const exclusions = people.slice(2).map((b) => ({ a: "p0", b }));
    const start = performance.now();
    const res = draw({ participantIds: people, exclusions }, cryptoRng());
    const ms = performance.now() - start;
    if (!res.ok) throw new Error("unexpected");
    expect(mutualPairs(res.assignments)).toBe(1);
    expect(ms).toBeLessThan(100);
  });
});

describe("isValidAssignment", () => {
  const people = ["a", "b", "c"];
  it("rejects missing givers, duplicates, self-draws and rule breaches", () => {
    expect(isValidAssignment(people, { a: "b", b: "c", c: "a" }, [])).toBe(true);
    expect(isValidAssignment(people, { a: "b", b: "c" }, [])).toBe(false);
    expect(isValidAssignment(people, { a: "b", b: "b", c: "a" }, [])).toBe(false);
    expect(isValidAssignment(people, { a: "a", b: "c", c: "b" }, [])).toBe(false);
    expect(isValidAssignment(people, { a: "b", b: "c", c: "a" }, [{ a: "b", b: "a" }])).toBe(false);
    expect(isValidAssignment(people, { a: "b", b: "c", c: "x" }, [])).toBe(false);
  });
});
