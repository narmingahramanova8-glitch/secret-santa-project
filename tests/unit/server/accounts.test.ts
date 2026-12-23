import { describe, expect, it } from "vitest";
import { hashToken } from "../../../server/secrets";
import { sampleDocV1 } from "./fixtures";
import { claimAll, created, drawn, EVENT, EVENT2, harness, ORG, secret, tok, type Harness } from "./harness";

const events = async (h: Harness, as: string) => (await h.call({ action: "getAccount", as })).body.events as Record<string, unknown>[];
const party = { eventId: EVENT, name: "Office Party", exchangeDate: "2026-12-20" };

describe("my events (US2, FR-020, FR-021, SC-003)", () => {
  it("lists what the account organizes and plays in, newest first, on every device", async () => {
    const h = harness();
    const { ids } = await created(h);
    await h.call({ action: "claim", eventId: EVENT, participantId: ids[0], as: ORG });
    h.tick(1000);
    const second = await created(h, ["Ana", "Ben", "Cem"], { eventId: EVENT2, as: tok(1) });
    await h.call({ action: "claim", eventId: EVENT2, participantId: second.ids[0], as: ORG });
    await h.signIn(ORG, "laptop");
    const list = [
      { ...party, eventId: EVENT2, organizer: false, participant: true },
      { ...party, organizer: true, participant: true },
    ];
    expect(await events(h, ORG)).toEqual(list);
    expect(await events(h, "laptop")).toEqual(list);
    expect(await events(h, tok(1))).toEqual([{ ...party, eventId: EVENT2, organizer: true, participant: false }]);
  });

  it("drops events that are gone or no longer include the account", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    expect(await events(h, tok(1))).toHaveLength(1);
    await h.call({ action: "resetClaim", eventId: EVENT, participantId: ids[0], as: ORG });
    expect(await events(h, tok(1))).toEqual([]);
    await h.call({ action: "deleteEvent", eventId: EVENT, confirm: true, as: ORG });
    expect(await events(h, tok(2))).toEqual([]);
    expect(await events(h, ORG)).toEqual([]);
  });

  it("finds an event again by opening it, should the list ever miss it", async () => {
    const h = harness();
    await created(h);
    for (const key of [...(h.store as any).keys()].filter((k: string) => k.startsWith("ss:account:"))) {
      const raw = (await h.store.get(key))!;
      await h.store.compareAndSet(key, raw, JSON.stringify({ ...JSON.parse(raw), events: [] }), null);
    }
    expect(await events(h, ORG)).toEqual([]);
    await h.call({ action: "getOrganizer", eventId: EVENT, as: ORG });
    expect(await events(h, ORG)).toHaveLength(1);
  });

  it("keeps an event that was moved to a later date, past the end it was first listed with", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    const later = { name: "Office Party", exchangeDate: "2027-02-20", budget: "$25", exclusionsEnabled: false };
    await h.call({ action: "updateDetails", eventId: EVENT, as: ORG, details: later });
    h.tick(45 * 86_400_000); // 25 January: the first end date, 19 January, has passed
    await created(h, ["Ana", "Ben", "Cem"], { eventId: EVENT2, as: tok(1), details: later });
    expect((await events(h, tok(1))).map((e) => e.eventId)).toEqual([EVENT2, EVENT]);
  });

  it("makes room in a full list by letting go of events that are gone", async () => {
    const h = harness();
    await h.signIn(ORG);
    const key = [...(h.store as any).keys()].find((k: string) => k.startsWith("ss:account:"))!;
    const raw = (await h.store.get(key))!;
    const gone = Array.from({ length: 100 }, (_, i) => ({ eventId: secret(i), addedAt: "2026-01-01T10:00:00.000Z", expiresAt: "2027-01-19T09:59:59.000Z" }));
    await h.store.compareAndSet(key, raw, JSON.stringify({ ...JSON.parse(raw), events: gone }), null);
    await created(h);
    expect(await events(h, ORG)).toHaveLength(1);
  });

  it("refuses a 101st event in plain terms", async () => {
    const h = harness();
    await h.signIn(ORG);
    const key = [...(h.store as any).keys()].find((k: string) => k.startsWith("ss:account:"))!;
    const raw = (await h.store.get(key))!;
    const full = Array.from({ length: 100 }, (_, i) => ({ eventId: secret(i), addedAt: new Date(h.now()).toISOString(), expiresAt: "2027-01-19T09:59:59.000Z" }));
    await h.store.compareAndSet(key, raw, JSON.stringify({ ...JSON.parse(raw), events: full }), null);
    await expect(created(h)).rejects.toThrow(/too-many-events/);
  });
});

