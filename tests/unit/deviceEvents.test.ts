import { describe, expect, it } from "vitest";
import { dropClaim, forget, refreshCache, rememberClaim, rememberOrganizer } from "../../src/storage/deviceEvents";
import type { DeviceState } from "../../src/storage/schema";

const ID = "AbCdEfGhIjKlMnOpQrStUv";
const ID2 = "BbCdEfGhIjKlMnOpQrStUv";
const T = "zyxwvutsrqponmlkjihg_-";
const T2 = "Zyxwvutsrqponmlkjihg_-";
const NOW = "2026-12-11T10:00:00Z";
const empty: DeviceState = { events: [], legacy: null };
const info = { name: "Office Party", exchangeDate: "2026-12-20" };

describe("device memory (FR-006, FR-007, FR-013)", () => {
  it("remembers organizer access and a claim on one entry", () => {
    let s = rememberOrganizer(empty, ID, T, info, NOW);
    s = rememberClaim(s, ID, "p1", T2, info, NOW);
    expect(s.events).toEqual([
      { eventId: ID, ...info, organizerToken: T, participantToken: T2, participantId: "p1", addedAt: NOW },
    ]);
  });

  it("puts new events first and keeps at most 100", () => {
    let s = empty;
    for (let i = 0; i < 105; i++) s = rememberOrganizer(s, `${String(i).padStart(3, "0")}CdEfGhIjKlMnOpQrStUv`.slice(0, 22), T, info, NOW);
    expect(s.events).toHaveLength(100);
    expect(s.events[0]!.eventId.startsWith("104")).toBe(true);
  });

  it("drops a claim but keeps organizer access; drops the entry when nothing is left", () => {
    let s = rememberClaim(rememberOrganizer(empty, ID, T, info, NOW), ID, "p1", T2, info, NOW);
    s = dropClaim(s, ID);
    expect(s.events[0]).toMatchObject({ organizerToken: T, participantToken: null, participantId: null });
    const onlyClaim = dropClaim(rememberClaim(empty, ID2, "p1", T2, info, NOW), ID2);
    expect(onlyClaim.events).toEqual([]);
  });

  it("forgets one event and refreshes cached details", () => {
    let s = rememberOrganizer(rememberOrganizer(empty, ID, T, info, NOW), ID2, T, info, NOW);
    s = refreshCache(s, ID, { name: "Renamed", exchangeDate: null });
    expect(s.events.find((e) => e.eventId === ID)).toMatchObject({ name: "Renamed", exchangeDate: null });
    expect(forget(s, ID).events.map((e) => e.eventId)).toEqual([ID2]);
  });

  it("returns the same object when nothing changes", () => {
    const s = rememberOrganizer(empty, ID, T, info, NOW);
    expect(refreshCache(s, ID, info)).toBe(s);
  });
});
