---
description: "Task list for accounts for everyone (feature 005)"
---

# Tasks: Accounts for Everyone (sign in with an email code)

**Input**: Design documents from `/specs/005-user-accounts/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by constitution Principle IV for every pure or injectable module. Write each test first
and see it fail. UI flows are verified by the quickstart walkthrough.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on unfinished tasks)
- **[Story]**: US1–US6 from spec.md

---

## Phase 1: Setup

- [X] T001 Add `nodemailer` to dependencies in package.json (it ships its own types)

---

## Phase 2: Foundational (blocks every story)

- [X] T002 [P] Test then add `normalizeEmail` (trim, lower case, FR-011), `validateEmail` (one `@`, no spaces, commas, angle brackets or control characters, at most 254 characters) and `cleanCode` (digits only, exactly 6, accepts "123 456", FR-005) in src/domain/validation.ts and tests/unit/validation.test.ts
- [X] T003 [P] Test then add `keyedHash(secret, text)` (HMAC-SHA256 hex) and `accountKey(secret, email)` (first 128 bits, base64url, 22 characters) in server/secrets.ts and tests/unit/server/secrets.test.ts (FR-046, research R2)
- [X] T004 [P] Test then add `getMany(keys)` to server/store/store.ts, memoryStore.ts and upstashStore.ts (`MGET`), in the shared suite tests/unit/server/stores.test.ts
- [X] T005 [P] Test then create server/session.ts: read, write and clear the `ss_session` cookie, "`HttpOnly; SameSite=Lax; Path=/; Max-Age=90 days`, and `Secure` in production"; malformed cookies count as signed out; tests/unit/server/session.test.ts (FR-006)
- [X] T006 [P] Test then create server/accountDoc.ts per data-model.md: shape check, "newest first, at most 20" sessions, 90-day validity, "hints, at most 100", expiry "the later of (last use + 365 days) and (the last `expiresAt` of its events + 1 day)"; tests/unit/server/accountDoc.test.ts (FR-006, FR-044)
- [X] T007 Test then move server/eventDoc.ts to schema version 2 with `ownerId`, `accountId`, `inviteHash` and the in-memory 1 → 2 migration; tests/unit/server/eventDoc.test.ts (FR-052)
- [X] T008 Update src/domain/api.ts to contracts/rpc-api.md: new actions, params without tokens, `signed-out`, `code-wrong`, `code-expired`, `mail-unavailable`
- [X] T009 Test then update server/rateLimit.ts: "300 in 10 minutes" per account, "600 in 10 minutes" per IP signed out, create and claim per account, and the code limits of research R5; tests/unit/server/rateLimit.test.ts (FR-007)

---

## Phase 3: User Story 1 - Sign in with an emailed code (P1) 🎯

**Goal**: Anyone can sign in with an address and a code, and stays signed in.

**Independent Test**: Sign in with a new address, reload, sign out.

- [X] T010 [P] [US1] Test then create server/mail/mailer.ts (interface, message text per contracts/mail.md, console mailer) and server/mail/smtpMailer.ts (`nodemailer`, port 465, TLS, 10 s timeouts, configuration from the environment); tests/unit/server/mail.test.ts (FR-009)
- [X] T011 [US1] Write tests/unit/server/signIn.test.ts: right, wrong, expired, used, replaced and exhausted codes; 5 simultaneous wrong tries; two simultaneous right tries sign in once; 60 s and 5-an-hour limits; daily limit; a failed send deletes the code; same answer for known and unknown addresses (FR-002, FR-003, FR-007, FR-008, FR-010, SC-006)
- [X] T012 [US1] Create server/signIn.ts (`requestCode`, `verifyCode`) and server/accounts.ts (`authenticate`, `touch`, `signOut`) and wire them into server/handler.ts, which also requires `application/json`; make T011 pass
- [X] T013 [US1] Read `AUTH_SECRET` and the mail variables in api/rpc.ts and server/devPlugin.ts; print codes in the terminal when no mail is configured in development
- [X] T014 [P] [US1] Test then move device storage to schema version 4 (`signIn`, migration 3 → 4) in src/storage/schema.ts, storage.ts and deviceEvents.ts; tests/unit/storage.test.ts, deviceEvents.test.ts (FR-004)
- [X] T015 [P] [US1] Test then let src/net/api.ts report `signed-out` to one listener; tests/unit/api.test.ts
- [X] T016 [US1] Create src/state/account.tsx: loading, signed out, signed in (address, events), offline with Retry, sign out
- [X] T017 [US1] Create src/ui/SignInScreen.tsx: email step, code step (`inputmode="numeric"`, `autocomplete="one-time-code"`), wrong-code and expired messages, "Send a new code" after 60 seconds, "Use a different email", spam hint; strings in src/copy.ts (FR-002 to FR-005, FR-008, FR-060, FR-061)
- [X] T018 [US1] In src/App.tsx show SignInScreen in place of any page that needs an account, keeping the address (FR-001, FR-004)

---

## Phase 4: User Story 2 - My organized events follow my account (P1)

**Goal**: Events belong to the account; one link to share.

**Independent Test**: Create on one device, manage on another with the same address, refuse another account.

- [X] T019 [US2] Rewrite the tests/unit/server harness for signed-in callers and update ops.create, ops.manage and ops.draw tests to accounts; add listing tests to tests/unit/server/accounts.test.ts (FR-020, FR-021)
- [X] T020 [US2] Move `createEvent` and every organizer action to `ownerId` in server/ops.ts and server/handler.ts, write the event hint first (research R3), and add `getAccount` with the event list to server/accounts.ts
- [X] T021 [US2] Show the account's events in src/ui/HomeScreen.tsx without "Forget", create without a token in src/ui/CreateEventScreen.tsx, and remove the organizer link from src/ui/OrganizeView.tsx (FR-021, FR-022, FR-023)

---

## Phase 5: User Story 3 - Join and see my match from any device (P1)

**Goal**: A name belongs to an account.

**Independent Test**: Claim on one device, reveal on another with the same address.

- [X] T022 [US3] Update tests/unit/server ops.claim, ops.wishlist, views and handler.auth tests: the authorization matrix (signed out, other account, participant, organizer), the signed-out event view, one name per account, no address in any response (FR-001, FR-024, FR-030, FR-035, FR-041, SC-005)
- [X] T023 [US3] Implement `getEvent` for both callers, `claim`, `getMe`, `saveWishlist` and `revealMatch` by account in server/ops.ts, views.ts and handler.ts
- [X] T024 [US3] Let src/ui/EventScreen.tsx choose its view from the server's roles; show the event name and date above the sign-in for a group link; update src/ui/JoinView.tsx and src/ui/MyMatchView.tsx and remove the personal link (FR-022, FR-024)

---

## Phase 6: User Story 4 - Fix a wrong claim (P2)

**Goal**: A reset frees a name, or gives a one-time invite after the draw.

**Independent Test**: Reset before and after the draw; use an invite twice.

- [X] T025 [US4] Write tests/unit/server/ops.invite.test.ts for every row of the "State of a name" table in data-model.md, simultaneous use of one invite, and an invite opened by someone who already has a name (FR-031 to FR-037)
- [X] T026 [US4] Implement `resetClaim`, `getInvite`, `acceptInvite`, the waiting state and cancelling invites in server/ops.ts, views.ts and handler.ts
- [X] T027 [US4] Test then add `inviteLink` and the `#/i/` and `#/account` routes to src/share/links.ts; tests/unit/links.test.ts (FR-033)
- [X] T028 [US4] Create src/ui/InviteScreen.tsx and show "waiting", "New invite link" and the new confirmation texts in src/ui/OrganizeView.tsx (FR-031, FR-033, FR-034, FR-037)

