# Data Model: Secret Santa Generator

Entities from [spec.md](./spec.md) → Key Entities. Persisted shape: [contracts/storage-schema.md](./contracts/storage-schema.md).

## Event

| Field | Type | Rules |
|-------|------|-------|
| `name` | string | Required, trimmed, 1–60 chars (FR-001) |
| `exchangeDate` | string \| null | Calendar date `YYYY-MM-DD` in the device's local time zone (never parsed as UTC); past dates allowed with a warning (FR-002) |
| `budget` | string | Optional, trimmed, ≤ 20 chars, free text (FR-001) |
| `exclusionsEnabled` | boolean | Default `false`; locked while a draw exists (FR-008, FR-031) |
| `createdAt` | string | ISO timestamp |

Exactly one Event exists in storage at a time.

## Participant

| Field | Type | Rules |
|-------|------|-------|
| `id` | string | UUID, stable for the life of the event |
| `name` | string | Required, normalised (trim, collapse whitespace, NFC), 1–40 chars, unique case-insensitively (FR-003, FR-004) |
| `email` | string | Optional; if present matches `^[^\s@]+@[^\s@]+\.[^\s@]+$` (FR-003) |
| `wishlist` | string | Optional, ≤ 500 chars, editable after the draw (FR-003, FR-032) |

Collection rules: 0–50 participants (FR-006); order is insertion order and has no effect on the
draw (FR-016). Editable fields: all three before a draw (FR-003a); email, wishlist and name after
a draw (FR-032). Participants are never added or removed while a draw exists.

## ExclusionRule

| Field | Type | Rules |
|-------|------|-------|
| `id` | string | UUID |
| `a` | string | Participant id |
| `b` | string | Participant id, `b ≠ a` (FR-010) |

Rules are unordered pairs: `{a, b}` equals `{b, a}`; duplicates are refused (FR-010). Removing
a participant deletes every rule that references them (FR-005). Rules apply to the draw only when
`exclusionsEnabled` is true (FR-008). At most 200 rules (FR-010). Rules are read-only while a
draw exists (FR-031).

## Draw

| Field | Type | Rules |
|-------|------|-------|
| `assignments` | `Record<giverId, recipientId>` | Bijection over all participant ids, no fixed points, no pairs from rules that are active (`exclusionsEnabled` true) (FR-011 – FR-013) |
| `createdAt` | string | ISO timestamp |
| `viewed` | `string[]` | Participant ids who have revealed at least once (FR-023) |
| `sent` | `string[]` | Participant ids the organizer has shared with via "Copy link", "Email" or a confirmed "Copy message" (FR-023a). No duplicates; only current participant ids. Never changed by edits; cleared only with the whole draw (reset, new event). Added in schema version 2 |

## ShareItem (derived, never stored)

| Field | Source |
|-------|--------|
| event name, exchange date, budget | Event |
| giver name | Participant (giver) |
| share date | Today's date when the item is created (FR-026d) |
| recipient name, recipient wishlist | Participant (recipient) |

Built on demand from the current state when "Copy link", "Copy message" or "Email" is pressed.
Encoded format: [contracts/share-link.md](./contracts/share-link.md).

## State transitions

```text
   add/edit/remove participants, rules, switch, edit details
        ┌──────────────────────────────┐
        ▼                              │
   ┌─────────┐  run draw (feasible)  ┌─┴──────┐
   │  SETUP  │ ────────────────────▶ │ DRAWN  │ ── edit details / email / wishlist / name (stays DRAWN)
   └─────────┘ ◀──────────────────── └────────┘ ── reveal → viewed += id (stays DRAWN)
                                                ── share → sent += id (stays DRAWN)
        ▲        reset draw (confirm)      │
        │                                  │
        └──── start new event (confirm) ◀──┘  (from any state: clears everything → empty SETUP)

   run draw (infeasible) → stays SETUP, shows error with Hall-violating names (FR-014)
```

- **SETUP**: `draw` is null. Participants and rules editable. Draw enabled when count ≥ 3.
- **DRAWN**: `draw` is present. Participant membership, rules and the exclusions switch locked
  (FR-031). Event details and participant email, wishlist and name editable (FR-032). A new
  draw starts with `viewed: []` and `sent: []`; leaving DRAWN discards both.
- **Reveal UI state** (which participant's card is open, confirmation pending) is in memory only
  and is never persisted (FR-022).
