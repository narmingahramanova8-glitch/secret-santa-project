---
description: "Task list for the Online Draw (feature 004)"
---

# Tasks: Online Draw (each person on their own phone)

**Input**: Design documents from `/specs/004-online-draw/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by constitution Principle IV for every pure or injectable module: wishlist
validation, links, device storage (migration 2 → 3), EventDoc checks and expiry, secrets, the
stores, server operations, views (the privacy boundary) and the handler (authorization matrix
and privacy invariants in contracts/rpc-api.md). Write each test file first and see it fail. UI
flows are verified by the quickstart walkthrough.

**Organization**: Tasks are grouped by user story (US1–US5 from spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on unfinished tasks)
- **[Story]**: US1–US5 from spec.md

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Make room for server code and the dev API.

- [X] T001 Add `"engines": { "node": ">=22" }` to package.json and include `api` and `server` in tsconfig.node.json (`"include": ["vite.config.ts", "tests", "api", "server"]`) so `tsc -b` type-checks them
- [X] T002 [P] Create the empty folders and module stubs from plan.md: api/rpc.ts, server/{handler,ops,views,eventDoc,secrets,rateLimit}.ts, server/store/{store,memoryStore,upstashStore}.ts, src/net/api.ts, src/share/{links,announce}.ts (each exporting nothing yet but compiling)
- [X] T003 [P] Add `.env.local` and `.vercel` to .gitignore and document the optional Redis variables (`KV_REST_API_URL`/`KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`, `RATE_LIMIT_SALT`) in a comment at the top of server/store/upstashStore.ts

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared types, secrets, storage, the store, the RPC plumbing and the device memory that every story needs.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Shared domain

- [X] T004 [P] Write tests/unit/wishlist.test.ts, then add `validateWishItem` and `validateWishlist` to src/domain/validation.ts: title "1–80, trimmed", url "`http:` or `https:` only, ≤ 500 characters" or empty, "≤ 20 items"; add `LIMITS.wishTitle = 80`, `LIMITS.wishUrl = 500`, `LIMITS.wishItems = 20` to src/domain/types.ts
- [X] T005 [P] Add the shared API types to src/domain/api.ts: `WishItem`, `EventDetailsDto` (name, exchangeDate, budget, exclusionsEnabled), `PublicView`, `MeView`, `MatchView`, `OrganizerView`, `ErrorCode` union (server codes from the contract) plus `ClientErrorCode = ErrorCode | "offline"` for network failures, and request/response shapes for every action in contracts/rpc-api.md
- [X] T006 [P] Write tests/unit/links.test.ts, then implement src/share/links.ts: `newSecret()` (16 bytes from `crypto.getRandomValues`, base64url, 22 chars), `isSecret()` (`^[A-Za-z0-9_-]{22}$`), `groupLink`, `personalLink`, `organizerLink` built on `appBase()`, and `parseRoute(hash)` → `home | group | personal | organizer | old | broken` per contracts/links.md

### Device memory

- [X] T007 Write the version-3 cases in tests/unit/storage.test.ts (2 → 3 migration puts the whole v2 document in `legacy`; 1 → 3 chains; empty key → `{ schemaVersion: 3, events: [], legacy: null }`; invalid `DeviceEvent` → `corrupt`; version 4 → `future`), then implement them in src/storage/schema.ts (`SCHEMA_VERSION = 3`, `StoredStateV3`, `DeviceEvent`, `isStoredStateV3`) and src/storage/storage.ts (`migrations[2]`, load/save of v3) per contracts/device-storage.md
- [X] T008 Add device-memory helpers with tests in src/storage/deviceEvents.ts and tests/unit/deviceEvents.test.ts: `rememberOrganizer`, `rememberClaim`, `dropClaim`, `forget`, `refreshCache(name, exchangeDate)`, newest first, "at most 100"

### Server core

- [X] T009 [P] Write tests/unit/secrets.test.ts, then implement server/secrets.ts: `hashToken` (SHA-256 hex via `crypto.subtle`) and `sameHash` (constant-time compare)
- [X] T010 [P] Write tests/unit/eventDoc.test.ts, then implement server/eventDoc.ts: `EventDoc`/`Participant`/`Draw` types exactly as data-model.md (`schemaVersion: 1`, `rev` "+1 on every write", `status: "joining" | "drawn"`, `draw` present iff drawn, `round` from 1), `isEventDoc` shape check, and `expiryFor(details, createdAt)` = exchange date + 30 days at 23:59:59 UTC+14, else createdAt + 60 days
- [X] T011 Write tests/unit/stores.test.ts (one shared suite run against both stores; Upstash with a fake `fetch` asserting the exact command arrays), then implement server/store/store.ts (`get`, `createIfAbsent(key, doc, expiresAt)`, `compareAndSet(key, expectedRev, doc, expiresAt?)`, `delete`, `incrWindow(key, ttlSeconds)`), server/store/memoryStore.ts and server/store/upstashStore.ts (REST via fetch: `SET … NX EXAT`, an `EVAL` compare-and-set script that keeps the TTL unless a new expiry is given, `DEL`, `INCR`+`EXPIRE`)
- [X] T012 Write the handler plumbing tests in tests/unit/handler.test.ts (non-POST → 405, body over 64 KB → `invalid`, unknown action → `invalid`, store failure → `server-error`, error responses never echo the body), then implement server/handler.ts: `createHandler({ store, now, rng, salt })` returning `(Request) => Promise<Response>`, JSON parse, action dispatch table, compare-and-set retry "up to 3 times" then `busy`, error → HTTP status map from contracts/rpc-api.md, no logging of bodies (research R15)
- [X] T013 [P] Write tests/unit/rateLimit.test.ts, then implement server/rateLimit.ts: the caller's IP is the first `x-forwarded-for` value, else `x-real-ip`, else `"local"`; windows keyed by SHA-256(ip + salt): `createEvent` 10 per hour, `claim` 30 per 10 minutes, all actions 300 per 10 minutes → `rate-limited`; wire it into server/handler.ts
- [X] T014 Implement api/rpc.ts: `export default { fetch }` that builds the Upstash store from the environment (either variable pair) and calls `createHandler`; return `server-error` when no store is configured
- [X] T015 Add a Vite plugin in vite.config.ts that mounts the same handler at `/api/rpc` for `configureServer` and `configurePreviewServer`, using `memoryStore` unless the Redis variables are set (research R10)
- [X] T016 Implement src/net/api.ts: a typed `call(action, params)` that POSTs JSON to `./api/rpc`, maps HTTP/network failures to `ErrorCode` (`offline` for network errors), and retries `busy` once; tests in tests/unit/api.test.ts with a fake fetch

### App shell

- [X] T017 Replace the organizer-only boot in src/main.tsx and src/App.tsx with hash routing on `parseRoute`: home → HomeScreen, group → EventScreen, personal/organizer → token intake then `history.replaceState` to `#/e/<id>`, old → GoneScreen("old link"), broken → GoneScreen("broken"); keep IntroScreen over every page load and the `inert` page beneath it
- [X] T018 Remove pass-and-play and payload links (FR-060). First extract the exclusion-rules UI from src/ui/SetupScreen.tsx and src/ui/ManageEventPanel.tsx into src/ui/components/ExclusionsEditor.tsx (props: participants, rules, enabled, onChange; no app state), then delete src/ui/RevealScreen.tsx, src/ui/SharedRevealPage.tsx, src/ui/SetupScreen.tsx, src/ui/ManageEventPanel.tsx, src/share/shareLink.ts, src/share/message.ts, src/state/reducer.ts, src/state/useEventStore.ts and their tests (shareLink, message, reducer); keep RevealCard, ConfirmDialog, Feedback, ParticipantEditor, EventDetailsForm, RecoveryScreen for reuse; remove dead strings from src/copy.ts
- [X] T019 [P] Add src/ui/GoneScreen.tsx (event deleted or expired, broken link, old `#/r/` link, personal link no longer works) with a "Start a new event" action, storybook styling, strings in src/copy.ts
- [X] T020 [P] Add src/state/pollSchedule.ts (pure: next delay and whether to fetch now, from visibility, focus and the 15 s interval) with tests in tests/unit/pollSchedule.test.ts, and src/state/usePolling.ts built on it: re-run a fetch every 15 seconds while `document.visibilityState === "visible"`, immediately on `visibilitychange`/`focus`, stop on unmount; expose `{ data, error, refresh }` and skip state updates when `rev` is unchanged

