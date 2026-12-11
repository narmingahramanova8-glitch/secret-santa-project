# Research: Online Draw (004)

**Date**: 2026-12-11. Vercel and Upstash facts were checked against their official docs on this
date (vercel.com/docs/functions, /docs/functions/runtimes/node-js, /docs/redis,
/docs/functions/limitations; upstash.com/docs/redis/features/restapi, /pricing/redis).

## R1. Backend runtime: one Vercel Function

- **Decision**: A single function, `api/rpc.ts`, on Vercel's Node.js runtime, written as a
  Web-standard handler (`export default { fetch(request) }`). Every operation is a `POST` to
  `/api/rpc` with a JSON body `{ action, ... }`. Node.js 22 or newer (`engines.node`), matching
  local development.
- **Rationale**: Vercel makes one function per file in `api/` for a non-framework project and
  recommends one shared entry point for related routes; Hobby allows 12 functions per
  deployment, so one function never hits that. A single path means request paths in Vercel's
  logs never carry ids or tokens (FR-052). Web `Request`/`Response` keep the handler testable
  in Vitest without Vercel.
- **Alternatives considered**: One file per route (more functions, ids in paths); Next.js
  (a framework swap for one endpoint, against Principle VII); Edge runtime (no need, and
  Node 22 webcrypto covers hashing and the secure RNG).

## R2. Store: Upstash Redis through the Vercel Marketplace, over REST

- **Decision**: Upstash Redis, connected from the Vercel Marketplace, called with plain
  `fetch` against its REST API (a JSON command array, `Authorization: Bearer`). No SDK.
  One key per event holds the whole event as one JSON document.
- **Rationale**: Vercel KV no longer exists; Vercel points new projects to Marketplace Redis.
  Redis gives exactly what the spec needs: per-key expiry (`EXPIREAT`, `SET … EXAT/KEEPTTL`)
  for automatic deletion (FR-050), atomic scripts (`EVAL`) for exactly-one claims (FR-012),
  and `SET NX` for creating an event once. The free tier (250 MB, 500K commands a month,
  10 MB per request) is far above this app's needs (R9 estimates the load). Talking REST with
  `fetch` adds no dependency (Principle VII).
