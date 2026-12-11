import { describe, expect, it } from "vitest";
import { claimAll, created, EVENT, harness, ORG, tok } from "./harness";

/** Every authorized action with params that would succeed for the right caller. */
const organizerActions = (ids: string[]) => [
  { action: "getOrganizer" },
  { action: "updateDetails", details: { name: "Changed", exchangeDate: null, budget: "", exclusionsEnabled: false } },
  { action: "addParticipant", name: "Eve", confirm: true },
  { action: "renameParticipant", participantId: ids[0], name: "Anna" },
  { action: "removeParticipant", participantId: ids[3], confirm: true },
  { action: "setExclusions", exclusionsEnabled: true, exclusions: [], confirm: true },
  { action: "resetClaim", participantId: ids[0], newToken: tok(20) },
  { action: "draw" },
  { action: "deleteEvent", confirm: true },
];
const participantActions = [{ action: "getMe" }, { action: "saveWishlist", items: [] }, { action: "revealMatch" }];

async function drawnEvent() {
  const h = harness();
  const { ids } = await created(h);
  await claimAll(h, ids);
  await h.call({ action: "draw", eventId: EVENT, organizerToken: ORG });
  return { h, ids };
}

describe("authorization matrix (contracts/rpc-api.md invariant 3)", () => {
  it("organizer actions refuse no token, a wrong token and a participant's token, and change nothing", async () => {
    const { h, ids } = await drawnEvent();
    const before = await h.store.get(`ss:event:${EVENT}`);
    for (const a of organizerActions(ids)) {
      for (const organizerToken of [undefined, tok(99), tok(1)]) {
        const r = await h.call({ ...a, eventId: EVENT, ...(organizerToken ? { organizerToken } : {}) });
        expect(r.status, `${a.action} with ${organizerToken}`).toBe(403);
      }
    }
    expect(await h.store.get(`ss:event:${EVENT}`)).toBe(before);
  });

  it("participant actions refuse no token, a wrong token and the organizer token", async () => {
    const { h } = await drawnEvent();
    const before = await h.store.get(`ss:event:${EVENT}`);
    for (const a of participantActions) {
      for (const token of [undefined, tok(99), ORG]) {
        const r = await h.call({ ...a, eventId: EVENT, ...(token ? { token } : {}) });
        expect(r.status, `${a.action} with ${token}`).toBe(403);
      }
    }
    expect(await h.store.get(`ss:event:${EVENT}`)).toBe(before);
  });

  it("each right token works", async () => {
    const { h, ids } = await drawnEvent();
    for (const a of participantActions) expect((await h.call({ ...a, eventId: EVENT, token: tok(2) })).status, a.action).toBe(200);
    for (const a of organizerActions(ids)) {
      const r = await h.call({ ...a, eventId: EVENT, organizerToken: ORG });
      expect([200, 409, 422], `${a.action}: ${JSON.stringify(r.body)}`).toContain(r.status);
    }
  });
});

describe("privacy invariants (contracts/rpc-api.md 1–2)", () => {
  it("no response ever carries hashes, tokens, the pairing list or someone else's wishlist", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    for (let i = 1; i <= 4; i++) await h.call({ action: "saveWishlist", eventId: EVENT, token: tok(i), items: [{ title: `secret-wish-${i}` }] });
    await h.call({ action: "draw", eventId: EVENT, organizerToken: ORG });

    const bodies: { who: string; text: string }[] = [];
    const record = async (who: string, body: Record<string, unknown>) => bodies.push({ who, text: JSON.stringify((await h.call({ eventId: EVENT, ...body })).body) });
    await record("public", { action: "getEvent" });
    await record("organizer", { action: "getOrganizer", organizerToken: ORG });
    for (let i = 1; i <= 4; i++) {
      await record(`p${i}`, { action: "getMe", token: tok(i) });
      await record(`p${i}`, { action: "revealMatch", token: tok(i) });
    }
    for (const { who, text } of bodies) {
      expect(text, who).not.toMatch(/claimHash|organizerHash|assignments|tok000/);
      expect(text, who).not.toContain(ORG);
      const wishes = text.match(/secret-wish-\d/g) ?? [];
      expect(new Set(wishes).size, who).toBeLessThanOrEqual(2); // own (getMe) or recipient's (reveal), never more
      if (who === "public" || who === "organizer") expect(wishes, who).toEqual([]);
    }
    // Across all four reveals, every person is someone's recipient exactly once.
    const reveals = bodies.filter((b) => b.text.includes("recipient")).map((b) => JSON.parse(b.text).recipient.name);
    expect(new Set(reveals).size).toBe(4);
  });
});