**Checkpoint**: `npm test` and `npm run build` pass; `/api/rpc` answers `invalid` for an empty body in `npm run dev`.

---

## Phase 3: User Story 1 - Organizer creates an online event and shares one link (Priority: P1) 🎯 MVP

**Goal**: Create an event online, get the group link and the organizer link, reopen it from "My events" or the organizer link.

**Independent Test**: quickstart step 1, plus opening the group link on a second device (names shown, nothing else) and the organizer link on a third (organizer view).

### Tests for User Story 1

- [X] T021 [P] [US1] Write tests/unit/ops.create.test.ts: `createEvent` validates details (001 FR-001: name 1–60, date `YYYY-MM-DD` or null, budget ≤ 20), names (3–50, unique by `nameKey`, 1–40), exclusions by index (two-way, no self or duplicate, ≤ 200); sets `rev: 1`, `status: "joining"`, `organizerHash`, `expiresAt`; same id + same token → success, same id + other token → `invalid`
- [X] T022 [P] [US1] Write tests/unit/views.test.ts (public and organizer cases): `publicView` has only `{ id, name, joined }` per participant; `organizerView` has `joined`, `hasWishlist`, `seen`, `canDraw`, `freeCount` and no recipient, wishlist item, hash or token (contracts/rpc-api.md invariants 1–2)

