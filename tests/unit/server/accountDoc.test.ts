import { describe, expect, it } from "vitest";
import { accountExpiry, addEventHint, addSession, dropSession, findSession, isAccountDoc, newAccount, touchSession } from "../../../server/accountDoc";
import { EVENT, EVENT2, secret } from "./harness";

const DAY = 86_400_000;
const T0 = Date.parse("2026-12-23T10:00:00.000Z");
const at = (days: number) => new Date(T0 + days * DAY).toISOString();
const acct = () => addSession(newAccount(secret(1), at(0)), "h1", at(0));

describe("account document (data-model.md)", () => {
  it("keeps the newest 20 sessions", () => {
    let d = newAccount(secret(1), at(0));
    for (let i = 0; i < 25; i++) d = addSession(d, `h${i}`, at(0));
    expect(d.sessions).toHaveLength(20);
    expect(d.sessions[0]!.hash).toBe("h24");
    expect(isAccountDoc(d)).toBe(true);
  });

  it("a session ends after 90 days without use, and use moves it at most once a day (FR-006)", () => {
    const d = acct();
    expect(findSession(d, "h1", at(90))).not.toBeNull();
    expect(findSession(d, "h1", at(91))).toBeNull();
    expect(findSession(d, "h2", at(0))).toBeNull();
    expect(touchSession(d, "h1", at(0.5))).toBeNull();
    const used = touchSession(d, "h1", at(60))!;
    expect(findSession(used, "h1", at(140))).not.toBeNull();
    expect(used.lastUsedAt).toBe(at(60));
    expect(dropSession(used, "h1").sessions).toEqual([]);
  });

  it("expires 365 days after last use, but never before its events end (FR-044)", () => {
    const d = acct();
    expect(accountExpiry(d)).toBe(T0 / 1000 + 365 * 86_400);
    const near = addEventHint(d, EVENT, at(30), at(0));
    expect(near.kind === "changed" && accountExpiry(near.doc)).toBe(T0 / 1000 + 365 * 86_400);
    const far = addEventHint(d, EVENT, at(500), at(0));
    expect(far.kind === "changed" && accountExpiry(far.doc)).toBe(T0 / 1000 + 501 * 86_400);
  });

  it("lists an event once, follows its end date, and stops at 100", () => {
    const one = addEventHint(acct(), EVENT, at(30), at(0));
    if (one.kind !== "changed") throw new Error();
    expect(addEventHint(one.doc, EVENT, at(30), at(1)).kind).toBe("same");
    const moved = addEventHint(one.doc, EVENT, at(40), at(1));
    expect(moved.kind === "changed" && moved.doc.events).toEqual([{ eventId: EVENT, addedAt: at(0), expiresAt: at(40) }]);
    const two = addEventHint(one.doc, EVENT2, at(30), at(1));
    expect(two.kind === "changed" && two.doc.events.map((e) => e.eventId)).toEqual([EVENT2, EVENT]);
    const full = { ...acct(), events: Array.from({ length: 100 }, (_, i) => ({ eventId: secret(i), addedAt: at(0), expiresAt: at(30) })) };
    expect(addEventHint(full, EVENT, at(30), at(0)).kind).toBe("full");
  });

  it("refuses broken documents", () => {
    for (const bad of [null, {}, { ...acct(), schemaVersion: 2 }, { ...acct(), sessions: [{ hash: 1 }] }, { ...acct(), events: "x" }]) expect(isAccountDoc(bad)).toBe(false);
  });
});
