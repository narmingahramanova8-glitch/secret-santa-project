import { describe, expect, it } from "vitest";
import { claimAll, created, drawn, EVENT, harness, ORG, secret, tok, type Harness } from "./harness";

const org = (h: Harness) => h.call({ action: "getOrganizer", eventId: EVENT, as: ORG });
const act = (h: Harness, body: Record<string, unknown>) => h.call({ eventId: EVENT, as: ORG, ...body });
const reset = (h: Harness, participantId: string | undefined, inviteToken?: string) => act(h, { action: "resetClaim", participantId, inviteToken });
const accept = (h: Harness, inviteToken: string, as: string) => h.call({ action: "acceptInvite", eventId: EVENT, inviteToken, as });
const names = async (h: Harness) => (await h.call({ action: "getEvent", eventId: EVENT, as: tok(50) })).body.participants as { name: string; joined: boolean }[];

describe("resetting a name before the draw (US4, FR-031, FR-032)", () => {
  it("frees it, clears its wishlist and locks out the old account", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    await h.call({ action: "saveWishlist", eventId: EVENT, as: tok(1), items: [{ title: "Wrong person's wish" }] });
    expect((await reset(h, ids[0])).body.ok).toBe(true);
    expect((await h.call({ action: "getMe", eventId: EVENT, as: tok(1) })).status).toBe(403);
    expect((await names(h))[0]).toMatchObject({ name: "Ana", joined: false });
    expect((await h.call({ action: "claim", eventId: EVENT, participantId: ids[0], as: tok(9) })).body.ok).toBe(true);
    expect((await h.call({ action: "getMe", eventId: EVENT, as: tok(9) })).body.me.wishlist).toEqual([]);
  });

  it("leaves a free name as it is", async () => {
    const h = harness();
    const { ids } = await created(h);
    expect((await reset(h, ids[0])).body).toEqual({ ok: true, rev: 1 });
  });
});

describe("resetting a name after the draw (US4, FR-032 to FR-036)", () => {
  it("needs an invite, keeps the match, and never shows the name as free", async () => {
    const h = harness();
    const { ids } = await drawn(h);
    const before = await h.call({ action: "revealMatch", eventId: EVENT, as: tok(1) });
    expect((await reset(h, ids[0])).body.error).toBe("invalid");
    expect((await reset(h, ids[0], "short")).body.error).toBe("invalid");
    expect((await reset(h, ids[0], secret(1))).body.ok).toBe(true);
    expect((await h.call({ action: "revealMatch", eventId: EVENT, as: tok(1) })).status).toBe(403);
    expect((await names(h)).every((p) => p.joined)).toBe(true);
    expect((await h.call({ action: "claim", eventId: EVENT, participantId: ids[0], as: tok(9) })).body.error).toBe("not-allowed");
    expect((await org(h)).body.participants[0]).toMatchObject({ joined: false, waiting: true, seen: false });

    expect((await h.call({ action: "getInvite", eventId: EVENT, inviteToken: secret(1), as: tok(9) })).body).toEqual({ ok: true, name: "Ana", eventName: "Office Party" });
    expect((await accept(h, secret(1), tok(9))).body).toEqual({ ok: true, participantId: ids[0] });
    expect((await h.call({ action: "revealMatch", eventId: EVENT, as: tok(9) })).body.recipient).toEqual(before.body.recipient);
    expect((await org(h)).body.participants[0]).toMatchObject({ joined: true, waiting: false });
  });

  it("an invite works once; repeating it by the same account is harmless", async () => {
    const h = harness();
    const { ids } = await drawn(h);
    await reset(h, ids[0], secret(1));
    expect((await accept(h, secret(1), tok(9))).body.ok).toBe(true);
    expect((await accept(h, secret(1), tok(9))).body).toEqual({ ok: true, participantId: ids[0] });
    expect((await accept(h, secret(1), tok(10))).status).toBe(403);
    expect((await h.call({ action: "getInvite", eventId: EVENT, inviteToken: secret(1), as: tok(10) })).status).toBe(403);
  });

  it("two people opening it together: exactly one gets the name", async () => {
    const h = harness();
    const { ids } = await drawn(h);
    await reset(h, ids[0], secret(1));
    await h.signIn(tok(9));
    await h.signIn(tok(10));
    const both = await Promise.all([accept(h, secret(1), tok(9)), accept(h, secret(1), tok(10))]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 403]);
  });

  it("a newer invite replaces the older one", async () => {
    const h = harness();
    const { ids } = await drawn(h);
    await reset(h, ids[0], secret(1));
    expect((await reset(h, ids[0], secret(2))).body.ok).toBe(true);
    expect((await accept(h, secret(1), tok(9))).status).toBe(403);
    expect((await accept(h, secret(2), tok(9))).body.ok).toBe(true);
  });

  it("someone who already has a name cannot use it, and it stays good for the right person", async () => {
    const h = harness();
    const { ids } = await drawn(h);
    await reset(h, ids[0], secret(1));
    expect((await h.call({ action: "getInvite", eventId: EVENT, inviteToken: secret(1), as: tok(2) })).body).toMatchObject({ error: "not-allowed", detail: { reason: "has-name" } });
    expect((await accept(h, secret(1), tok(2))).body).toMatchObject({ error: "not-allowed", detail: { reason: "has-name" } });
    expect((await accept(h, secret(1), tok(1))).body.ok).toBe(true); // the old holder may return
  });

  it("removing someone or changing the rules still redraws, with the waiting name in it", async () => {
    const h = harness();
    const { ids } = await drawn(h);
    await reset(h, ids[0], secret(1));
    expect((await act(h, { action: "removeParticipant", participantId: ids[3], confirm: true })).body.ok).toBe(true);
    expect((await act(h, { action: "setExclusions", exclusionsEnabled: true, exclusions: [], confirm: true })).body.ok).toBe(true);
    expect((await org(h)).body).toMatchObject({ status: "drawn", round: 3 });
    expect((await accept(h, secret(1), tok(9))).body.ok).toBe(true);
    expect((await h.call({ action: "revealMatch", eventId: EVENT, as: tok(9) })).body.round).toBe(3);
  });

  it("adding someone cancels the draw: the waiting name is free and its invite is over (FR-037)", async () => {
    const h = harness();
    const { ids } = await drawn(h);
    await reset(h, ids[0], secret(1));
    expect((await act(h, { action: "addParticipant", name: "Eve", confirm: true })).body.ok).toBe(true);
    expect((await names(h)).map((p) => p.joined)).toEqual([false, true, true, true, false]);
    expect((await accept(h, secret(1), tok(9))).status).toBe(403);
    expect((await act(h, { action: "draw" })).body).toMatchObject({ error: "not-allowed", detail: { reason: "names-free" } });
    expect((await h.call({ action: "claim", eventId: EVENT, participantId: ids[0], as: tok(9) })).body.ok).toBe(true);
  });
});