### Implementation for User Story 1

- [X] T023 [US1] Implement `createEvent` in server/ops.ts and `publicView`/`organizerView` in server/views.ts; register `createEvent`, `getEvent`, `getOrganizer` in server/handler.ts with organizer-token checks
- [X] T024 [US1] Add handler tests for `createEvent`, `getEvent`, `getOrganizer` to tests/unit/handler.test.ts, including `not-found` for unknown ids and `forbidden` for a missing or wrong organizer token
- [X] T025 [US1] Build src/ui/CreateEventScreen.tsx from EventDetailsForm, ParticipantEditor (names only: drop email and wishlist fields) and src/ui/components/ExclusionsEditor.tsx; on Create generate `eventId` and organizer token with `newSecret()`, call `createEvent` (retry-safe), `rememberOrganizer`, then go to `#/e/<id>`
- [X] T026 [US1] Build src/ui/HomeScreen.tsx ("My events": name, date, role organizer/participant/both, "New event"; opens CreateEventScreen when no events are remembered) per FR-006
- [X] T027 [US1] Build src/ui/EventScreen.tsx (loads by role, tabs "Organize"/"My match" when both, always opening on "Organize" per FR-008) and the first version of src/ui/OrganizeView.tsx: event details, name list with joined flags, group link with Copy and Share (navigator.share when available), organizer link with "keep it private" note, `isLocalOnly` warning
- [X] T028 [US1] Organizer-link intake in src/App.tsx: `getOrganizer` succeeds → `rememberOrganizer` → replace hash; refused → GoneScreen("personal link no longer works" wording for organizer)

**Checkpoint**: quickstart step 1 passes on one device and the organizer link works on another.

---

## Phase 4: User Story 2 - Participant joins by claiming their own name (Priority: P1)

**Goal**: Claim a name from the group link on one's own phone; the device and a personal link remember it; the organizer can reset a claim.

**Independent Test**: quickstart steps 2 and 3.

### Tests for User Story 2

- [X] T029 [P] [US2] Write tests/unit/ops.claim.test.ts: claim free name → joined; same token again → success; other token → `taken`; claim while drawn → `not-allowed`; `resetClaim` before the draw frees the name; after the draw requires `newToken` and keeps the name claimed by its hash (FR-015, data-model claim table)
- [X] T030 [P] [US2] Add a race test to tests/unit/handler.test.ts: two `claim` calls for one name with different tokens run concurrently against memoryStore → exactly one success, one `taken` (FR-012)

### Implementation for User Story 2

- [X] T031 [US2] Implement `claim`, `resetClaim` and `meView` (`{ id, name, wishlist, seen }`, no recipient) in server/ops.ts and server/views.ts; register `claim`, `getMe`, `resetClaim` in server/handler.ts
- [X] T032 [US2] Build src/ui/JoinView.tsx: event details, names with joined/free state, tap a free name → ConfirmDialog "Are you [Name]?" → `claim` with `newSecret()` (kept across Retry) → `rememberClaim` → own page; "This name was just taken" on `taken` with the list refreshed
- [X] T033 [US2] Build the first version of src/ui/MyMatchView.tsx: greeting with own name, personal link with Copy and a short "save this to open on another device" note (FR-014), "waiting for everyone to join" state before the draw
- [X] T034 [US2] Personal-link intake in src/App.tsx: `getMe` succeeds → `rememberClaim` → replace hash; refused → GoneScreen("personal link no longer works, ask the organizer"); a device whose stored token is refused drops the claim and shows the join view
- [X] T035 [US2] Add "Reset" per joined name in src/ui/OrganizeView.tsx with confirmation; after the draw generate the new token with `newSecret()`, call `resetClaim`, and show the new personal link to send privately

**Checkpoint**: quickstart steps 2 and 3 pass with three devices.

---

## Phase 5: User Story 3 - The draw: everyone sees their match on their own phone (Priority: P1)

