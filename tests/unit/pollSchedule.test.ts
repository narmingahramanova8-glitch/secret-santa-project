import { describe, expect, it } from "vitest";
import { POLL_MS, shouldFetch } from "../../src/state/pollSchedule";

describe("polling schedule (FR-071, research R9)", () => {
  it("polls every 15 seconds while visible", () => {
    expect(POLL_MS).toBe(15_000);
    expect(shouldFetch({ visible: true, lastFetch: 0, now: 14_999, reason: "tick" })).toBe(false);
    expect(shouldFetch({ visible: true, lastFetch: 0, now: 15_000, reason: "tick" })).toBe(true);
  });
  it("never polls while hidden", () => {
    expect(shouldFetch({ visible: false, lastFetch: 0, now: 60_000, reason: "tick" })).toBe(false);
  });
  it("fetches at once when the page becomes visible or regains focus, unless it just did", () => {
    expect(shouldFetch({ visible: true, lastFetch: 0, now: 5_000, reason: "visible" })).toBe(true);
    expect(shouldFetch({ visible: true, lastFetch: 0, now: 500, reason: "focus" })).toBe(false);
  });
});
