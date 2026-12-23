# Data Model: Accounts for Everyone (005)

## Account — `ss:account:<accountKey>`

`accountKey` = first 128 bits of the keyed hash of the address, base64url (22 characters; research R2).

```ts
interface AccountDoc {
  schemaVersion: 1;
  rev: number;
  id: string;                 // random, 22 characters; what event documents refer to
  createdAt: string;          // ISO
  lastUsedAt: string;         // moves at most once a day; decides the expiry
  sessions: { hash: string; lastUsedAt: string }[];   // newest first, at most 20
  events: { eventId: string; addedAt: string; expiresAt: string }[]; // hints, at most 100
  closingAt?: string;         // set while the account is being deleted, for at most 2 minutes
}
```

- A session is valid while its `lastUsedAt` is at most 90 days old. `lastUsedAt` moves at most once a day.
- Expiry: the later of (last use + 365 days) and (the last `expiresAt` of its events + 1 day).
- A hint is dropped when the event is gone or gives the account no role, but not within 10 minutes of
  being added, because the hint is written before the event. Its `expiresAt` can be out of date, so it
  never decides that an event is over; reading the list brings it up to date.
- Deleting: nothing happens when the account organizes an event the person was not told about. Otherwise
  `closingAt` is set and every other session removed, then each listed event is deleted or the name in it
  released, then the document goes. Each step can be repeated safely.
- While `closingAt` is set the account takes no new role. After giving a role, the server checks that the
  account is still there and otherwise takes the role back, so no event or name is left with nobody.

## Sign-in code — `ss:code:<accountKey>`

```ts
interface CodeDoc {
  schemaVersion: 1;
  codeHash: string;           // keyed hash (research R7)
  requestedAt: string;
  sent: boolean;              // false until the mail server accepted it
  tries: number;              // wrong tries, 0–5
  used: boolean;
}
```

Expires 10 minutes after the request. A new request replaces it after 60 seconds. When sending fails it
is deleted, so the person can try again at once.

| State | Next request within 60 s | Right code | Wrong code |
|-------|--------------------------|------------|------------|
| Sending | `busy` | `code-expired` | `code-expired` |
| Sent, tries < 5 | "already sent", nothing sent | used, session created | tries + 1, `code-wrong` |
| 5 tries or used | `rate-limited` with `detail.resendIn` | `code-expired` | `code-expired` |

## Event — `ss:event:<eventId>`, schema version 2

Changes from version 1 (004 data model):

```ts
interface ServerParticipant {
  id: string; name: string; wishlist: WishItem[]; seenAt: string | null; claimedAt: string | null;
  accountId: string | null;   // NEW: the account that holds the name
  claimHash: string | null;   // 004 token, only until the role moves to an account
  inviteHash: string | null;  // NEW: a one-time invite waiting to be opened
}
interface EventDoc {
  schemaVersion: 2;
  ownerId: string | null;        // NEW: the organizer's account
  organizerHash: string | null;  // 004 token, only until the role moves to an account
  // the rest as in version 1
}
```

**Migration 1 → 2**: `ownerId: null`; every participant gets `accountId: null, inviteHash: null`.

**Rules**: an account holds at most one name per event. `accountId` and `inviteHash` are never both set.
`inviteHash` is set only while the event is drawn.

### State of a name

*Held*: `accountId` or `claimHash` is set. *Free*: not held, event joining. *Waiting*: not held, event
drawn.

| Event | Free | Held | Waiting |
|-------|------|------|---------|
| claim | held | `taken` (same account: ok) | `not-allowed` |
| reset before the draw | unchanged | free, wishlist cleared | — |
| reset after the draw, with an invite token | — | waiting, wishlist and "seen" cleared | new invite replaces the old one |
| accept invite | — | — | held |
| the holder deletes their account | — | free or waiting (no invite yet), wishlist cleared | — |
| draw | refused while any name is free | held | — |
| add a person after the draw (cancels it) | — | held | free, invite removed |
| remove a person or change rules after the draw | — | redrawn | redrawn, still waiting |

## Device — see [contracts/device-storage.md](./contracts/device-storage.md)
