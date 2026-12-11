import { describe, expect, it } from "vitest";
import {
  isPastDate,
  nameKey,
  normalizeName,
  todayLocal,
  validateBudget,
  validateEventName,
  validateParticipantName,
  validateRule,
} from "../../src/domain/validation";
import type { ExclusionRule } from "../../src/domain/types";

const p = (id: string, name: string) => ({ id, name });

describe("name normalisation", () => {
  it("trims, collapses inner whitespace and applies NFC", () => {
    expect(normalizeName("  Mary   Ann \t")).toBe("Mary Ann");
    expect(normalizeName("Zoé")).toBe("Zoé"); // combining accent → precomposed
  });
  it("builds a case-insensitive key", () => {
    expect(nameKey("sam ")).toBe(nameKey("Sam"));
    expect(nameKey("Mary  Ann")).toBe(nameKey("mary ann"));
  });
});

describe("participant names", () => {
  const existing = [p("1", "Sam"), p("2", "Mary Ann")];

  it("accepts a valid new name", () => {
    expect(validateParticipantName("Alex", existing)).toBeUndefined();
  });
  it("requires a name of 1–40 characters", () => {
    expect(validateParticipantName("   ", [])).toBeDefined();
    expect(validateParticipantName("x".repeat(41), [])).toBeDefined();
    expect(validateParticipantName("x".repeat(40), [])).toBeUndefined();
  });
  it("refuses duplicate names regardless of case and spacing", () => {
    expect(validateParticipantName("sam ", existing)).toMatch(/already/i);
    expect(validateParticipantName("mary  ann", existing)).toMatch(/already/i);
  });
  it("lets a participant keep their own name when editing", () => {
    expect(validateParticipantName("SAM", existing, "1")).toBeUndefined();
  });
  it("refuses the 51st participant", () => {
    const fifty = Array.from({ length: 50 }, (_, i) => p(String(i), `P${i}`));
    expect(validateParticipantName("New", fifty)).toMatch(/50/);
    // editing within a full list is fine
    expect(validateParticipantName("P0 edited", fifty, "0")).toBeUndefined();
  });
});

describe("event validation", () => {
  it("requires an event name of 1–60 characters", () => {
    expect(validateEventName("")).toBeDefined();
    expect(validateEventName("  ")).toBeDefined();
    expect(validateEventName("x".repeat(60))).toBeUndefined();
    expect(validateEventName("x".repeat(61))).toBeDefined();
  });
  it("caps budget at 20 characters and allows empty", () => {
    expect(validateBudget("")).toBeUndefined();
    expect(validateBudget("$25")).toBeUndefined();
    expect(validateBudget("x".repeat(21))).toBeDefined();
  });
});

describe("dates are local calendar dates", () => {
  it("formats today from local fields, not UTC", () => {
    const late = new Date(2026, 11, 8, 23, 30); // 23:30 local on 8 Dec
    expect(todayLocal(late)).toBe("2026-12-08");
  });
  it("flags only dates strictly before today", () => {
    const now = new Date(2026, 11, 8, 0, 5);
    expect(isPastDate("2026-12-07", now)).toBe(true);
    expect(isPastDate("2026-12-08", now)).toBe(false);
    expect(isPastDate("2026-12-09", now)).toBe(false);
    expect(isPastDate(null, now)).toBe(false);
  });
});

describe("exclusion rules", () => {
  const rules: ExclusionRule[] = [{ id: "r1", a: "1", b: "2" }];
  it("refuses self-pairs", () => {
    expect(validateRule("1", "1", [])).toMatch(/themselves/i);
  });
  it("refuses duplicates in either order", () => {
    expect(validateRule("1", "2", rules)).toMatch(/already/i);
    expect(validateRule("2", "1", rules)).toMatch(/already/i);
    expect(validateRule("1", "3", rules)).toBeUndefined();
  });
  it("caps rules at 200", () => {
    const many = Array.from({ length: 200 }, (_, i) => ({ id: `r${i}`, a: `a${i}`, b: `b${i}` }));
    expect(validateRule("x", "y", many)).toMatch(/200/);
  });
  it("requires both people", () => {
    expect(validateRule("", "1", [])).toBeDefined();
  });
});
