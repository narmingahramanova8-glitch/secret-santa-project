import { describe, expect, it } from "vitest";
import {
  buildShareLink,
  decodePayload,
  encodePayload,
  makeSharePayload,
  readShareHash,
  type SharePayloadV1,
} from "../../src/share/shareLink";
import type { AppState } from "../../src/domain/types";

const payload = (over: Partial<SharePayloadV1> = {}): SharePayloadV1 => ({
  v: 1,
  e: "Office Party",
  d: "2026-12-20",
  b: "$25",
  g: "Casey",
  r: "Dana",
  w: "Socks",
  t: "2026-12-08",
  ...over,
});

const b64url = (text: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const reencode = (obj: unknown) => b64url(JSON.stringify(obj));
const decodeRaw = (enc: string) =>
  JSON.parse(
    new TextDecoder().decode(
      Uint8Array.from(atob(enc.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (enc.length % 4)) % 4)), (c) =>
        c.charCodeAt(0),
      ),
    ),
  );

describe("encode/decode", () => {
  it("round-trips plain, emoji and non-Latin text", () => {
    for (const p of [payload(), payload({ g: "Zoë 🎄", r: "Ильдар", w: "抹茶 🍵 and 😀😀", b: "€30", d: null })]) {
      expect(decodePayload(encodePayload(p))).toEqual({ ok: true, payload: p });
    }
  });
  it("uses only the base64url alphabet", () => {
    expect(encodePayload(payload({ w: "??>>~~ÿÿ" }))).toMatch(/^[A-Za-z0-9_-]+$/);
  });
  it("contains exactly the SharePayloadV1 fields", () => {
    expect(Object.keys(decodeRaw(encodePayload(payload()))).sort()).toEqual(["b", "d", "e", "g", "r", "t", "v", "w"]);
  });
  it("round-trips a maximum-size payload and stays near the researched size", () => {
    const max = payload({ e: "🎁".repeat(60), b: "🎁".repeat(20), g: "🎁".repeat(40), r: "🎅".repeat(40), w: "🎄".repeat(500) });
    const enc = encodePayload(max);
    expect(decodePayload(enc)).toEqual({ ok: true, payload: max });
    expect(enc.length).toBeLessThan(3700); // research R6: ~3,600 worst case
  });
});

describe("malformed links", () => {
  it.each([
    ["empty", ""],
    ["bad alphabet", "abc$%^"],
    ["not JSON", b64url("hello there")],
    ["array", reencode([1, 2])],
    ["missing field", reencode({ ...payload(), t: undefined })],
    ["extra field", reencode({ ...payload(), x: 1 })],
    ["wrong type", reencode({ ...payload(), g: 5 })],
    ["oversized wishlist", reencode(payload({ w: "x".repeat(501) }))],
    ["bad date", reencode(payload({ d: "20 Dec" }))],
    ["blank recipient", reencode(payload({ r: "  " }))],
    ["too long", "A".repeat(9000)],
  ])("%s → broken", (_label, encoded) => {
    expect(decodePayload(encoded)).toEqual({ ok: false, error: "broken" });
  });
  it("reports links from a newer version", () => {
    expect(decodePayload(reencode({ ...payload(), v: 2 }))).toEqual({ ok: false, error: "newer" });
  });
});

describe("links and payloads", () => {
  it("puts data after '#', never in the query string", () => {
    const link = buildShareLink("https://santa.example/app/", payload());
    const url = new URL(link);
    expect(url.search).toBe("");
    expect(url.hash.startsWith("#/r/")).toBe(true);
    expect(readShareHash(url.hash)).toBe(encodePayload(payload()));
    expect(readShareHash("#/other")).toBeNull();
  });
  it("builds a payload with only the giver's own assignment", () => {
    const state: AppState = {
      event: { name: "Party", exchangeDate: null, budget: "", exclusionsEnabled: false, createdAt: "x" },
      participants: [
        { id: "a", name: "Alex", email: "alex@x.io", wishlist: "A-list" },
        { id: "b", name: "Blair", email: "", wishlist: "B-list" },
        { id: "c", name: "Casey", email: "", wishlist: "C-list" },
      ],
      exclusions: [],
      draw: { assignments: { a: "b", b: "c", c: "a" }, createdAt: "x", viewed: [], sent: [] },
    };
    const p = makeSharePayload(state, "a", "2026-12-08")!;
    expect(p).toEqual({ v: 1, e: "Party", d: null, b: "", g: "Alex", r: "Blair", w: "B-list", t: "2026-12-08" });
    const text = JSON.stringify(p);
    expect(text).not.toContain("Casey");
    expect(text).not.toContain("alex@x.io");
    expect(makeSharePayload({ ...state, draw: null }, "a", "2026-12-08")).toBeNull();
  });
});
