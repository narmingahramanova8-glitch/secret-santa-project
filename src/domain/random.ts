/** Returns an unbiased integer in [0, maxExclusive). */
export type Rng = (maxExclusive: number) => number;

const UINT32 = 0x1_0000_0000;

/** Secure RNG backed by crypto.getRandomValues, using rejection to avoid modulo bias. */
export function cryptoRng(): Rng {
  // Filled in blocks: a call per number would take most of a large draw's time.
  const buf = new Uint32Array(256);
  let next = buf.length;
  return (max) => {
    if (!Number.isInteger(max) || max <= 0) throw new RangeError("max must be a positive integer");
    const limit = UINT32 - (UINT32 % max);
    let x: number;
    do {
      if (next === buf.length) {
        globalThis.crypto.getRandomValues(buf);
        next = 0;
      }
      x = buf[next++]!;
    } while (x >= limit);
    return x % max;
  };
}

/** Deterministic RNG for tests (mulberry32). Not for real draws. */
export function makeSeededRng(seed: number): Rng {
  let s = seed >>> 0;
  return (max) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const u = ((t ^ (t >>> 14)) >>> 0) / UINT32;
    return Math.floor(u * max);
  };
}

/** Fisher–Yates shuffle returning a new array. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
