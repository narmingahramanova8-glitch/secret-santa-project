import { describe, expect, it } from "vitest";
import { canDraw, organizerView, publicCard, publicView } from "../../../server/views";
import { sampleDoc } from "./fixtures";

describe("views: the privacy boundary", () => {
  it("public view has names and joined state only", () => {
    const v = publicView(sampleDoc(), "nobody");
    expect(v.participants).toEqual([
      { id: "p1", name: "Ana", joined: false },
      { id: "p2", name: "Ben", joined: true },
      { id: "p3", name: "Cem", joined: false },
    ]);
    expect(JSON.stringify(v)).not.toMatch(/Hash|account|Socks|assignments/);
    expect(v).toMatchObject({ signedIn: true, organizer: false, participant: false });
    expect(publicView(sampleDoc(), "owner-account")).toMatchObject({ organizer: true, participant: false });
    expect(publicView(sampleDoc(), "ben-account")).toMatchObject({ organizer: false, participant: true });
  });

  it("the signed-out card has the name and date only (FR-024)", () => {
    expect(publicCard(sampleDoc())).toEqual({ signedIn: false, name: "Party", exchangeDate: "2026-12-20" });
  });

  it("a name waiting for its invite looks taken to everyone but the organizer", () => {
    const doc = { ...sampleDoc(), status: "drawn" as const, draw: { assignments: { p1: "p2", p2: "p3", p3: "p1" }, drawnAt: "t", round: 1 } };
    expect(publicView(doc, "nobody").participants.map((p) => p.joined)).toEqual([true, true, true]);
    expect(organizerView(doc).participants.map((p) => [p.joined, p.waiting])).toEqual([[false, true], [true, false], [false, true]]);
  });

  it("organizer view has flags, never wishlist items, hashes or pairings", () => {
    const doc = { ...sampleDoc(), status: "drawn" as const, draw: { assignments: { p1: "p2", p2: "p3", p3: "p1" }, drawnAt: "t", round: 1 } };
    doc.participants = doc.participants.map((p) => ({ ...p, accountId: `account-${p.id}` }));
    const v = organizerView(doc);
    expect(v.participants[1]).toEqual({ id: "p2", name: "Ben", joined: true, waiting: false, hasWishlist: true, seen: false });
    expect(v.round).toBe(1);
    expect(JSON.stringify(v)).not.toMatch(/Hash|account|Socks|assignments|"p1":"p2"/);
  });

  it("canDraw needs joining, 3–50 people and every name claimed", () => {
    const doc = sampleDoc();
    expect(canDraw(doc)).toBe(false);
    doc.participants = doc.participants.map((p) => (p.id === "p1" ? { ...p, claimHash: "a 004 claim still counts" } : { ...p, accountId: p.id }));
    expect(canDraw(doc)).toBe(true);
    expect(organizerView(doc).freeCount).toBe(0);
    expect(canDraw({ ...doc, participants: doc.participants.slice(0, 2) })).toBe(false);
  });
});
