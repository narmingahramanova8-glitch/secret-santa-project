import { describe, expect, it } from "vitest";
import { expiryFor, isEventDoc, type EventDoc } from "../../../server/eventDoc";
import { sampleDoc } from "./fixtures";


describe("event expiry (FR-050, research R8)", () => {
  it("is 30 days after the exchange date, at the end of that day in UTC+14", () => {
    expect(expiryFor("2026-12-20", "2026-12-11T10:00:00.000Z")).toBe("2027-01-19T09:59:59.000Z");
  });
  it("is 60 days after creation without a date", () => {
    expect(expiryFor(null, "2026-12-11T10:00:00.000Z")).toBe("2027-02-09T10:00:00.000Z");
  });
});

describe("EventDoc shape check", () => {
  it("accepts a valid document", () => {
    expect(isEventDoc(sampleDoc())).toBe(true);
  });
  it("rejects unknown versions and broken shapes", () => {
    const bad: ((d: EventDoc) => unknown)[] = [
      (d) => ({ ...d, schemaVersion: 2 }),
      (d) => ({ ...d, rev: 0 }),
      (d) => ({ ...d, status: "done" }),
      (d) => ({ ...d, status: "drawn" }), // drawn without a draw
      (d) => ({ ...d, draw: { assignments: {}, drawnAt: "x", round: 1 } }), // draw while joining
      (d) => ({ ...d, participants: [d.participants[0], d.participants[0]] }),
      (d) => ({ ...d, exclusions: [{ id: "r", a: "p1", b: "zz" }] }),
      () => null,
      () => "text",
    ];
    for (const f of bad) expect(isEventDoc(f(sampleDoc()))).toBe(false);
  });
});
