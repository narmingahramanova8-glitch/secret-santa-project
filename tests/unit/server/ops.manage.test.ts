import { describe, expect, it } from "vitest";
import { claimAll, created, EVENT, harness, ORG, tok } from "./harness";

const org = (h: ReturnType<typeof harness>) => h.call({ action: "getOrganizer", eventId: EVENT, organizerToken: ORG });
const act = (h: ReturnType<typeof harness>, body: Record<string, unknown>) => h.call({ eventId: EVENT, organizerToken: ORG, ...body });

describe("organizer management (US5, FR-040–FR-042)", () => {
  it("updates details without touching the draw, and recomputes the expiry", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    await act(h, { action: "draw" });
    const r = await act(h, { action: "updateDetails", details: { name: "New name", exchangeDate: null, budget: "€30", exclusionsEnabled: true } });
    expect(r.body.ok).toBe(true);
    const v = await org(h);
    expect(v.body).toMatchObject({ status: "drawn", round: 1, details: { name: "New name", exchangeDate: null, budget: "€30", exclusionsEnabled: false } });
    // No date: 60 days after creation.
    h.tick(61 * 86_400_000);
    expect((await org(h)).status).toBe(404);
  });

  it("renames keep claim and draw", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    await act(h, { action: "draw" });
    expect((await act(h, { action: "renameParticipant", participantId: ids[0], name: "Anna" })).body.ok).toBe(true);
    expect((await act(h, { action: "renameParticipant", participantId: ids[0], name: "ben" })).body.error).toBe("invalid");
    expect((await h.call({ action: "getMe", eventId: EVENT, token: tok(1) })).body.me.name).toBe("Anna");
    expect((await org(h)).body.round).toBe(1);
  });

  it("after the draw, changes that alter it need confirmation", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    await act(h, { action: "draw" });
    for (const body of [
      { action: "addParticipant", name: "Eve" },
      { action: "removeParticipant", participantId: ids[3] },
      { action: "setExclusions", exclusionsEnabled: true, exclusions: [] },
    ]) {
      expect((await act(h, body)).body.error, body.action).toBe("confirm-required");
    }
    expect((await org(h)).body.rev).toBe(6); // create + 4 claims + draw: nothing else was written
  });

  it("adding after the draw cancels it; removing redraws as a new round", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    await act(h, { action: "draw" });
    await h.call({ action: "revealMatch", eventId: EVENT, token: tok(1) });

    const removed = await act(h, { action: "removeParticipant", participantId: ids[3], confirm: true });
    expect(removed.body.ok).toBe(true);
    let v = await org(h);
    expect(v.body).toMatchObject({ status: "drawn", round: 2 });
    expect(v.body.participants.map((p: { seen: boolean }) => p.seen)).toEqual([false, false, false]);
    expect((await h.call({ action: "getMe", eventId: EVENT, token: tok(4) })).status).toBe(403);

    const added = await act(h, { action: "addParticipant", name: "Eve", confirm: true });
    expect(added.body.ok).toBe(true);
    v = await org(h);
    expect(v.body).toMatchObject({ status: "joining", round: null, canDraw: false, freeCount: 1 });
    expect((await h.call({ action: "claim", eventId: EVENT, participantId: added.body.participantId, token: tok(5) })).body.ok).toBe(true);
    expect((await act(h, { action: "draw" })).body).toMatchObject({ ok: true, round: 1 });
  });

  it("a removal that would leave fewer than 3 after the draw is refused; an impossible redraw applies nothing", async () => {
    const h = harness();
    const { ids } = await created(h, ["Ana", "Ben", "Cem"]);
    await claimAll(h, ids);
    await act(h, { action: "draw" });
    expect((await act(h, { action: "removeParticipant", participantId: ids[0], confirm: true })).body).toEqual({ ok: false, error: "not-allowed", detail: { reason: "too-few" } });
    const r = await act(h, { action: "setExclusions", exclusionsEnabled: true, exclusions: [{ a: ids[0], b: ids[1] }], confirm: true });
    expect(r.body.error).toBe("impossible");
    expect((await org(h)).body).toMatchObject({ round: 1, exclusions: [], details: { exclusionsEnabled: false } });
  });

  it("removing deletes the person's rules and wishlist; deleting the event is final and idempotent", async () => {
    const h = harness();
    const { ids } = await created(h);
    await act(h, { action: "setExclusions", exclusionsEnabled: true, exclusions: [{ a: ids[0], b: ids[1] }, { a: ids[2], b: ids[3] }] });
    await act(h, { action: "removeParticipant", participantId: ids[0] });
    expect((await org(h)).body.exclusions).toEqual([{ id: expect.any(String), a: ids[2], b: ids[3] }]);
    expect((await act(h, { action: "deleteEvent" })).body.error).toBe("invalid");
    expect((await act(h, { action: "deleteEvent", confirm: true })).body).toEqual({ ok: true });
    expect((await h.call({ action: "getEvent", eventId: EVENT })).status).toBe(404);
    expect((await act(h, { action: "deleteEvent", confirm: true })).body).toEqual({ ok: true });
  });
});
