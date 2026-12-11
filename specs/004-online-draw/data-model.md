# Data Model: Online Draw (004)

## Server: EventDoc (one per event)

Stored as JSON at key `ss:event:<eventId>`, with Redis expiry set to `expiresAt` (research R8).

| Field | Type | Rules |
|-------|------|-------|
| `schemaVersion` | `1` | Unknown versions are refused with `server-error` (fail safe). |
| `rev` | integer ≥ 1 | +1 on every write; compare-and-set key (R3). |
| `id` | string | 22-char base64url, 128-bit random, client-generated (R4). |
| `createdAt` | ISO timestamp | Set by the server. |
| `expiresAt` | ISO timestamp | Exchange date + 30 days (23:59:59 UTC+14), else createdAt + 60 days. Recomputed when the date changes. |
| `organizerHash` | hex SHA-256 | Hash of the organizer token. |
| `details` | `{ name, exchangeDate, budget, exclusionsEnabled }` | 001 FR-001 rules: name 1–60, date `YYYY-MM-DD` or null, budget ≤ 20. |
| `participants` | `Participant[]` | 3–50 at creation and to draw; after the draw a removal that would leave fewer than 3 is refused (`not-allowed`, `too-few`); unique by `nameKey` (001 FR-004). Order kept as entered. |
| `exclusions` | `{ id, a, b }[]` | Two-way, no self pairs or duplicates, ≤ 200 (001 FR-008–FR-010). |
| `status` | `"joining" \| "drawn"` | See transitions. |
| `draw` | `{ assignments: Record<Id, Id>, drawnAt, round } \| null` | Present iff `status = "drawn"`. `round` starts at 1 and increments on every redraw. |

### Participant

| Field | Type | Rules |
|-------|------|-------|
| `id` | UUID | `newId()`. |
| `name` | string | 1–40, normalised (001 FR-004). |
| `claimHash` | hex SHA-256 \| null | Hash of the participant token; null = free. |
| `claimedAt` | ISO \| null | |
| `wishlist` | `WishItem[]` | ≤ 20 items. Deleted with the participant. |
| `seenAt` | ISO \| null | First reveal in the current round; cleared on every redraw or cancel. |

### WishItem

| Field | Type | Rules |
|-------|------|-------|
| `id` | UUID | |
| `title` | string | 1–80, trimmed. |
| `url` | string \| null | `http:` or `https:` only, ≤ 500 characters. Never fetched. |

### Derived values (never stored)

- **joined** = `claimHash !== null`.
- **hasWishlist** = `wishlist.length > 0`.
- **seen** = `seenAt !== null`.
- **canDraw** = `status = "joining"` ∧ 3 ≤ participants ≤ 50 ∧ every participant joined ∧ the
  active rules are feasible.

### State transitions

```text
                      create
                        │
                        ▼
   ┌──────────────── joining ◄───────────────────────────────┐
   │  claim / reset (name becomes free) / add / rename /     │
   │  remove / edit details / set exclusions                 │
   │                    │                                    │
   │      draw (canDraw)│                                    │ add participant
   │                    ▼                                    │ (confirm; draw := null,
   │                  drawn ──────────────────────────────────┘  seenAt cleared)
   │  reveal (sets seenAt), wishlist edits, rename, edit details: no change to the draw
   │  remove participant / set exclusions (confirm): redraw at once, round+1, seenAt cleared
   │  reset claim: claimHash := hash(new token from organizer); name never free (FR-015)
   │
   └── delete (any state, confirm) → key removed; expiry → key removed
```

A redraw after a removal or rule change that turns out impossible is refused with
`impossible`: nothing is saved, and the removal or rule change is not applied either.

### Claim transitions

| From | Action | Status | To |
|------|--------|--------|----|
| free | `claim(token)` | joining | claimed (hash of token) |
| claimed by token T | `claim(T)` | any | unchanged, success (idempotent retry) |
| claimed by other | `claim` | any | refused `taken` |
| claimed | `resetClaim` | joining | free |
| claimed | `resetClaim(newToken)` | drawn | claimed (hash of newToken) |
| free | `claim` | drawn | refused `not-allowed` (cannot happen in normal use: a draw needs every name claimed) |

## Device: memory (localStorage)

See [contracts/device-storage.md](./contracts/device-storage.md). Per remembered event:

| Field | Type | Notes |
|-------|------|-------|
| `eventId` | string | |
| `name`, `exchangeDate` | cached | Refreshed from each fetch, for "My events". |
| `organizerToken` | string \| null | Organizer access (FR-003/FR-004). |
| `participantToken` | string \| null | Claim (FR-013/FR-014). |
| `participantId` | string \| null | Which name this device claimed. |
| `addedAt` | ISO | Sort order in "My events". |

Role shown in "My events": organizer if `organizerToken`, participant if `participantToken`,
both if both (FR-006, FR-008). An event the server reports as gone, or whose token is
refused, is shown as such and can be forgotten (FR-007).
