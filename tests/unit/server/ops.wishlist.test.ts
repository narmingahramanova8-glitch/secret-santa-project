import { describe, expect, it } from "vitest";
import { claimAll, created, EVENT, harness, ORG, tok } from "./harness";

describe("wishlists (US4, FR-020–FR-022)", () => {
  it("saves, assigns ids, and validates", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    const r = await h.call({ action: "saveWishlist", eventId: EVENT, token: tok(1), items: [{ title: " Book ", url: "https://e.io/b" }, { title: "Tea" }] });
    expect(r.body.wishlist).toEqual([
      { id: expect.any(String), title: "Book", url: "https://e.io/b" },
      { id: expect.any(String), title: "Tea", url: null },
    ]);
    const kept = await h.call({ action: "saveWishlist", eventId: EVENT, token: tok(1), items: [{ id: r.body.wishlist[0].id, title: "Book 2" }] });
    expect(kept.body.wishlist[0].id).toBe(r.body.wishlist[0].id);
    for (const items of [[{ title: "" }], [{ title: "x", url: "javascript:alert(1)" }], Array.from({ length: 21 }, () => ({ title: "x" })), "nope"]) {
      expect((await h.call({ action: "saveWishlist", eventId: EVENT, token: tok(1), items })).body.error).toBe("invalid");
    }
  });

  it("can change after the draw and the giver sees the latest version; the organizer sees only a flag", async () => {
    const h = harness();
    const { ids } = await created(h, ["Ana", "Ben", "Cem"]);
    await claimAll(h, ids);
    await h.call({ action: "draw", eventId: EVENT, organizerToken: ORG });
    // Find who drew Ana (token 1).
    let giver = 0;
    for (let i = 2; i <= 3; i++) {
      const m = await h.call({ action: "revealMatch", eventId: EVENT, token: tok(i) });
      if (m.body.recipient.name === "Ana") giver = i;
    }
    await h.call({ action: "saveWishlist", eventId: EVENT, token: tok(1), items: [{ title: "Scarf" }] });
    const m = await h.call({ action: "revealMatch", eventId: EVENT, token: tok(giver) });
    expect(m.body.recipient.wishlist.map((w: { title: string }) => w.title)).toEqual(["Scarf"]);
    const org = await h.call({ action: "getOrganizer", eventId: EVENT, organizerToken: ORG });
    expect(org.body.participants[0].hasWishlist).toBe(true);
    expect(JSON.stringify(org.body)).not.toContain("Scarf");
  });
});
