import { describe, expect, it } from "vitest";
import { claimAll, created, EVENT, harness, ORG, tok } from "./harness";

describe("claiming names (US2, FR-011–FR-015)", () => {
  it("claims a free name; the same token again succeeds; another token is refused", async () => {
    const h = harness();
    const { ids } = await created(h);
    const claim = (id: string, t: string) => h.call({ action: "claim", eventId: EVENT, participantId: id, token: t });
    expect((await claim(ids[0]!, tok(1))).body).toEqual({ ok: true, participantId: ids[0] });
    expect((await claim(ids[0]!, tok(1))).body).toEqual({ ok: true, participantId: ids[0] });
    expect((await claim(ids[0]!, tok(2))).body.error).toBe("taken");
    // One device, one name.
    expect((await claim(ids[1]!, tok(1))).body.error).toBe("invalid");
    const pub = await h.call({ action: "getEvent", eventId: EVENT });
    expect(pub.body.participants.map((p: { joined: boolean }) => p.joined)).toEqual([true, false, false, false]);
  });

  it("gives the claimer their own page and nothing more", async () => {
    const h = harness();
    const { ids } = await created(h);
    await h.call({ action: "claim", eventId: EVENT, participantId: ids[1], token: tok(1) });
    const me = await h.call({ action: "getMe", eventId: EVENT, token: tok(1) });
    expect(me.body).toMatchObject({ ok: true, status: "joining", round: null, me: { id: ids[1], name: "Ben", wishlist: [], seen: false } });
    expect((await h.call({ action: "getMe", eventId: EVENT, token: tok(2) })).status).toBe(403);
  });

  it("exactly one of two simultaneous claims wins (FR-012)", async () => {
    const h = harness();
    const { ids } = await created(h);
    const results = await Promise.all([
      h.call({ action: "claim", eventId: EVENT, participantId: ids[0], token: tok(1) }),
      h.call({ action: "claim", eventId: EVENT, participantId: ids[0], token: tok(2) }),
    ]);
    expect(results.map((r) => r.body.ok ?? false).filter(Boolean)).toHaveLength(1);
    expect(results.map((r) => r.body.error).filter(Boolean)).toEqual(["taken"]);
  });

  it("reset before the draw frees the name and locks out the old device", async () => {
    const h = harness();
    const { ids } = await created(h);
    await h.call({ action: "claim", eventId: EVENT, participantId: ids[0], token: tok(1) });
    expect((await h.call({ action: "resetClaim", eventId: EVENT, organizerToken: ORG, participantId: ids[0] })).body.ok).toBe(true);
    expect((await h.call({ action: "getMe", eventId: EVENT, token: tok(1) })).status).toBe(403);
    expect((await h.call({ action: "claim", eventId: EVENT, participantId: ids[0], token: tok(3) })).body.ok).toBe(true);
  });

  it("reset after the draw moves the name to a new token and never frees it", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    await h.call({ action: "draw", eventId: EVENT, organizerToken: ORG });
    const before = await h.call({ action: "revealMatch", eventId: EVENT, token: tok(1) });
    expect((await h.call({ action: "resetClaim", eventId: EVENT, organizerToken: ORG, participantId: ids[0] })).body.error).toBe("invalid");
    expect((await h.call({ action: "resetClaim", eventId: EVENT, organizerToken: ORG, participantId: ids[0], newToken: tok(9) })).body.ok).toBe(true);
    expect((await h.call({ action: "getMe", eventId: EVENT, token: tok(1) })).status).toBe(403);
    const pub = await h.call({ action: "getEvent", eventId: EVENT });
    expect(pub.body.participants[0].joined).toBe(true);
    expect((await h.call({ action: "claim", eventId: EVENT, participantId: ids[0], token: tok(8) })).body.error).toBe("taken");
    const after = await h.call({ action: "revealMatch", eventId: EVENT, token: tok(9) });
    expect(after.body.recipient).toEqual(before.body.recipient);
  });
});
