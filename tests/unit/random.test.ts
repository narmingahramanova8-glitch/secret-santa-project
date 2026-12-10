import { describe, expect, it, vi } from "vitest";
import { cryptoRng, makeSeededRng, shuffle } from "../../src/domain/random";
import { newId } from "../../src/domain/ids";

describe("cryptoRng", () => {
  it("returns integers in [0, max)", () => {
    const rng = cryptoRng();
    for (const max of [1, 2, 3, 7, 50, 1000]) {
      for (let i = 0; i < 200; i++) {
        const v = rng(max);
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(max);
      }
    }
  });
  it("covers every value for a small range (no obvious bias)", () => {
    const rng = cryptoRng();
    const counts = [0, 0, 0];
    for (let i = 0; i < 3000; i++) counts[rng(3)]!++;
    for (const c of counts) expect(c).toBeGreaterThan(800);
  });
});

describe("seeded rng", () => {
  it("is deterministic for the same seed", () => {
    const a = makeSeededRng(42);
    const b = makeSeededRng(42);
    const xs = Array.from({ length: 20 }, () => a(100));
    const ys = Array.from({ length: 20 }, () => b(100));
    expect(xs).toEqual(ys);
  });
});

describe("shuffle", () => {
  it("returns a permutation without mutating the input", () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(input, makeSeededRng(1));
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(input);
  });
});

describe("newId", () => {
  it("returns RFC 4122 v4 ids without crypto.randomUUID", () => {
    const spy = vi.spyOn(globalThis.crypto, "randomUUID");
    const ids = new Set(Array.from({ length: 500 }, newId));
    expect(ids.size).toBe(500);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
