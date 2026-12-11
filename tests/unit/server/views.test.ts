import { describe, expect, it } from "vitest";
import { canDraw, organizerView, publicView } from "../../../server/views";
import { sampleDoc } from "./fixtures";

describe("views: the privacy boundary", () => {
  it("public view has names and joined state only", () => {
    const v = publicView(sampleDoc());
    expect(v.participants).toEqual([
      { id: "p1", name: "Ana", joined: false },
      { id: "p2", name: "Ben", joined: true },
      { id: "p3", name: "Cem", joined: false },
    ]);
    expect(JSON.stringify(v)).not.toMatch(/claimHash|organizerHash|Socks|assignments/);
  });

  it("organizer view has flags, never wishlist items, hashes or pairings", () => {
    const doc = { ...sampleDoc(), status: "drawn" as const, draw: { assignments: { p1: "p2", p2: "p3", p3: "p1" }, drawnAt: "t", round: 1 } };
    doc.participants = doc.participants.map((p) => ({ ...p, claimHash: "c".repeat(63) + p.id.slice(-1) }));
    const v = organizerView(doc);
    expect(v.participants[1]).toEqual({ id: "p2", name: "Ben", joined: true, hasWishlist: true, seen: false });
    expect(v.round).toBe(1);
    expect(JSON.stringify(v)).not.toMatch(/claimHash|organizerHash|Socks|assignments|"p1":"p2"/);
  });

  it("canDraw needs joining, 3–50 people and every name claimed", () => {
    const doc = sampleDoc();
    expect(canDraw(doc)).toBe(false);
    doc.participants = doc.participants.map((p) => ({ ...p, claimHash: "h" + p.id }));
    expect(canDraw(doc)).toBe(true);
    expect(organizerView(doc).freeCount).toBe(0);
    expect(canDraw({ ...doc, participants: doc.participants.slice(0, 2) })).toBe(false);
  });
});
