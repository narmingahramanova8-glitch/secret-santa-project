import type { EventDoc } from "../../../server/eventDoc";

export const sampleDoc = (): EventDoc => ({
  schemaVersion: 1,
  rev: 1,
  id: "AbCdEfGhIjKlMnOpQrStUv",
  createdAt: "2026-12-11T10:00:00.000Z",
  expiresAt: "2027-01-19T09:59:59.000Z",
  organizerHash: "a".repeat(64),
  details: { name: "Party", exchangeDate: "2026-12-20", budget: "$25", exclusionsEnabled: false },
  participants: [
    { id: "p1", name: "Ana", claimHash: null, claimedAt: null, wishlist: [], seenAt: null },
    { id: "p2", name: "Ben", claimHash: "b".repeat(64), claimedAt: "2026-12-11T10:01:00.000Z", wishlist: [{ id: "w1", title: "Socks", url: null }], seenAt: null },
    { id: "p3", name: "Cem", claimHash: null, claimedAt: null, wishlist: [], seenAt: null },
  ],
  exclusions: [],
  status: "joining",
  draw: null,
});
