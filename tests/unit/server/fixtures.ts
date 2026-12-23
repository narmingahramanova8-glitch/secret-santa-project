import type { EventDoc, ServerParticipant } from "../../../server/eventDoc";

export const person = (id: string, name: string, over: Partial<ServerParticipant> = {}): ServerParticipant => ({
  id,
  name,
  accountId: null,
  claimHash: null,
  inviteHash: null,
  claimedAt: null,
  wishlist: [],
  seenAt: null,
  ...over,
});

export const sampleDoc = (): EventDoc => ({
  schemaVersion: 2,
  rev: 1,
  id: "AbCdEfGhIjKlMnOpQrStUv",
  createdAt: "2026-12-11T10:00:00.000Z",
  expiresAt: "2027-01-19T09:59:59.000Z",
  ownerId: "owner-account",
  organizerHash: null,
  details: { name: "Party", exchangeDate: "2026-12-20", budget: "$25", exclusionsEnabled: false },
  participants: [
    person("p1", "Ana"),
    person("p2", "Ben", { accountId: "ben-account", claimedAt: "2026-12-11T10:01:00.000Z", wishlist: [{ id: "w1", title: "Socks", url: null }] }),
    person("p3", "Cem"),
  ],
  exclusions: [],
  status: "joining",
  draw: null,
});

/** The same event as feature 004 stored it: tokens instead of accounts. */
export const sampleDocV1 = () => ({
  schemaVersion: 1,
  rev: 3,
  id: "AbCdEfGhIjKlMnOpQrStUv",
  createdAt: "2026-12-11T10:00:00.000Z",
  expiresAt: "2027-01-19T09:59:59.000Z",
  organizerHash: "a".repeat(64),
  details: { name: "Party", exchangeDate: "2026-12-20", budget: "$25", exclusionsEnabled: false },
  participants: [
    { id: "p1", name: "Ana", claimHash: "b".repeat(64), claimedAt: "2026-12-11T10:01:00.000Z", wishlist: [{ id: "w1", title: "Socks", url: null }], seenAt: null },
    { id: "p2", name: "Ben", claimHash: "c".repeat(64), claimedAt: "2026-12-11T10:02:00.000Z", wishlist: [], seenAt: "2026-12-12T10:02:00.000Z" },
    { id: "p3", name: "Cem", claimHash: "d".repeat(64), claimedAt: "2026-12-11T10:03:00.000Z", wishlist: [], seenAt: null },
  ],
  exclusions: [],
  status: "drawn",
  draw: { assignments: { p1: "p2", p2: "p3", p3: "p1" }, drawnAt: "2026-12-12T10:00:00.000Z", round: 1 },
});
