import { describe, expect, it } from "vitest";
import { emptyState, reducer, type Action } from "../../src/state/reducer";
import type { AppState } from "../../src/domain/types";

const T = "2026-12-08T10:00:00Z";
const run = (actions: Action[], start: AppState = emptyState(T)) => actions.reduce(reducer, start);
const add = (id: string, name: string, extra: Partial<{ email: string; wishlist: string }> = {}): Action => ({
  type: "addParticipant",
  id,
  input: { name, email: extra.email ?? "", wishlist: extra.wishlist ?? "" },
});

const setup = () =>
  run([
    { type: "setEventDetails", name: "Party", budget: "$25" },
    add("a", "Alex"),
    add("b", "Blair"),
    add("c", "Casey"),
    add("d", "Dana"),
    { type: "setExclusionsEnabled", enabled: true },
    { type: "addRule", id: "r1", a: "a", b: "b" },
  ]);
const drawn = () => reducer(setup(), { type: "applyDraw", assignments: { a: "c", b: "d", c: "a", d: "b" }, createdAt: T });

describe("participants", () => {
  it("adds with normalised name and refuses duplicates without throwing", () => {
    const s = run([add("a", "  Sam  "), add("b", "sam")]);
    expect(s.participants).toEqual([{ id: "a", name: "Sam", email: "", wishlist: "" }]);
  });
  it("edits name, email and wishlist and keeps rules (FR-003a)", () => {
    const s = reducer(setup(), { type: "editParticipant", id: "a", input: { name: "Alexa", email: "a@x.io", wishlist: "Tea" } });
    expect(s.participants[0]).toEqual({ id: "a", name: "Alexa", email: "a@x.io", wishlist: "Tea" });
    expect(s.exclusions).toHaveLength(1);
  });
  it("refuses an edit that collides with another name", () => {
    const s0 = setup();
    expect(reducer(s0, { type: "editParticipant", id: "a", input: { name: "BLAIR", email: "", wishlist: "" } })).toBe(s0);
  });
  it("removing someone deletes their rules (FR-005)", () => {
    const s = reducer(setup(), { type: "removeParticipant", id: "b" });
    expect(s.participants.map((p) => p.id)).toEqual(["a", "c", "d"]);
    expect(s.exclusions).toEqual([]);
  });
});

describe("rules", () => {
  it("refuses self-pairs, duplicates and unknown people", () => {
    const s0 = setup();
    expect(reducer(s0, { type: "addRule", id: "x", a: "a", b: "a" })).toBe(s0);
    expect(reducer(s0, { type: "addRule", id: "x", a: "b", b: "a" })).toBe(s0);
    expect(reducer(s0, { type: "addRule", id: "x", a: "a", b: "zzz" })).toBe(s0);
  });
  it("keeps rules when exclusions are switched off", () => {
    const s = reducer(setup(), { type: "setExclusionsEnabled", enabled: false });
    expect(s.exclusions).toHaveLength(1);
    expect(s.event.exclusionsEnabled).toBe(false);
  });
});

describe("draw lock (FR-031, FR-032)", () => {
  it("rejects a draw that breaks an active rule", () => {
    const s0 = setup();
    expect(reducer(s0, { type: "applyDraw", assignments: { a: "b", b: "a", c: "d", d: "c" }, createdAt: T })).toBe(s0);
  });
  it("locks membership, rules and the switch after a draw", () => {
    const s0 = drawn();
    for (const action of [
      add("e", "Erin"),
      { type: "removeParticipant", id: "a" },
      { type: "addRule", id: "r2", a: "c", b: "d" },
      { type: "removeRule", id: "r1" },
      { type: "setExclusionsEnabled", enabled: false },
      { type: "applyDraw", assignments: { a: "d", b: "c", c: "b", d: "a" }, createdAt: T },
    ] as Action[]) {
      expect(reducer(s0, action)).toBe(s0);
    }
  });
  it("allows event details and participant edits after a draw", () => {
    const s = run(
      [
        { type: "setEventDetails", budget: "$30", exchangeDate: "2026-12-24", name: "Big Party" },
        { type: "editParticipant", id: "b", input: { name: "Blaire", email: "b@x.io", wishlist: "Socks" } },
      ],
      drawn(),
    );
    expect(s.event).toMatchObject({ name: "Big Party", budget: "$30", exchangeDate: "2026-12-24" });
    expect(s.participants[1]).toMatchObject({ name: "Blaire", email: "b@x.io", wishlist: "Socks" });
    expect(s.draw?.assignments).toEqual(drawn().draw?.assignments);
  });
});

describe("viewed, reset and new event", () => {
  it("markViewed is idempotent", () => {
    const s = run([{ type: "markViewed", id: "a" }, { type: "markViewed", id: "a" }], drawn());
    expect(s.draw?.viewed).toEqual(["a"]);
  });
  it("resetDraw clears pairings and viewed ticks and unlocks", () => {
    const s = run([{ type: "markViewed", id: "a" }, { type: "resetDraw" }], drawn());
    expect(s.draw).toBeNull();
    expect(reducer(s, { type: "removeParticipant", id: "a" }).participants).toHaveLength(3);
  });
  it("startNewEvent clears everything (FR-033)", () => {
    expect(reducer(run([{ type: "markSent", id: "a" }], drawn()), { type: "startNewEvent", createdAt: "later" })).toEqual(
      emptyState("later"),
    );
    expect(reducer(drawn(), { type: "startNewEvent", createdAt: "later" })).toEqual(emptyState("later"));
  });
});

describe("sent markers (FR-023a)", () => {
  it("a new draw starts with no sent markers", () => {
    expect(drawn().draw?.sent).toEqual([]);
  });
  it("markSent adds the id once", () => {
    const once = reducer(drawn(), { type: "markSent", id: "a" });
    expect(once.draw?.sent).toEqual(["a"]);
    expect(reducer(once, { type: "markSent", id: "a" })).toBe(once);
    expect(reducer(once, { type: "markSent", id: "c" }).draw?.sent).toEqual(["a", "c"]);
  });
  it("markSent is ignored without a draw or for an unknown id", () => {
    const s0 = setup();
    expect(reducer(s0, { type: "markSent", id: "a" })).toBe(s0);
    const d = drawn();
    expect(reducer(d, { type: "markSent", id: "zzz" })).toBe(d);
  });
  it("edits after the draw leave sent markers alone", () => {
    const s = run(
      [
        { type: "markSent", id: "a" },
        { type: "markViewed", id: "b" },
        { type: "editParticipant", id: "c", input: { name: "Cassie", email: "c@x.io", wishlist: "Tea" } },
        { type: "editParticipant", id: "a", input: { name: "Alexa", email: "", wishlist: "Books" } },
        { type: "setEventDetails", name: "Big Party", budget: "$30", exchangeDate: "2026-12-24" },
      ],
      drawn(),
    );
    expect(s.draw?.sent).toEqual(["a"]);
  });
  it("resetDraw discards sent markers with the draw", () => {
    const s = run([{ type: "markSent", id: "a" }, { type: "resetDraw" }], drawn());
    expect(s.draw).toBeNull();
    const again = reducer(s, { type: "applyDraw", assignments: { a: "c", b: "d", c: "a", d: "b" }, createdAt: T });
    expect(again.draw?.sent).toEqual([]);
  });
});