---

## Phase 7: User Story 5 - Control my account (P3)

**Goal**: See the address, sign out, delete the account.

**Independent Test**: Delete an account that organizes one event and plays in another.

- [X] T029 [US5] Add deletion tests to tests/unit/server/accounts.test.ts: organized events gone, names free or waiting, wishlists cleared, other devices signed out, a new sign-in starts empty, no address in any stored value (FR-040, FR-043, SC-007)
- [X] T030 [US5] Implement `deleteAccount` in server/accounts.ts and `releaseAccount` in server/ops.ts
- [X] T031 [US5] Create src/ui/AccountScreen.tsx and link it from the shell in src/App.tsx (FR-040, FR-042, FR-043, FR-045)

---

## Phase 8: User Story 6 - Keep events made before accounts (P3)

**Goal**: 004 events move to accounts by themselves.

**Independent Test**: Sign in on a device that holds a 004 event.

- [X] T032 [US6] Write tests/unit/server/ops.adopt.test.ts: both roles move, only the first account gets each, repeating is safe, nothing else changes, unmoved names stay joined (FR-050, FR-051, FR-052, SC-008)
- [X] T033 [US6] Implement `adopt` in server/ops.ts and handler.ts
- [X] T034 [US6] After signing in, offer each leftover device event to `adopt` in src/state/account.tsx, and replace src/ui/TokenIntake.tsx with src/ui/OldLinkScreen.tsx

---

## Phase 9: Polish

- [X] T035 Remove unused strings and code; update CLAUDE.md and README.md for accounts, the environment variables and the deployed state
- [X] T036 Run `npm test` and `npm run build` (no warnings)
- [X] T037 Walk through quickstart.md with screenshots, including keyboard only and 360 px, and time steps 1–3 against SC-001, SC-002 and SC-003 (FR-047 is unchanged and covered by eventDoc tests)
- [ ] T038 Owner, before release: the mailbox and Vercel variables in contracts/mail.md (FR-048), then the delivery test (SC-004)

---

## Dependencies

- Phase 2 blocks everything. US1 blocks US2–US6, because every other action needs a session.
- US2 before US3 (events must exist). US4, US5 and US6 need US3 and are independent of each other.
- T002–T006 can run in parallel, as can T010, T014 and T015.

## Implementation strategy

US1–US3 together are the smallest version that can be released, because an event without accounts for
participants would leave the draw waiting. US4–US6 follow in the same branch: the release replaces the 004
links, so the reset and the move of old events must ship with it.
