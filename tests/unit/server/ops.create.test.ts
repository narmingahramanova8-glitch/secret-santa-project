import { describe, expect, it } from "vitest";
import { created, EVENT, harness, ORG, tok } from "./harness";

const details = { name: "Office Party", exchangeDate: "2026-12-20", budget: "$25", exclusionsEnabled: true };
const create = (h: ReturnType<typeof harness>, over: Record<string, unknown> = {}) =>
  h.call({ action: "createEvent", eventId: EVENT, organizerToken: ORG, details, names: ["Ana", "Ben", "Cem"], exclusions: [], ...over });

describe("createEvent (US1, FR-001, FR-002)", () => {
  it("saves the event and the organizer can read it back", async () => {
    const h = harness();
    expect((await create(h, { exclusions: [{ a: 0, b: 1 }] })).body).toEqual({ ok: true, rev: 1 });
    const org = await h.call({ action: "getOrganizer", eventId: EVENT, organizerToken: ORG });
    expect(org.body).toMatchObject({ ok: true, rev: 1, status: "joining", round: null, details, canDraw: false, freeCount: 3 });
    expect(org.body.participants.map((p: { name: string }) => p.name)).toEqual(["Ana", "Ben", "Cem"]);
    const [ana, ben] = org.body.participants;
    expect(org.body.exclusions).toEqual([{ id: expect.any(String), a: ana.id, b: ben.id }]);
  });

  it("validates details, names and rules", async () => {
    const cases: Record<string, unknown>[] = [
      { details: { ...details, name: "  " } },
      { details: { ...details, name: "x".repeat(61) } },
      { details: { ...details, budget: "x".repeat(21) } },
      { details: { ...details, exchangeDate: "20/12/2026" } },
      { names: ["Ana", "Ben"] },
      { names: Array.from({ length: 51 }, (_, i) => `P${i}`) },
      { names: ["Ana", "ana ", "Cem"] },
      { names: ["Ana", "Ben", "x".repeat(41)] },
      { exclusions: [{ a: 0, b: 0 }] },
      { exclusions: [{ a: 0, b: 1 }, { a: 1, b: 0 }] },
      { exclusions: [{ a: 0, b: 9 }] },
      { organizerToken: "short" },
    ];
    for (const over of cases) {
      const h = harness();
      expect((await create(h, over)).body.error, JSON.stringify(over)).toBe("invalid");
    }
  });

  it("is idempotent for the same organizer and refuses another one", async () => {
    const h = harness();
    await create(h);
    expect((await create(h)).body).toEqual({ ok: true, rev: 1 });
    expect((await create(h, { organizerToken: tok(9) })).body.error).toBe("invalid");
  });

  it("normalises names and keeps their order", async () => {
    const h = harness();
    await create(h, { names: ["  Mary   Ann ", "Ben", "Cem"] });
    const pub = await h.call({ action: "getEvent", eventId: EVENT });
    expect(pub.body.participants.map((p: { name: string }) => p.name)).toEqual(["Mary Ann", "Ben", "Cem"]);
  });

  it("refuses the organizer view without the right token", async () => {
    const h = harness();
    await created(h);
    expect((await h.call({ action: "getOrganizer", eventId: EVENT })).status).toBe(403);
    expect((await h.call({ action: "getOrganizer", eventId: EVENT, organizerToken: tok(5) })).status).toBe(403);
    expect((await h.call({ action: "getOrganizer", eventId: "ZZZZZZZZZZZZZZZZZZZZZZ", organizerToken: ORG })).status).toBe(404);
  });
});
