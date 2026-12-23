import { describe, expect, it } from "vitest";
import { expiryFor, isEventDoc, readEventDoc, type EventDoc } from "../../../server/eventDoc";
import { sampleDoc, sampleDocV1 } from "./fixtures";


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
      (d) => ({ ...d, schemaVersion: 3 }),
      (d) => ({ ...d, ownerId: 5 }),
      (d) => ({ ...d, participants: [{ ...d.participants[0], accountId: undefined }] }),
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

describe("reading stored events (FR-052)", () => {
  it("upgrades a feature 004 document without changing names, wishlists, the draw or seen markers", () => {
    const old = sampleDocV1();
    const doc = readEventDoc(JSON.stringify(old));
    expect(doc).toMatchObject({ schemaVersion: 2, rev: 3, ownerId: null, organizerHash: old.organizerHash, status: "drawn", draw: old.draw, details: old.details });
    expect(doc.participants).toEqual(old.participants.map((p) => ({ ...p, accountId: null, inviteHash: null })));
  });
  it("reads the current version as it is and refuses anything else", () => {
    expect(readEventDoc(JSON.stringify(sampleDoc()))).toEqual(sampleDoc());
    for (const raw of ["null", "{}", JSON.stringify({ ...sampleDocV1(), participants: "x" }), JSON.stringify({ ...sampleDoc(), schemaVersion: 9 })]) {
      expect(() => readEventDoc(raw), raw).toThrow();
    }
  });
});
