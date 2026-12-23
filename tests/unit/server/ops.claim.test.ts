import { describe, expect, it } from "vitest";
import { created, drawn, EVENT, harness, ORG, tok } from "./harness";

describe("claiming names (US3, FR-030)", () => {
  it("claims a free name; the same account again succeeds; another account is refused", async () => {
    const h = harness();
    const { ids } = await created(h);
    const claim = (id: string, t: string) => h.call({ action: "claim", eventId: EVENT, participantId: id, as: t });
    expect((await claim(ids[0]!, tok(1))).body).toEqual({ ok: true, participantId: ids[0] });
    expect((await claim(ids[0]!, tok(1))).body).toEqual({ ok: true, participantId: ids[0] });
    expect((await claim(ids[0]!, tok(2))).body.error).toBe("taken");
    // One account, one name (FR-030).
    expect((await claim(ids[1]!, tok(1))).body).toEqual({ ok: false, error: "not-allowed", detail: { reason: "has-name" } });
    const pub = await h.call({ action: "getEvent", eventId: EVENT, as: tok(1) });
    expect(pub.body).toMatchObject({ organizer: false, participant: true });
    expect(pub.body.participants.map((p: { joined: boolean }) => p.joined)).toEqual([true, false, false, false]);
  });

  it("gives the claimer their own page and nothing more", async () => {
    const h = harness();
    const { ids } = await created(h);
    await h.call({ action: "claim", eventId: EVENT, participantId: ids[1], as: tok(1) });
    const me = await h.call({ action: "getMe", eventId: EVENT, as: tok(1) });
    expect(me.body).toMatchObject({ ok: true, status: "joining", round: null, me: { id: ids[1], name: "Ben", wishlist: [], seen: false } });
    expect((await h.call({ action: "getMe", eventId: EVENT, as: tok(2) })).status).toBe(403);
  });

  it("exactly one of two simultaneous claims wins (FR-012)", async () => {
    const h = harness();
    const { ids } = await created(h);
    const results = await Promise.all([
      h.call({ action: "claim", eventId: EVENT, participantId: ids[0], as: tok(1) }),
      h.call({ action: "claim", eventId: EVENT, participantId: ids[0], as: tok(2) }),
    ]);
    expect(results.map((r) => r.body.ok ?? false).filter(Boolean)).toHaveLength(1);
    expect(results.map((r) => r.body.error).filter(Boolean)).toEqual(["taken"]);
  });

  it("follows the account to a second device (US3)", async () => {
    const h = harness();
    const { ids } = await created(h);
    await h.call({ action: "claim", eventId: EVENT, participantId: ids[1], as: tok(1) });
    await h.signIn(tok(1), "laptop");
    expect((await h.call({ action: "getMe", eventId: EVENT, as: "laptop" })).body.me.name).toBe("Ben");
  });

  it("refuses a name after the draw", async () => {
    const h = harness();
    const { ids } = await drawn(h);
    expect((await h.call({ action: "claim", eventId: EVENT, participantId: ids[0], as: tok(9) })).status).toBe(409);
  });
});
