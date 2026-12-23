import { describe, expect, it } from "vitest";
import { claimAll, created, drawn, EVENT, harness, ORG, secret, tok } from "./harness";

/** Every authorized action with params that would succeed for the right caller. */
const organizerActions = (ids: string[]) => [
  { action: "getOrganizer" },
  { action: "updateDetails", details: { name: "Changed", exchangeDate: null, budget: "", exclusionsEnabled: false } },
  { action: "addParticipant", name: "Eve", confirm: true },
  { action: "renameParticipant", participantId: ids[0], name: "Anna" },
  { action: "removeParticipant", participantId: ids[3], confirm: true },
  { action: "setExclusions", exclusionsEnabled: true, exclusions: [], confirm: true },
  { action: "resetClaim", participantId: ids[0], inviteToken: secret(20) },
  { action: "draw" },
  { action: "deleteEvent", confirm: true },
];
const participantActions = [{ action: "getMe" }, { action: "saveWishlist", items: [] }, { action: "revealMatch" }];

const accountActions = (ids: string[]) => [
  { action: "claim", participantId: ids[0] },
  { action: "adopt", organizerToken: secret(1) },
  { action: "getInvite", inviteToken: secret(1) },
  { action: "acceptInvite", inviteToken: secret(1) },
];

async function drawnEvent() {
  const h = harness();
  const { ids } = await drawn(h);
  return { h, ids };
}

describe("authorization matrix (contracts/rpc-api.md invariant 3)", () => {
  it("organizer actions refuse a stranger and a participant, and change nothing", async () => {
    const { h, ids } = await drawnEvent();
    const before = await h.store.get(`ss:event:${EVENT}`);
    for (const a of organizerActions(ids)) {
      for (const as of [tok(99), tok(1)]) {
        const r = await h.call({ ...a, eventId: EVENT, as });
        expect(r.status, `${a.action} as ${as}`).toBe(403);
      }
    }
    expect(await h.store.get(`ss:event:${EVENT}`)).toBe(before);
  });

  it("participant actions refuse a stranger and an organizer who isn't playing", async () => {
    const { h } = await drawnEvent();
    const before = await h.store.get(`ss:event:${EVENT}`);
    for (const a of participantActions) {
      for (const as of [tok(99), ORG]) {
        const r = await h.call({ ...a, eventId: EVENT, as });
        expect(r.status, `${a.action} as ${as}`).toBe(403);
      }
    }
    expect(await h.store.get(`ss:event:${EVENT}`)).toBe(before);
  });

  it("signed out, every action that needs an account answers signed-out, whatever the cookie says", async () => {
    const { h, ids } = await drawnEvent();
    const before = await h.store.get(`ss:event:${EVENT}`);
    h.jar.set("no-session", "other=1");
    h.jar.set("nonsense", "ss_session=nonsense");
    h.jar.set("forged", `ss_session=${secret(1)}.${btoa(ORG).replace(/=+$/, "")}`);
    const all = [...organizerActions(ids), ...participantActions, ...accountActions(ids), { action: "getAccount" }, { action: "deleteAccount", confirm: true, events: [] }];
    for (const a of all) {
      for (const device of [undefined, "no-session", "nonsense", "forged"]) {
        const r = await h.send({ ...a, eventId: EVENT }, device);
        expect(r, `${a.action} with ${device}`).toMatchObject({ status: 401, body: { ok: false, error: "signed-out" } });
      }
    }
    expect(await h.store.get(`ss:event:${EVENT}`)).toBe(before);
  });

  it("signed out, the group link shows the event's name and date only (FR-024)", async () => {
    const { h } = await drawnEvent();
    expect((await h.call({ action: "getEvent", eventId: EVENT })).body).toEqual({ ok: true, signedIn: false, name: "Office Party", exchangeDate: "2026-12-20" });
  });

  it("a stranger who signs in sees names but no pairing, and no free name after the draw", async () => {
    const { h } = await drawnEvent();
    const r = await h.call({ action: "getEvent", eventId: EVENT, as: tok(99) });
    expect(r.body).toMatchObject({ signedIn: true, organizer: false, participant: false, status: "drawn" });
    expect(r.body.participants.every((p: { joined: boolean }) => p.joined)).toBe(true);
  });

  it("each right role works", async () => {
    const { h, ids } = await drawnEvent();
    for (const a of participantActions) expect((await h.call({ ...a, eventId: EVENT, as: tok(2) })).status, a.action).toBe(200);
    for (const a of organizerActions(ids)) {
      const r = await h.call({ ...a, eventId: EVENT, as: ORG });
      expect([200, 409, 422], `${a.action}: ${JSON.stringify(r.body)}`).toContain(r.status);
    }
  });
});