**Goal**: Draw once every name is claimed; each device reveals only its own match and the recipient's wishlist; the organizer sees "seen" flags only.

**Independent Test**: quickstart steps 5 and 6.

### Tests for User Story 3

- [X] T036 [P] [US3] Write tests/unit/ops.draw.test.ts: `draw` refused with `not-allowed` (`names-free`, `too-few`) until `canDraw`; `impossible` with `blocked` saves nothing; success sets `status: "drawn"`, `round: 1`, assignments valid by `isValidAssignment`; a second `draw` returns the same round (idempotent); a loop of 1,000 draws over seeded random groups with exclusions always yields valid assignments or a correct `impossible` (SC-003); `revealMatch` returns exactly the caller's recipient name and wishlist and sets `seenAt` once
- [X] T037 [P] [US3] Write the authorization matrix in tests/unit/handler.auth.test.ts: every action × {no token, wrong token, other participant's token, participant token as organizer token, right token} → only the right one succeeds and nothing changes otherwise; scan every response body for `assignments`, `claimHash`, `organizerHash`, tokens and other people's wishlists (contracts/rpc-api.md invariants 1–3)

### Implementation for User Story 3

- [X] T038 [US3] Implement `draw` (using `draw()` from src/domain/draw.ts with the injected rng, active rules only) and `revealMatch` in server/ops.ts; `matchView` in server/views.ts; register both in server/handler.ts
- [X] T039 [US3] Add the Draw control to src/ui/OrganizeView.tsx: disabled with "N names still free" until `canDraw` (FR-030), impossible-draw message naming the most constrained people, "Names drawn" state with per-name "seen" flags (FR-034)
- [X] T040 [US3] Add src/share/announce.ts with tests in tests/unit/announce.test.ts (event name, group link, fixed text, no pairing) and the announce card with Copy and Share in src/ui/OrganizeView.tsx (FR-035)
- [X] T041 [US3] Add the reveal to src/ui/MyMatchView.tsx: "Reveal my match" → `revealMatch` → RevealCard with recipient name and wishlist (links open in a new tab with `rel="noopener noreferrer"`), Hide clears everything (FR-033); never write the match to `document.title`; when polling sees a new `round`, close an open reveal and say the draw has changed
- [X] T042 [US3] Wire usePolling into EventScreen/JoinView/MyMatchView/OrganizeView so a draw, a claim or a reset shows on other open devices within 30 seconds, with a polite live-region announcement for "The names have been drawn"

**Checkpoint**: MVP complete: quickstart steps 1–3, 5 and 6 pass on real phones.

---

## Phase 6: User Story 4 - Participant writes their own wishlist (Priority: P2)

**Goal**: Each participant edits their own wishlist before or after the draw; only they and their giver see it.

**Independent Test**: quickstart step 4 and the wishlist part of step 5.

### Tests for User Story 4

- [X] T043 [P] [US4] Write tests/unit/ops.wishlist.test.ts: `saveWishlist` validates with `validateWishlist` (title "1–80", url "`http:`/`https:` ≤ 500", "≤ 20 items"), assigns missing ids, works before and after the draw, and the giver's next `revealMatch` returns the new items; organizer view shows only `hasWishlist`

### Implementation for User Story 4

- [X] T044 [US4] Implement `saveWishlist` in server/ops.ts and register it in server/handler.ts
- [X] T045 [US4] Add the wishlist editor to src/ui/MyMatchView.tsx: list of items with title and optional link, add/edit/remove, inline validation, Save with Retry on failure, "No wishlist yet" empty state; show the hasWishlist flag in src/ui/OrganizeView.tsx

**Checkpoint**: quickstart step 4 passes.

---

## Phase 7: User Story 5 - Organizer follows and manages the event (Priority: P3)

**Goal**: Edit names, details and rules; handle changes after the draw with confirmation; delete the event; forget events on a device; import the old device-only event.

**Independent Test**: quickstart steps 8, 9 and 10.

### Tests for User Story 5

- [X] T046 [P] [US5] Write tests/unit/ops.manage.test.ts: `updateDetails` keeps the draw and recomputes `expiresAt`; `renameParticipant` keeps claim and draw; after the draw `addParticipant`, `removeParticipant` and `setExclusions` return `confirm-required` without `confirm`; with it, add cancels the draw (`status: "joining"`, `draw: null`, `seenAt` cleared), remove and rule changes redraw (`round + 1`, `seenAt` cleared) or return `impossible` and apply nothing; removing a participant deletes their wishlist and exclusions; after the draw a removal leaving fewer than 3 is `not-allowed` (`too-few`); `deleteEvent` is idempotent

### Implementation for User Story 5

- [X] T047 [US5] Implement `updateDetails`, `addParticipant`, `renameParticipant`, `removeParticipant`, `setExclusions`, `deleteEvent` in server/ops.ts (store `delete` for the last) and register them in server/handler.ts
- [X] T048 [US5] Add editing to src/ui/OrganizeView.tsx: details form, add/rename/remove names, exclusion rules through src/ui/components/ExclusionsEditor.tsx; after the draw show ConfirmDialog "Everyone's match will change" and resend with `confirm: true`; "Delete event" with confirmation
- [X] T049 [US5] Add "Forget this event" with confirmation to src/ui/HomeScreen.tsx (FR-007) and show events the server reports as gone (`not-found`) with only that action
- [X] T050 [US5] Add the legacy-import card to src/ui/HomeScreen.tsx (FR-061): "Start an online event from your old one" prefills CreateEventScreen with details, names and exclusion rules (no emails, wishlist notes or draw); "Discard old event" with confirmation; both clear `legacy`

**Checkpoint**: quickstart steps 8–10 pass.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T051 [P] Offline and errors (FR-070): every call site shows plain-language errors from src/copy.ts with Retry; secrets and wishlist edits are reused on Retry so nothing applies twice (quickstart step 11)
- [ ] T052 [P] Accessibility pass on the new screens: labelled controls, focus into dialogs and the reveal, live regions for errors and draw announcements, keyboard-only and screen-reader walkthrough, reduced motion (quickstart step 12)
- [ ] T053 [P] Storybook styling pass on HomeScreen, CreateEventScreen, JoinView, MyMatchView, OrganizeView and GoneScreen to match feature 003 at 360 px and desktop
- [X] T054 Update CLAUDE.md's Architecture and Invariants sections for the new routing, server layer, stores, device storage v3 and the "one match per device" rule; remove the feature-004 "in progress" note
- [ ] T055 Run `npm test` and `npm run build` (no warnings) and the full quickstart walkthrough on phones over the LAN; keep one screenshot per step; confirm in the network panel that the built app contacts no origin but its own (FR-053)
- [ ] T056 Deploy per quickstart D1–D3 (needs the owner's Vercel account and Upstash connection; owner's go-ahead required)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)** → **Foundational (Phase 2)** → user stories.
- **US1 (Phase 3)** first: every other story needs an event to exist.
- **US2 (Phase 4)** needs US1 (an event and the group link).
- **US3 (Phase 5)** needs US2 (every name claimed before a draw).
- **US4 (Phase 6)** needs US2 (a claimed participant); it can run alongside US3, but its reveal part is checked after US3.
- **US5 (Phase 7)** needs US1; its after-draw parts need US3.
- **Polish (Phase 8)** after the stories in scope.

