import { describe, expect, it } from "vitest";
import { load, migrate, migrations, PROBE_KEY, probe, save, STORAGE_KEY } from "../../src/storage/storage";
import type { AppState } from "../../src/domain/types";

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  writes: string[] = [];
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  setItem(k: string, v: string) {
    this.writes.push(k);
    this.map.set(k, v);
  }
}

class BrokenStorage extends MemoryStorage {
  override getItem(): string | null {
    throw new Error("SecurityError");
  }
  override setItem(): void {
    throw new Error("QuotaExceededError");
  }
}

const base = (): AppState => ({
  event: { name: "Party", exchangeDate: "2026-12-20", budget: "$25", exclusionsEnabled: true, createdAt: "2026-12-08T10:00:00Z" },
  participants: [
    { id: "a", name: "Alex", email: "", wishlist: "" },
    { id: "b", name: "Blair", email: "b@x.io", wishlist: "Socks" },
    { id: "c", name: "Casey", email: "", wishlist: "" },
    { id: "d", name: "Dana", email: "", wishlist: "" },
  ],
  exclusions: [{ id: "r1", a: "a", b: "b" }],
  draw: { assignments: { a: "c", b: "d", c: "a", d: "b" }, createdAt: "2026-12-08T10:05:00Z", viewed: ["a"] },
});

const withRaw = (raw: string) => {
  const s = new MemoryStorage();
  s.setItem(STORAGE_KEY, raw);
  return s;
};
const doc = (state: AppState, extra: Record<string, unknown> = {}) => JSON.stringify({ schemaVersion: 1, ...state, ...extra });

describe("load outcomes", () => {
  it("empty when nothing is saved", () => {
    expect(load(new MemoryStorage())).toEqual({ kind: "empty" });
  });
  it("round-trips a saved state", () => {
    const s = new MemoryStorage();
    expect(save(s, base())).toBe(true);
    expect(load(s)).toEqual({ kind: "ok", state: base() });
  });
  it("corrupt on bad JSON, keeping the raw text for copying", () => {
    expect(load(withRaw("{bad json"))).toEqual({ kind: "corrupt", raw: "{bad json" });
  });
  it("corrupt on wrong shape", () => {
    expect(load(withRaw(JSON.stringify({ schemaVersion: 1, event: {} }))).kind).toBe("corrupt");
    expect(load(withRaw("[]")).kind).toBe("corrupt");
    expect(load(withRaw(JSON.stringify({ hello: 1 }))).kind).toBe("corrupt");
  });
  it("corrupt when the draw is not a bijection", () => {
    const s = base();
    s.draw!.assignments = { a: "c", b: "c", c: "a", d: "b" };
    expect(load(withRaw(doc(s))).kind).toBe("corrupt");
  });
  it("corrupt on a self-draw", () => {
    const s = base();
    s.draw!.assignments = { a: "a", b: "d", c: "b", d: "c" };
    s.exclusions = [];
    expect(load(withRaw(doc(s))).kind).toBe("corrupt");
  });
  it("corrupt when an active rule is broken", () => {
    const s = base();
    s.draw!.assignments = { a: "b", b: "a", c: "d", d: "c" };
    expect(load(withRaw(doc(s))).kind).toBe("corrupt");
  });
  it("ok when a saved rule was switched off at draw time", () => {
    const s = base();
    s.event.exclusionsEnabled = false;
    s.draw!.assignments = { a: "b", b: "a", c: "d", d: "c" };
    expect(load(withRaw(doc(s)))).toEqual({ kind: "ok", state: s });
  });
  it("corrupt when a rule or viewed id points at nobody", () => {
    const s = base();
    s.exclusions = [{ id: "r1", a: "a", b: "zzz" }];
    expect(load(withRaw(doc(s))).kind).toBe("corrupt");
    const t = base();
    t.draw!.viewed = ["zzz"];
    expect(load(withRaw(doc(t))).kind).toBe("corrupt");
  });
  it("future when saved by a newer version", () => {
    const raw = doc(base(), { schemaVersion: 99 });
    expect(load(withRaw(raw))).toEqual({ kind: "future", raw });
  });
  it("unavailable when storage throws", () => {
    expect(load(new BrokenStorage())).toEqual({ kind: "unavailable" });
    expect(load(undefined)).toEqual({ kind: "unavailable" });
  });
});

describe("save and probe", () => {
  it("reports a failed write instead of throwing", () => {
    expect(save(new BrokenStorage(), base())).toBe(false);
  });
  it("probe removes its key", () => {
    const s = new MemoryStorage();
    expect(probe(s)).toBe(true);
    expect(s.writes).toContain(PROBE_KEY);
    expect(s.getItem(PROBE_KEY)).toBeNull();
    expect(probe(new BrokenStorage())).toBe(false);
  });
});

describe("migrations", () => {
  it("applies steps in order up to the target version", () => {
    const order: number[] = [];
    migrations[1] = (d) => (order.push(1), { ...d, schemaVersion: 2, one: true });
    migrations[2] = (d) => (order.push(2), { ...d, schemaVersion: 3, two: true });
    try {
      expect(migrate({ schemaVersion: 1 }, 3)).toEqual({ schemaVersion: 3, one: true, two: true });
      expect(order).toEqual([1, 2]);
    } finally {
      delete migrations[1];
      delete migrations[2];
    }
  });
});