- **Environment**: The docs do not say which variable names the Marketplace injects. The
  store reads `KV_REST_API_URL`/`KV_REST_API_TOKEN` and falls back to
  `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` (Upstash's own names). Confirm the names
  in the Vercel project after connecting (quickstart step D2).
- **Alternatives considered**: Neon Postgres (tables and migrations for one document per
  event, and a scheduled job to delete old events); Vercel Blob (no atomic compare-and-set);
  Edge Config (read-mostly); Supabase or Firebase (another account and a third-party SDK in
  the browser, against constitution III).

## R3. Concurrency: compare-and-set on a revision number

- **Decision**: Each event document carries `rev`. A write reads the document, applies a pure
  operation, and saves it with a small Lua script that sets the new value only if the stored
  `rev` is still the one read (`KEEPTTL` keeps the expiry). On a mismatch the handler re-reads
  and retries, up to 3 times, then answers `busy`.
- **Rationale**: Two people confirming the same name at once both read "free"; only the first
  compare-and-set wins, and the retry of the second sees the name taken (FR-012, scenario 2.3).
  Keeping all rules in pure operations over one document makes them unit-testable without
  Redis.
- **Alternatives considered**: Separate keys per claim with `SET NX` (claims would be atomic
  but draws, resets and removals span many keys); `WATCH/MULTI` (not available over REST).

## R4. Secrets and identifiers

- **Decision**: Event ids, organizer tokens and participant tokens are 128-bit random values,
  base64url (22 characters), generated in the browser with `crypto.getRandomValues`. The
  server stores only the SHA-256 hash of each token. Participant and wishlist-item ids stay
  random UUIDs (`newId`).
- **Rationale**: 128 bits are unguessable (constitution III). Generating secrets on the client
  makes every retry idempotent (FR-070): a retried claim carries the same token, so the server
  sees "already claimed by this token" and answers success; a retried create finds the same id
  with the same organizer hash. `getRandomValues` works on plain `http://` LAN addresses,
  unlike `crypto.randomUUID` (CLAUDE.md invariant). Hashes mean a leaked database copy grants
  no access.
- **Alternatives considered**: Server-made tokens (a lost response leaves a claim nobody holds
  unless requests carry ids); signed JWTs (expiry and signing keys for no gain); short
  human codes (guessable).

## R5. Links live in the URL fragment

- **Decision**: Group link `#/e/<eventId>`; personal link `#/p/<eventId>/<participantToken>`;
  organizer link `#/o/<eventId>/<organizerToken>`. On opening a personal or organizer link the
  app stores the token on the device, then replaces the address with `#/e/<eventId>` so the
  secret leaves the address bar and history. API calls carry ids and tokens only in the POST
  body. See [contracts/links.md](./contracts/links.md).
- **Rationale**: The fragment is never sent to a server (constitution III, FR-052); the body is
  not written to access logs.
- **Alternatives considered**: Query strings or path segments (sent to the server and logged).

## R6. Where the draw happens

- **Decision**: On the server, inside the `draw` write, using the existing pure
  `src/domain/draw.ts` with `cryptoRng()` (Node's global webcrypto). The status moves from
  `joining` to `drawn` under compare-and-set, so a double press or a retry draws once.
- **Rationale**: FR-031 needs one result made in one place. Reusing the tested module keeps
  Principle II's guarantees (exact feasibility, secure randomness) without new code.
- **Alternatives considered**: Drawing on the organizer's phone and uploading it (the
  organizer's device would hold every pairing, against FR-032).

## R7. Assignments stored in plain form, never returned in bulk

- **Decision**: The event document stores `giverId → recipientId`. No action returns more than
  the caller's own recipient; the organizer actions return status only.
- **Rationale**: Encrypting each assignment with its participant's token would stop the service
  operator reading pairings, but the reset-after-draw flow (FR-015) issues a new token without
  the old one, so the server could not re-encrypt. The threat the constitution names is other
  users (organizer included), which the API boundary and its tests cover (Principle IV).
- **Alternatives considered**: Per-participant encryption (above); storing nothing and having
  each giver derive their match (not possible with exclusions and exact feasibility).

## R8. Data lifetime

- **Decision**: Every event key gets `EXPIREAT` at creation: 23:59:59 UTC+14 on exchange date
  + 30 days, or createdAt + 60 days when there is no date. Changing the date resets the
  expiry. Deleting the event is `DEL`. Rate-limit keys expire with their window.
- **Rationale**: Meets FR-050 and constitution III without a scheduled job; UTC+14 avoids
  deleting an event early in any time zone.

## R9. Live updates by polling

- **Decision**: Open event pages re-read their view every 15 seconds while the tab is visible,
  and at once when it becomes visible or regains focus. Responses carry `rev` (and `round` for
  draws) so the UI can tell what changed.
- **Rationale**: Meets FR-071 (30 seconds) and SC-004 with plain functions. Load estimate: a
  10-person event with every page open for 10 minutes is about 400 reads; 500K free commands a
  month covers over a thousand such events.
- **Alternatives considered**: WebSockets or server-sent events (long-lived connections do not
  suit short functions, and cost more); push notifications (rejected in clarify).

## R10. Local development without Vercel

- **Decision**: A small Vite plugin mounts the same handler at `/api/rpc` in `npm run dev` and
  `npm run preview`. It uses an in-memory store unless the Redis variables are set, in which
  case it uses Upstash. The in-memory store also backs the unit tests.
- **Rationale**: Constitution technical constraints: the whole app runs locally with one
  command and no account. `npm run dev -- --host` still serves phones on the same network.
- **Alternatives considered**: `vercel dev` (needs the Vercel CLI and a login).

## R11. Abuse limits

- **Decision**: Fixed-window counters in the store, keyed by a SHA-256 of the caller's IP plus
  a secret salt, expiring with the window: `createEvent` 10 per hour, `claim` 30 per 10
  minutes, all actions 300 per 10 minutes. Exceeding answers `rate-limited`.
- **Rationale**: Protects the free tier and slows name-guessing on the group page. Hashing with
  a salt and short expiry keeps IPs out of storage (constitution III).

## R12. Device storage: same key, schema version 3

- **Decision**: Keep the single key `secret-santa:v1`; bump `SCHEMA_VERSION` to 3. Version 3
  holds `events` (what this device remembers: ids, tokens, cached name and date) and `legacy`
  (the old device-only event, or null). Migration 2 → 3 moves the whole old document into
  `legacy`, which drives the one-time import offer (FR-061). See
  [contracts/device-storage.md](./contracts/device-storage.md).
- **Rationale**: CLAUDE.md: a shape change bumps the version and adds a migration; never
  silently reshape data.

## R13. What is removed

- **Decision**: Remove the pass-and-play reveal (`RevealScreen`, `RevealCard` reuse aside), the
  per-person payload links (`share/shareLink.ts` payload, `share/message.ts` mailto), the
  `SharedRevealPage`, and the reducer's draw/viewed/sent state. Opening an old `#/r/…` link
  shows "This link is from an older version of the app". `isLocalOnly` stays: sharing the
  group link from `localhost` warns that other phones cannot open it.
- **Rationale**: FR-060; Principle VII.

## R14. Validation shared by client and server

- **Decision**: Extend `src/domain/validation.ts` with wishlist-item rules (title 1–80
  characters, optional `http:`/`https:` link up to 500 characters, at most 20 items) and use
  it in both the forms and the server operations. The server validates every input; the
  client validates for feedback only.

## R15. Logging

- **Decision**: The function never logs request bodies, tokens, names or wishlists. Errors log
  only the action name and an error code. (Vercel keeps Hobby runtime logs for one hour.)
