import { describe, expect, it } from "vitest";
import { dropRole, endSignIn, leftoverRoles, pendingSignIn, roleIsSettled, secondsUntilResend, startSignIn } from "../../src/storage/deviceEvents";
import type { DeviceEvent, DeviceState } from "../../src/storage/schema";

const ID = "AbCdEfGhIjKlMnOpQrStUv";
const ID2 = "BbCdEfGhIjKlMnOpQrStUv";
const T = "zyxwvutsrqponmlkjihg_-";
const T2 = "Zyxwvutsrqponmlkjihg_-";
const entry = (over: Partial<DeviceEvent> = {}): DeviceEvent => ({
  eventId: ID,
  name: "Office Party",
  exchangeDate: "2026-12-20",
  organizerToken: T,
  participantToken: T2,
  participantId: "p1",
  addedAt: "2026-12-11T10:00:00Z",
  ...over,
});
const state = (events: DeviceEvent[]): DeviceState => ({ events, legacy: null, signIn: null });

describe("roles left on this device by feature 004 (005 FR-050)", () => {
  it("lists each role with its token", () => {
    const s = state([entry(), entry({ eventId: ID2, organizerToken: null })]);
    expect(leftoverRoles(s)).toEqual([
      { eventId: ID, role: "organizer", token: T },
      { eventId: ID, role: "participant", token: T2 },
      { eventId: ID2, role: "participant", token: T2 },
    ]);
    expect(leftoverRoles(state([]))).toEqual([]);
  });

  it("drops one role at a time, and the event with its last role", () => {
    const one = dropRole(state([entry()]), ID, "organizer");
    expect(one.events).toEqual([entry({ organizerToken: null })]);
    expect(dropRole(one, ID, "participant").events).toEqual([]);
  });

  it("is settled once the role moved or never will, and kept when the server could not decide", () => {
    for (const over of [null, "forbidden", "not-found", "invalid"] as const) expect(roleIsSettled(over), String(over)).toBe(true);
    for (const later of ["offline", "busy", "server-error", "rate-limited", "signed-out"] as const) expect(roleIsSettled(later), later).toBe(false);
    // The account cannot take it now; the role may be another person's, who signs in here next.
    expect(roleIsSettled("not-allowed")).toBe(false);
  });
});

describe("the code step across a reload (005 FR-004)", () => {
  const t0 = Date.parse("2026-12-11T10:00:00.000Z");
  it("remembers the address for the code's 10 minutes", () => {
    const s = startSignIn(state([]), "ana@example.com", 60, t0);
    expect(pendingSignIn(s, t0 + 5_000)).toEqual({ email: "ana@example.com", requestedAt: "2026-12-11T10:00:00.000Z" });
    expect(pendingSignIn(s, t0 + 10 * 60_000 + 1)).toBeNull();
    expect(pendingSignIn(endSignIn(s), t0)).toBeNull();
  });
  it("counts down to the next code, also when the server says one was already sent", () => {
    const s = pendingSignIn(startSignIn(state([]), "ana@example.com", 40, t0), t0)!;
    expect(secondsUntilResend(s, t0)).toBe(40);
    expect(secondsUntilResend(s, t0 + 39_500)).toBe(1);
    expect(secondsUntilResend(s, t0 + 40_000)).toBe(0);
    expect(secondsUntilResend(s, t0 + 90_000)).toBe(0);
  });
  it("never counts longer than a minute when the clock was changed", () => {
    const s = pendingSignIn(startSignIn(state([]), "ana@example.com", 60, t0), t0 - 3_600_000);
    expect(s === null || secondsUntilResend(s, t0 - 3_600_000) <= 60).toBe(true);
  });
});
