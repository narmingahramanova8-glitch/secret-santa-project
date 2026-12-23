import { describe, expect, it } from "vitest";
import { createMemoryStore } from "../../../server/store/memoryStore";
import type { Store } from "../../../server/store/store";
import { createUpstashStore } from "../../../server/store/upstashStore";

/** A fake Upstash REST endpoint backed by a tiny Redis model, recording every command. */
function fakeUpstash() {
  const data = new Map<string, { value: string; exat: number | null }>();
  const commands: unknown[][] = [];
  let nowSec = 1_000_000;
  const fetchFn = async (_url: string | URL | Request, init?: RequestInit) => {
    const cmd = JSON.parse(String(init?.body)) as (string | number)[];
    commands.push(cmd);
    const alive = (k: string) => {
      const e = data.get(k);
      if (e && e.exat !== null && e.exat <= nowSec) data.delete(k);
      return data.get(k);
    };
    const [name, ...args] = cmd;
    let result: unknown = null;
    if (name === "MGET") result = args.map((k) => alive(String(k))?.value ?? null);
    else if (name === "GET") result = alive(String(args[0]))?.value ?? null;
    else if (name === "SET") {
      const [k, v, nx, , exat] = args.map(String);
      if (nx === "NX" && alive(k!)) result = null;
      else (data.set(k!, { value: v!, exat: Number(exat) }), (result = "OK"));
    } else if (name === "DEL") result = data.delete(String(args[0])) ? 1 : 0;
    else if (name === "EVAL") {
      const [script, , key, a1, a2, a3] = args.map(String);
      if (script!.includes("DECR")) {
        const e = alive(key!);
        if (e) e.value = String(Number(e.value) - 1);
        result = 1;
      } else if (script!.includes("INCR")) {
        const e = alive(key!);
        const n = (e ? Number(e.value) : 0) + 1;
        data.set(key!, { value: String(n), exat: e ? e.exat : nowSec + Number(a1) });
        result = n;
      } else {
        const e = alive(key!);
        if (!e) result = -1;
        else if (e.value !== a1) result = 0;
        else (data.set(key!, { value: a2!, exat: a3 ? Number(a3) : e.exat }), (result = 1));
      }
    }
    return new Response(JSON.stringify({ result }), { status: 200 });
  };
  return { fetchFn, commands, data, advance: (s: number) => (nowSec += s), now: () => nowSec * 1000 };
}

const suites: [string, () => { store: Store; advance: (s: number) => void }][] = [
  [
    "memory",
    () => {
      let t = 1_000_000_000;
      return { store: createMemoryStore(() => t), advance: (s) => (t += s * 1000) };
    },
  ],
  [
    "upstash (fake fetch)",
    () => {
      const f = fakeUpstash();
      return { store: createUpstashStore({ url: "https://redis.example", token: "tok", fetchFn: f.fetchFn }), advance: f.advance };
    },
  ],
];

for (const [label, make] of suites) {
  describe(`store contract: ${label}`, () => {
    it("creates once and reads back", async () => {
      const { store } = make();
      expect(await store.createIfAbsent("k", "v1", 4_000_000_000)).toBe(true);
      expect(await store.createIfAbsent("k", "v2", 4_000_000_000)).toBe(false);
      expect(await store.get("k")).toBe("v1");
      expect(await store.get("missing")).toBeNull();
    });

    it("compare-and-set succeeds only against the value read", async () => {
      const { store } = make();
      await store.createIfAbsent("k", "v1", 4_000_000_000);
      expect(await store.compareAndSet("k", "v1", "v2", null)).toBe("ok");
      expect(await store.compareAndSet("k", "v1", "v3", null)).toBe("conflict");
      expect(await store.get("k")).toBe("v2");
      expect(await store.compareAndSet("nope", "x", "y", null)).toBe("missing");
    });

    it("reads many at once, in order, with null for what is missing", async () => {
      const { store } = make();
      await store.createIfAbsent("a", "1", 4_000_000_000);
      await store.createIfAbsent("c", "3", 4_000_000_000);
      expect(await store.getMany(["a", "b", "c"])).toEqual(["1", null, "3"]);
      expect(await store.getMany([])).toEqual([]);
    });

    it("deletes", async () => {
      const { store } = make();
      await store.createIfAbsent("k", "v1", 4_000_000_000);
      await store.delete("k");
      expect(await store.get("k")).toBeNull();
    });

    it("counts within a window and resets after it expires", async () => {
      const { store, advance } = make();
      expect(await store.incrWindow("rl", 60)).toBe(1);
      expect(await store.incrWindow("rl", 60)).toBe(2);
      advance(61);
      expect(await store.incrWindow("rl", 60)).toBe(1);
    });

    it("takes a count back, within the same window only", async () => {
      const { store, advance } = make();
      await store.incrWindow("rl", 60);
      await store.incrWindow("rl", 60);
      await store.decrWindow("rl");
      expect(await store.incrWindow("rl", 60)).toBe(2);
      advance(61);
      await store.decrWindow("rl");
      expect(await store.get("rl")).toBeNull();
      expect(await store.incrWindow("rl", 60)).toBe(1);
    });
  });
}

describe("upstash commands", () => {
  it("sends the documented REST commands with the bearer token", async () => {
    const f = fakeUpstash();
    const seen: RequestInit[] = [];
    const store = createUpstashStore({
      url: "https://redis.example",
      token: "tok",
      fetchFn: (u, init) => (seen.push(init!), f.fetchFn(u, init)),
    });
    await store.createIfAbsent("k", "v", 1_700_000_000);
    await store.get("k");
    await store.compareAndSet("k", "v", "w", 1_800_000_000);
    await store.delete("k");
    expect(f.commands[0]).toEqual(["SET", "k", "v", "NX", "EXAT", 1_700_000_000]);
    expect(f.commands[1]).toEqual(["GET", "k"]);
    expect(f.commands[2]![0]).toBe("EVAL");
    expect(f.commands[2]!.slice(2)).toEqual([1, "k", "v", "w", "1800000000"]);
    expect(f.commands[3]).toEqual(["DEL", "k"]);
    expect((seen[0]!.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("throws on a REST error so the handler answers server-error", async () => {
    const store = createUpstashStore({
      url: "https://redis.example",
      token: "tok",
      fetchFn: async () => new Response(JSON.stringify({ error: "WRONGPASS" }), { status: 401 }),
    });
    await expect(store.get("k")).rejects.toThrow();
  });
});
