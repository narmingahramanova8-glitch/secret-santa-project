# Contract: Device Storage (schema version 3)

Single localStorage key `secret-santa:v1` (unchanged; the key name is historic). Version 3
replaces the stored event with what this device remembers about online events (research R12).

```ts
interface StoredStateV3 {
  schemaVersion: 3;
  events: DeviceEvent[];          // at most 100, newest first
  legacy: StoredStateV2 | null;   // the old device-only event, kept only until imported or discarded
}

interface DeviceEvent {
  eventId: string;                // 22-char base64url
  name: string;                   // cached for "My events"
  exchangeDate: string | null;    // cached
  organizerToken: string | null;
  participantToken: string | null;
  participantId: string | null;   // set together with participantToken
  addedAt: string;                // ISO
}
```

## Migration 2 → 3

`migrations[2]` turns a valid version-2 document into
`{ schemaVersion: 3, events: [], legacy: <the whole v2 document> }`. Version 1 documents go
through the existing 1 → 2 migration first. A missing key loads as
`{ schemaVersion: 3, events: [], legacy: null }`.

## Load results

Unchanged contract (`ok | empty | corrupt | future | unavailable`): `corrupt` and `future`
still show the recovery screen; `unavailable` shows the warning that this device cannot
remember events, and the app still works for the current page.

## Legacy import (FR-061)

When `legacy` is not null, "My events" shows a one-time card: "Start an online event from your
old one" (prefills event creation with its details, names and exclusion rules; emails, wishlist
notes and the old draw are not carried over) or "Discard old event" (asks for confirmation).
Either choice sets `legacy` to null.

## Invariants

- Tokens never leave the device except inside a personal or organizer link the user chooses to
  share, and in API request bodies.
- "Forget" (FR-007) removes the `DeviceEvent` only.
- Other tabs: a save from another tab reloads device memory (existing `subscribeToOtherTabs`).