describe("privacy invariants (contracts/rpc-api.md 1–2)", () => {
  it("no response ever carries hashes, account ids, addresses, the pairing list or someone else's wishlist", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    for (let i = 1; i <= 4; i++) await h.call({ action: "saveWishlist", eventId: EVENT, as: tok(i), items: [{ title: `secret-wish-${i}` }] });
    await h.call({ action: "draw", eventId: EVENT, as: ORG });

    const doc = JSON.parse((await h.store.get(`ss:event:${EVENT}`))!);
    const accountIds: string[] = [doc.ownerId, ...doc.participants.map((p: { accountId: string }) => p.accountId)];
    expect(accountIds.every((id) => /^[\w-]{22}$/.test(id))).toBe(true);

    const bodies: { who: string; text: string }[] = [];
    const record = async (who: string, body: Record<string, unknown>) => bodies.push({ who, text: JSON.stringify((await h.call({ eventId: EVENT, ...body })).body) });
    await record("public", { action: "getEvent" });
    await record("stranger", { action: "getEvent", as: tok(99) });
    await record("organizer", { action: "getOrganizer", as: ORG });
    for (let i = 1; i <= 4; i++) {
      await record(`p${i}`, { action: "getMe", as: tok(i) });
      await record(`p${i}`, { action: "revealMatch", as: tok(i) });
    }
    for (const { who, text } of bodies) {
      expect(text, who).not.toMatch(/Hash|accountId|ownerId|assignments|@example/);
      for (const id of accountIds) expect(text, who).not.toContain(id);
      const wishes = text.match(/secret-wish-\d/g) ?? [];
      expect(new Set(wishes).size, who).toBeLessThanOrEqual(2); // own (getMe) or recipient's (reveal), never more
      if (!who.startsWith("p") || who === "public") expect(wishes, who).toEqual([]);
    }
    // Across all four reveals, every person is someone's recipient exactly once.
    const reveals = bodies.filter((b) => b.text.includes("recipient")).map((b) => JSON.parse(b.text).recipient.name);
    expect(new Set(reveals).size).toBe(4);
  });
});

describe("a page still open for another account on the same browser", () => {
  it("gets nothing and changes nothing, although the cookie is valid", async () => {
    const h = harness();
    const { ids } = await drawn(h);
    // tok(1)'s tab, after tok(2) signed in in another tab.
    const as2 = (body: Record<string, unknown>) => h.call({ ...body, eventId: EVENT, account: tok(1), as: tok(2) });
    for (const body of [
      { action: "getEvent" },
      { action: "getMe" },
      { action: "revealMatch" },
      { action: "saveWishlist", items: [] },
      { action: "claim", participantId: ids[0] },
      { action: "signOut" },
      { action: "deleteAccount", confirm: true, events: [] },
    ]) {
      expect(await as2(body), body.action).toMatchObject({ status: 401, body: { ok: false, error: "signed-out" } });
    }
    expect((await h.call({ action: "revealMatch", eventId: EVENT, account: tok(2), as: tok(2) })).status).toBe(200);
  });

  it("learns that it is signed out, also where signed-out visitors see something", async () => {
    const h = harness();
    await created(h);
    expect((await h.call({ action: "getEvent", eventId: EVENT, account: tok(1) })).body).toEqual({ ok: false, error: "signed-out" });
    expect((await h.call({ action: "getEvent", eventId: EVENT })).body).toMatchObject({ ok: true, signedIn: false });
  });
});
