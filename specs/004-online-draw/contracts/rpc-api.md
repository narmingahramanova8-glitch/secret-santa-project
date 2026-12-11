# Contract: RPC API (`POST /api/rpc`)

One endpoint. Every call is `POST /api/rpc` with `Content-Type: application/json` and a body
`{ "action": string, ...params }`. Nothing goes in the path or query string (research R1, R5).
Bodies over 64 KB are refused (`invalid`).

## Responses

- Success: HTTP 200, `{ "ok": true, ...result }`.
- Failure: HTTP 4xx/5xx, `{ "ok": false, "error": Code, "detail"?: ... }`.

| Code | HTTP | Meaning |
|------|------|---------|
| `invalid` | 400 | Unknown action, bad shape, or a validation rule failed (`detail`: field → message key). |
| `not-found` | 404 | No such event (never existed, deleted or expired). Same answer for all three. |
| `forbidden` | 403 | Missing or wrong token for this action. Never says whether the event exists beyond what `getEvent` shows. |
| `taken` | 409 | Name already claimed by another device. |
| `not-allowed` | 409 | Action not valid in the current state (e.g. draw while names are free). `detail.reason`: `names-free`, `too-few`, `too-many`, `drawn`, `not-drawn`. |
| `confirm-required` | 409 | The change would alter the draw; repeat with `"confirm": true`. |
| `impossible` | 422 | Exclusions leave no valid draw; `detail.blocked`: participant ids. Nothing saved. |
| `busy` | 503 | Compare-and-set lost 3 times; safe to retry. |
| `rate-limited` | 429 | Too many requests from this caller (R11). |
| `server-error` | 500 | Anything else, including store outage or unknown schema version. |

## Credentials

- `eventId`: 22-char base64url. Knowing it allows only `getEvent` and `claim`.
- `token` (participant): 22-char base64url; the server compares SHA-256 hashes in constant time.
- `organizerToken`: same format, for organizer actions.

## Actions

### Public (eventId only)

| Action | Params | Result |
|--------|--------|--------|
| `getEvent` | `eventId` | `{ rev, status, details, participants: [{ id, name, joined }] }` |
| `claim` | `eventId, participantId, token` | `{ participantId }`. Idempotent for the same token. `taken` if claimed by another; `not-allowed` if drawn. |

### Participant (`eventId`, `token`)

| Action | Params | Result |
|--------|--------|--------|
| `getMe` | — | `{ rev, status, round, details, me: { id, name, wishlist, seen } }` (`round` null before the draw). No recipient data. |
| `saveWishlist` | `items: [{ id?, title, url? }]` | `{ wishlist }` (server assigns missing ids). Allowed before and after the draw. |
| `revealMatch` | — | `{ round, recipient: { name, wishlist } }`. Sets `seenAt` if empty. `not-allowed` (`not-drawn`) before the draw. |

### Organizer (`eventId`, `organizerToken`)

| Action | Params | Result |
|--------|--------|--------|
| `createEvent` | `eventId, organizerToken, details, names: string[], exclusionsEnabled, exclusions: [{ a, b }]` (by index into `names`) | `{ rev }`. Idempotent: same id + same token → success; same id + other token → `invalid`. |
| `getOrganizer` | — | `{ rev, status, round, details, exclusions, participants: [{ id, name, joined, hasWishlist, seen }], canDraw, freeCount }` |
| `updateDetails` | `details` | `{ rev }`. Never changes the draw. Recomputes expiry. |
| `addParticipant` | `name, confirm?` | `{ rev, participantId }`. After the draw needs `confirm`; cancels the draw. |
| `renameParticipant` | `participantId, name` | `{ rev }`. Keeps the claim and the draw. |
| `removeParticipant` | `participantId, confirm?` | `{ rev }`. After the draw needs `confirm`; redraws at once (or `impossible`, nothing applied). |
| `setExclusions` | `exclusionsEnabled, exclusions: [{ a, b }]` (participant ids), `confirm?` | `{ rev }`. After the draw needs `confirm`; redraws (or `impossible`). |
| `resetClaim` | `participantId, newToken?` | `{ rev }`. Before the draw: frees the name (`newToken` ignored). After the draw: `newToken` required; the name stays claimed by it, and the client builds the new personal link. |
| `draw` | — | `{ rev, round }`. `not-allowed` unless `canDraw`; `impossible` with `blocked`. Idempotent: if already drawn, returns the current round. |
| `deleteEvent` | `confirm: true` | `{}`. Idempotent: deleting a missing event also succeeds. |

## Privacy invariants (tested)

1. No response contains `assignments`, `claimHash`, `organizerHash`, any token, or another
   participant's wishlist, except `revealMatch` returning exactly the caller's recipient.
2. `getOrganizer` contains no recipient and no wishlist items.
3. For every action, a request with no token, a wrong token, another participant's token, or a
   participant token used as organizer token is refused with `forbidden` (or `not-found` when
   the event does not exist) and changes nothing.
4. Request bodies, tokens, names and wishlists are never logged.