describe("unused accounts (FR-044)", () => {
  it("are gone after 12 months, and not before", async () => {
    const h = harness();
    await h.signIn(ORG);
    const accounts = () => [...(h.store as any).keys()].filter((k: string) => k.startsWith("ss:account:")).length;
    h.tick(364 * 86_400_000);
    expect(accounts()).toBe(1);
    h.tick(2 * 86_400_000);
    expect(accounts()).toBe(0);
  });
});

describe("deleting an account (US5, FR-043, SC-007)", () => {
  /** `named`: the events the confirmation told the person about. */
  const remove = (h: Harness, as: string, named: string[] = []) => h.call({ action: "deleteAccount", confirm: true, events: named, as });
  /** Run something once, right before the store does `method` on a key that starts with `prefix`. */
  const before = (h: Harness, method: "compareAndSet" | "createIfAbsent" | "delete", prefix: string, run: () => Promise<unknown>) => {
    const real = h.store[method] as (...a: any[]) => Promise<any>;
    let armed = true;
    (h.store as any)[method] = async (key: string, ...rest: unknown[]) => {
      if (armed && key.startsWith(prefix)) {
        armed = false;
        await run();
      }
      return real(key, ...rest);
    };
  };

  it("asks for confirmation", async () => {
    const h = harness();
    expect((await h.call({ action: "deleteAccount", as: ORG })).body.error).toBe("confirm-required");
    expect((await h.call({ action: "getAccount", as: ORG })).status).toBe(200);
  });

  it("changes nothing when it would delete an event the confirmation did not name", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    await h.signIn(ORG, "laptop");
    await created(h, ["Ana", "Ben", "Cem"], { eventId: EVENT2 });
    for (const named of [undefined, "x", [], [EVENT]]) {
      const r = await h.call({ action: "deleteAccount", confirm: true, events: named, as: "laptop" });
      expect(r.body.error, String(named)).toBe("confirm-required");
    }
    expect(await events(h, ORG)).toHaveLength(2);
    expect((await h.call({ action: "getMe", eventId: EVENT, as: tok(1) })).status).toBe(200);
    expect((await remove(h, "laptop", [EVENT, EVENT2])).body).toEqual({ ok: true });
  });

  it("a name picked while the account is being deleted is not left with nobody (both orders)", async () => {
    const h = harness();
    const { ids } = await created(h);
    await h.signIn(tok(1));
    const cookie = h.jar.get(tok(1))!;
    const claim = (id?: string) => {
      h.jar.set("tab 2", cookie);
      return h.send({ action: "claim", eventId: EVENT, participantId: id }, "tab 2");
    };
    // The whole deletion fits between the claim's reading and writing.
    before(h, "compareAndSet", "ss:event:", () => remove(h, tok(1)));
    expect((await claim(ids[0])).body.error).toBe("signed-out");
    // The claim arrives in the middle of the deletion.
    await h.signIn(tok(2));
    h.jar.set("tab 2", h.jar.get(tok(2))!);
    let late: { body: Record<string, unknown> } | null = null;
    before(h, "delete", "ss:account:", async () => (late = await h.send({ action: "claim", eventId: EVENT, participantId: ids[1] }, "tab 2")));
    await remove(h, tok(2));
    expect(late!.body.error).toBe("signed-out");
    const v = await h.call({ action: "getOrganizer", eventId: EVENT, as: ORG });
    expect(v.body.participants.map((p: { joined: boolean }) => p.joined)).toEqual([false, false, false, false]);
  });

  it("an event created meanwhile does not stay behind without an organizer", async () => {
    const h = harness();
    await h.signIn(ORG);
    before(h, "createIfAbsent", "ss:event:", () => remove(h, ORG));
    await expect(created(h)).rejects.toThrow(/signed-out/);
    expect(await h.store.get(`ss:event:${EVENT}`)).toBeNull();
  });

  it("an old event moved meanwhile keeps its organizer link working", async () => {
    const h = harness();
    const doc = { ...sampleDocV1(), organizerHash: await hashToken(secret(0)) };
    await h.store.createIfAbsent(`ss:event:${EVENT}`, JSON.stringify(doc), Date.parse(doc.expiresAt) / 1000);
    await h.signIn(ORG);
    before(h, "compareAndSet", "ss:event:", () => remove(h, ORG));
    const adopt = (as: string) => h.call({ action: "adopt", eventId: EVENT, organizerToken: secret(0), as });
    expect((await adopt(ORG)).body.error).toBe("signed-out");
    expect((await adopt(tok(9))).body).toEqual({ ok: true });
  });

  it("can be tried again when it could not finish", async () => {
    const h = harness();
    await created(h);
    const real = h.store.delete;
    h.store.delete = async () => {
      throw new Error("redis down");
    };
    expect((await remove(h, ORG, [EVENT])).status).toBe(500);
    h.store.delete = real;
    expect((await remove(h, ORG, [EVENT])).body).toEqual({ ok: true });
    expect(await h.store.get(`ss:event:${EVENT}`)).toBeNull();
  });

  it("deletes its events for everyone, signs out every device, and starts empty next time", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    await h.signIn(ORG, "laptop");
    const r = await remove(h, ORG, [EVENT]);
    expect(r.body).toEqual({ ok: true });
    expect(r.cookie).toMatch(/Max-Age=0/);
    expect((await h.send({ action: "getAccount" }, "laptop")).status).toBe(401);
    expect((await h.call({ action: "getMe", eventId: EVENT, as: tok(1) })).status).toBe(404);
    h.tick(60_000);
    expect(await events(h, ORG)).toEqual([]);
  });

  it("before the draw, its name is free again and its wishlist is gone", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    await h.call({ action: "saveWishlist", eventId: EVENT, as: tok(1), items: [{ title: "Socks" }] });
    await remove(h, tok(1));
    const v = await h.call({ action: "getOrganizer", eventId: EVENT, as: ORG });
    expect(v.body.participants[0]).toMatchObject({ joined: false, waiting: false, hasWishlist: false });
    // The same address again is a new account without the old name.
    h.tick(60_000);
    expect((await h.call({ action: "getMe", eventId: EVENT, as: tok(1) })).status).toBe(403);
  });

  it("after the draw, the matches stay and the organizer can invite someone to the name", async () => {
    const h = harness();
    const { ids } = await drawn(h);
    const before = await h.call({ action: "revealMatch", eventId: EVENT, as: tok(1) });
    await remove(h, tok(1));
    const v = await h.call({ action: "getOrganizer", eventId: EVENT, as: ORG });
    expect(v.body).toMatchObject({ status: "drawn", round: 1 });
    expect(v.body.participants[0]).toMatchObject({ joined: false, waiting: true });
    expect((await h.call({ action: "resetClaim", eventId: EVENT, participantId: ids[0], inviteToken: secret(1), as: ORG })).body.ok).toBe(true);
    await h.call({ action: "acceptInvite", eventId: EVENT, inviteToken: secret(1), as: tok(9) });
    expect((await h.call({ action: "revealMatch", eventId: EVENT, as: tok(9) })).body.recipient.name).toBe(before.body.recipient.name);
  });
});