### Within Each Story

- Test files first and failing, then ops/views, then handler registration, then UI.
- server/ops.ts and server/handler.ts are shared files: tasks touching them run one after another.

### Parallel Opportunities

- Phase 1: T002, T003.
- Phase 2: T004, T005, T006, T009, T010 together; T013, T019, T020 once T012 exists.
- Each story's test tasks marked [P] together.
- US4 (T043–T045) alongside US3's UI tasks (T039–T042), as they touch different parts of MyMatchView only after T041 lands.

---

## Parallel Example: Foundational

```text
Task: "T004 wishlist validation + tests in src/domain/validation.ts"
Task: "T006 links + tests in src/share/links.ts"
Task: "T009 secrets + tests in server/secrets.ts"
Task: "T010 EventDoc + expiry + tests in server/eventDoc.ts"
```

## Parallel Example: User Story 3

```text
Task: "T036 draw/reveal operation tests in tests/unit/ops.draw.test.ts"
Task: "T037 authorization matrix in tests/unit/handler.auth.test.ts"
```

---

## Implementation Strategy

### MVP First (US1 + US2 + US3)

1. Phases 1–2.
2. US1 → check quickstart step 1.
3. US2 → check steps 2–3.
4. US3 → check steps 5–6. **Stop and validate on real phones.**

### Incremental Delivery

1. MVP above: an event can be created, joined and drawn, each person on their own phone.
2. US4: wishlists.
3. US5: management, delete, forget, legacy import.
4. Polish, then deployment with the owner's go-ahead.

---

## Notes

- Every task names its files; [P] tasks touch different files.
- Commit after each phase or logical group.
- Deployment (T056) needs the owner's Vercel and Upstash accounts and their go-ahead.
