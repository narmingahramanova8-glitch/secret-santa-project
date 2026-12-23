import { describe, expect, it } from "vitest";
import { hashToken } from "../../../server/secrets";
import { sampleDocV1 } from "./fixtures";
import { EVENT, harness, ORG, secret, tok, type Harness } from "./harness";

/** A live, drawn event exactly as feature 004 stored it: organizer secret(0), players secret(1..3). */
async function oldEvent(h: Harness) {
  const doc = sampleDocV1();
  doc.organizerHash = await hashToken(secret(0));
  for (const [i, p] of doc.participants.entries()) p.claimHash = await hashToken(secret(i + 1));
  await h.store.createIfAbsent(`ss:event:${EVENT}`, JSON.stringify(doc), Date.parse(doc.expiresAt) / 1000);
  return doc;
}
const adopt = (h: Harness, as: string, body: Record<string, unknown>) => h.call({ action: "adopt", eventId: EVENT, as, ...body });

describe("events made before accounts (US6, FR-050 to FR-052)", () => {
  it("moves the organizer and a player to accounts, and nothing else changes", async () => {
    const h = harness();
    const old = await oldEvent(h);
    expect((await adopt(h, ORG, { organizerToken: secret(0) })).body).toEqual({ ok: true });
    expect((await adopt(h, ORG, { token: secret(1) })).body).toEqual({ ok: true });
    const v = await h.call({ action: "getOrganizer", eventId: EVENT, as: ORG });
    expect(v.body).toMatchObject({ status: "drawn", round: 1, details: old.details });
    expect(v.body.participants.map((p: any) => [p.name, p.joined, p.waiting, p.hasWishlist, p.seen])).toEqual([
      ["Ana", true, false, true, false],
      ["Ben", true, false, false, true],
      ["Cem", true, false, false, false],
    ]);
    expect((await h.call({ action: "revealMatch", eventId: EVENT, as: ORG })).body.recipient.name).toBe("Ben");
    expect((await h.call({ action: "getAccount", as: ORG })).body.events).toEqual([{ eventId: EVENT, name: "Party", exchangeDate: "2026-12-20", organizer: true, participant: true }]);
  });

  it("gives each role to the first account only; repeating it is safe", async () => {
    const h = harness();
    await oldEvent(h);
    await adopt(h, tok(1), { token: secret(1) });
    expect((await adopt(h, tok(1), { token: secret(1) })).body.ok).toBe(true);
    expect((await adopt(h, tok(2), { token: secret(1) })).status).toBe(403);
    await adopt(h, ORG, { organizerToken: secret(0) });
    expect((await adopt(h, ORG, { organizerToken: secret(0) })).body.ok).toBe(true);
    expect((await adopt(h, tok(2), { organizerToken: secret(0) })).status).toBe(403);
  });

  it("refuses unknown tokens, a second name, and requests without a token", async () => {
    const h = harness();
    await oldEvent(h);
    expect((await adopt(h, tok(1), { token: secret(77) })).status).toBe(403);
    expect((await adopt(h, tok(1), {})).body.error).toBe("invalid");
    await adopt(h, tok(1), { token: secret(1) });
    expect((await adopt(h, tok(1), { token: secret(2) })).body).toMatchObject({ error: "not-allowed", detail: { reason: "has-name" } });
    expect((await adopt(h, tok(2), { token: secret(2) })).body.ok).toBe(true);
  });

  it("an old token alone opens nothing any more, but the organizer can reset an unmoved name", async () => {
    const h = harness();
    await oldEvent(h);
    await adopt(h, ORG, { organizerToken: secret(0) });
    expect((await h.call({ action: "getMe", eventId: EVENT, token: secret(1) })).status).toBe(401);
    expect((await h.call({ action: "resetClaim", eventId: EVENT, participantId: "p1", inviteToken: secret(9), as: ORG })).body.ok).toBe(true);
    expect((await adopt(h, tok(1), { token: secret(1) })).status).toBe(403);
    expect((await h.call({ action: "acceptInvite", eventId: EVENT, inviteToken: secret(9), as: tok(1) })).body.ok).toBe(true);
  });
});
