# Contract: RPC API (`POST /api/rpc`), feature 005

Replaces the credentials and access rules of the 004 contract. Envelope, body limit and status codes stay
as they were. `Content-Type` must be `application/json`.

## Session

Cookie `ss_session` = `<secret>.<base64url(address)>`. The secret is 22 random characters; the server keeps
its SHA-256 hash. A request with a missing, malformed, unknown or expired session counts as signed out.

Every request may carry `account`, the address its page is open for. When that is not the caller's address
the answer is `signed-out` and nothing happens: tabs share the cookie, so without it a tab could show or
change someone else's event after another person signed in next to it. The app sends it with everything
except `getAccount`, `requestCode` and `verifyCode`.

## New error codes

| Code | HTTP | Meaning |
|------|------|---------|
| `signed-out` | 401 | The action needs an account and there is no valid session. |
| `code-wrong` | 400 | Wrong code; `detail.triesLeft`. |
| `code-expired` | 400 | No usable code: expired, used, replaced or out of tries. |
| `mail-unavailable` | 503 | The code could not be sent, or today's limit is reached. |

## Actions without an event

| Action | Access | Params | Result |
|--------|--------|--------|--------|
| `requestCode` | anyone | `email` | `{ resendIn }` seconds until a new code may be requested. The same for new and known addresses. Within 60 s of the last one: same answer, nothing sent. |
| `verifyCode` | anyone | `email, code` | `{ email }` and the cookie. Creates the account on first use. |
| `getAccount` | account | — | `{ email, events: [{ eventId, name, exchangeDate, organizer, participant }] }`, newest first. |
| `signOut` | anyone | — | `{}`; removes this session and the cookie. |
| `deleteAccount` | account | `confirm: true, events` | `{}`; see data-model.md. `events` are the ids of the organized events the confirmation named; `confirm-required` when there are others. |

## Actions on an event (`eventId`)

| Action | Access | Params | Result |
|--------|--------|--------|--------|
| `getEvent` | anyone | — | Signed out: `{ signedIn: false, name, exchangeDate }`. Signed in: `{ signedIn: true, organizer, participant, rev, status, details, participants: [{ id, name, joined }] }`. |
| `createEvent` | account | `details, names, exclusions` | `{ rev }`; repeating it with the same id by the same account succeeds. |
| `claim` | account | `participantId` | `{ participantId }`; same account again succeeds. `taken`; `not-allowed` with `reason`: `drawn`, `has-name`. |
| `adopt` | account | `organizerToken?` or `token?` (004) | `{}`; moves that role. `forbidden` when the token is unknown or already moved to another account; `not-allowed` `has-name`. |
| `getInvite` | account | `inviteToken` | `{ name, eventName }`; `not-allowed` `has-name` for a caller who already has a name here, whatever the link; otherwise `forbidden` when the link no longer works. |
| `acceptInvite` | account | `inviteToken` | `{ participantId }`; same errors, but repeating it with the invite this account just used succeeds. |
| `getMe`, `saveWishlist`, `revealMatch` | participant | as in 004, without `token` | as in 004 |
| `getOrganizer` | organizer | — | as in 004; each participant also has `waiting` |
| `resetClaim` | organizer | `participantId, inviteToken?` | `{ rev }`; after the draw `inviteToken` is required and also works on a waiting name |
| the other organizer actions | organizer | as in 004, without `organizerToken` | as in 004 |

`createEvent`, `claim`, `adopt` and `acceptInvite` also answer `not-allowed` with `reason: "too-many-events"` when
the account already lists 100 events.

`joined` is true for held names, and after the draw for every name, so a waiting name never looks free.

## Invariants (tested)

1. No response contains an address other than the caller's own, a hash, a token, an account id or the
   pairing list.
2. Only `revealMatch` returns a match, and only the caller's own.
3. Signed out, `getEvent` returns the name and date only; every other event action answers `signed-out`.
4. For each action, the wrong role is refused with `forbidden` and changes nothing. A missing event answers
   `not-found`.
5. `requestCode` and wrong codes answer the same for new and known addresses.
6. Bodies, cookies, addresses and codes are never logged.

## Limits

See research R5 and R6.
