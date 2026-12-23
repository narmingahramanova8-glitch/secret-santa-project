import { describe, expect, it } from "vitest";
import { isValidAssignment } from "../../../src/domain/draw";
import { makeSeededRng } from "../../../src/domain/random";
import * as ops from "../../../server/ops";
import type { EventDoc } from "../../../server/eventDoc";
import { person } from "./fixtures";
import { claimAll, created, EVENT, harness, ORG, tok } from "./harness";

describe("draw and reveal (US3, FR-030–FR-034)", () => {
  it("is refused until every name is claimed", async () => {
    const h = harness();
    const { ids } = await created(h);
    await h.call({ action: "claim", eventId: EVENT, participantId: ids[0], as: tok(1) });
    const r = await h.call({ action: "draw", eventId: EVENT, as: ORG });
    expect(r.body).toEqual({ ok: false, error: "not-allowed", detail: { reason: "names-free" } });
    expect((await h.call({ action: "revealMatch", eventId: EVENT, as: tok(1) })).body).toEqual({ ok: false, error: "not-allowed", detail: { reason: "not-drawn" } });
  });

  it("draws once; each account sees only its own recipient; seen flags reach the organizer", async () => {
    const h = harness();
    const { ids } = await created(h);
    await claimAll(h, ids);
    await h.call({ action: "saveWishlist", eventId: EVENT, as: tok(2), items: [{ title: "Socks" }] });
    const d = await h.call({ action: "draw", eventId: EVENT, as: ORG });
    expect(d.body).toMatchObject({ ok: true, round: 1 });
    expect((await h.call({ action: "draw", eventId: EVENT, as: ORG })).body).toMatchObject({ ok: true, round: 1 });

    const names = ["Ana", "Ben", "Cem", "Dan"];
    const recipients: string[] = [];
    for (let i = 0; i < 4; i++) {
      const m = await h.call({ action: "revealMatch", eventId: EVENT, as: tok(i + 1) });
      expect(Object.keys(m.body).sort()).toEqual(["ok", "recipient", "round"]);
      expect(m.body.recipient.name).not.toBe(names[i]);
      if (m.body.recipient.name === "Ben") expect(m.body.recipient.wishlist).toMatchObject([{ title: "Socks", url: null }]);
      recipients.push(m.body.recipient.name);
      if (i === 1) break;
    }
    const org = await h.call({ action: "getOrganizer", eventId: EVENT, as: ORG });
    expect(org.body.participants.map((p: { seen: boolean }) => p.seen)).toEqual([true, true, false, false]);
    expect(org.body).toMatchObject({ status: "drawn", round: 1, canDraw: false });
  });

  it("reports an impossible draw and saves nothing", async () => {
    const h = harness();
    const { ids } = await created(h, ["Ana", "Ben", "Cem"]);
    await claimAll(h, ids);
    await h.call({
      action: "setExclusions",
      eventId: EVENT,
      as: ORG,
      exclusionsEnabled: true,
      exclusions: [{ a: ids[0], b: ids[1] }],
    });
    const r = await h.call({ action: "draw", eventId: EVENT, as: ORG });
    expect(r.body.error).toBe("impossible");
    expect(r.body.detail.blocked.length).toBeGreaterThan(0);
    expect((await h.call({ action: "getEvent", eventId: EVENT, as: ORG })).body.status).toBe("joining");
  });

  it("1,000 seeded draws over random groups are always valid or correctly impossible (SC-003)", () => {
    const rng = makeSeededRng(2026);
    for (let run = 0; run < 1000; run++) {
      const n = 3 + rng(10);
      const participants = Array.from({ length: n }, (_, i) => person(`p${i}`, `P${i}`, { accountId: `a${i}`, claimedAt: "t" }));
      const exclusions = Array.from({ length: rng(n) }, (_, i) => {
        const a = rng(n);
        const b = (a + 1 + rng(n - 1)) % n;
        return { id: `r${i}`, a: `p${a}`, b: `p${b}` };
      }).filter((r, i, all) => all.findIndex((x) => [x.a, x.b].sort().join() === [r.a, r.b].sort().join()) === i);
      const doc: EventDoc = {
        schemaVersion: 2, rev: 1, id: EVENT, createdAt: "t", expiresAt: "t", ownerId: "o", organizerHash: null,
        details: { name: "x", exchangeDate: null, budget: "", exclusionsEnabled: true },
        participants, exclusions, status: "joining", draw: null,
      };
      const out = ops.draw(doc, { now: "t", rng });
      if (out.ok) {
        expect(isValidAssignment(participants.map((p) => p.id), out.doc!.draw!.assignments, exclusions)).toBe(true);
      } else {
        expect(out.error).toBe("impossible");
      }
    }
  });
});
