---
description: "Task list for the Secret Santa Generator"
---

# Tasks: Secret Santa Generator

**Input**: Design documents from `/specs/001-secret-santa-generator/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required for pure logic by constitution Principle IV (validation, random/ids, storage,
reducer, draw, share link, message, locality). UI flows are verified by the quickstart
walkthrough, one section per user story.

**Organization**: Tasks are grouped by user story so each story can be built and checked on its
own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on unfinished tasks)
- **[Story]**: US1–US5 from spec.md

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization

- [x] T001 Scaffold the Vite React-TS project at the repo root (package.json, index.html, tsconfig.json with `strict`, src/main.tsx) and add node_modules and dist to .gitignore
- [x] T002 Install Tailwind CSS v4 + `@tailwindcss/vite`, one Fontsource display font, and Vitest; configure vite.config.ts (react + tailwind plugins, `base: './'`, vitest `environment: 'node'`, `include: ['tests/**/*.test.ts']`) and npm scripts `dev`, `build` (`tsc -b && vite build`), `preview`, `test`
- [x] T003 [P] Define palette tokens (evergreen, pine, berry, cream, gold), font, focus-ring and reduced-motion base styles in src/styles.css with `@import "tailwindcss"` and `@theme`
- [x] T004 [P] Create src/copy.ts holding every user-facing string (English) used by later tasks

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Types, validation, randomness, persistence and state shared by every story

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T005 Define Event, Participant, ExclusionRule, Draw and AppState types in src/domain/types.ts per data-model.md
- [x] T006 [P] Write failing tests in tests/unit/validation.test.ts: name normalisation (trim, collapse whitespace, NFC) and length 1–40, case-insensitive uniqueness incl. "sam " vs "Sam" and "Mary  Ann" vs "mary ann", email format, wishlist ≤ 500, event name 1–60, budget ≤ 20, past-date flag computed in local time (no UTC shift for `YYYY-MM-DD`), 50-participant cap, rule self-pair, duplicate-in-either-order and 200-rule cap
- [x] T007 Implement src/domain/validation.ts to pass T006 (FR-001 – FR-006, FR-010)
- [x] T008 [P] Write failing tests in tests/unit/random.test.ts: `cryptoRng` integers in range, unbiased-by-rejection helper, Fisher–Yates yields a permutation, seeded RNG deterministic, `newId()` returns RFC 4122 v4 strings without calling `crypto.randomUUID`
- [x] T009 Implement src/domain/random.ts (cryptoRng, randomInt, shuffle, makeSeededRng) and src/domain/ids.ts (UUID v4 from getRandomValues) to pass T008 (research R4)
- [x] T010 [P] Write failing tests in tests/unit/storage.test.ts for every load outcome in contracts/storage-schema.md (empty, ok, corrupt JSON, invalid shape, non-bijective draw, self-draw, rule breach while `exclusionsEnabled` true → corrupt, rule "breach" while `exclusionsEnabled` false → ok, future version, unavailable storage), save round-trip, migration ordering, probe key removed after check; use an in-memory Storage stub
- [x] T011 Implement src/storage/schema.ts (type guards) and src/storage/storage.ts (probe, load, save, migrate, subscribeToOtherTabs) to pass T010 (FR-030, FR-034)
- [x] T012 [P] Write failing tests in tests/unit/reducer.test.ts: add/edit/remove participant (validation errors returned, not thrown), removing a participant deletes their rules (FR-005), editing keeps rules (FR-003a), lock in DRAWN state for add/remove participant, rule changes and exclusions switch (FR-008, FR-031), email/wishlist/name edits allowed in DRAWN (FR-032), applyDraw, markViewed idempotent, resetDraw clears draw and viewed, startNewEvent clears all (FR-033)
- [x] T013 Implement src/state/reducer.ts (pure) to pass T012, and src/state/useEventStore.ts wiring it to storage: save on change, unavailable-banner state on failed save, reload on other-tab change that also closes open reveals/dialogs
- [x] T014 [P] Implement src/ui/components/ConfirmDialog.tsx on native `<dialog>` with showModal, labelled title/description, Escape = cancel, focus return to the opener (FR-036)
- [x] T015 Implement src/App.tsx shell routing load outcomes to RecoveryScreen / SetupScreen / RevealScreen; src/ui/RecoveryScreen.tsx with "Copy saved data" and "Start fresh" behind ConfirmDialog (FR-034); src/ui/components/StorageBanner.tsx; src/ui/components/CopyFallbackDialog.tsx (read-only pre-selected textarea) and src/ui/components/Toast.tsx used by every copy action (FR-029)

**Checkpoint**: `npm test` green for validation, random, storage and reducer; app boots to an empty setup screen

---

## Phase 3: User Story 1 - Set up an event and run the draw (Priority: P1) 🎯 MVP

**Goal**: Organizer creates the event, manages participants and gets a valid, hidden draw

**Independent Test**: quickstart.md › US1; `npm test` draw suite green

### Tests for User Story 1

- [x] T016 [P] [US1] Write failing tests in tests/unit/draw.test.ts for every guarantee in contracts/draw-api.md: bijection, no self-draw, exclusions both ways, too-few/too-many, impossible ⇔ brute force for all groups n ≤ 7 with random rule sets, non-empty valid `blocked`, 10,000-run property test (n 3–50), seeded chi-square fairness for n = 4 (p > 0.001), crypto draws vary, n = 50 with 200 rules under 100 ms, determinism with seeded RNG

### Implementation for User Story 1

- [x] T017 [US1] Implement src/domain/draw.ts: allowed matrix, Kuhn matching `isFeasible` with Hall-set `blocked`, rejection sampling (2,000 attempts), shuffled-matching fallback, `draw()` to pass T016 (FR-011 – FR-017, research R3)
- [x] T018 [P] [US1] Build src/ui/components/ParticipantEditor.tsx: name/email/wishlist fields with inline validation used for both add and edit, errors announced via `aria-live` (FR-003, FR-003a, FR-004)
- [x] T019 [US1] Build src/ui/SetupScreen.tsx event details form: name, date, budget with inline validation and past-date warning (FR-001, FR-002)
- [x] T020 [US1] Add the participant list to src/ui/SetupScreen.tsx using ParticipantEditor: add, per-row "Edit" and "Remove", duplicate and 50-cap errors (FR-003 – FR-006)
- [x] T021 [US1] Add the draw button and flow to src/ui/SetupScreen.tsx: disabled with reason below 3 participants (FR-007); calls `draw()` with active rules only; success dispatches applyDraw and shows a success state without pairings; failure shows the impossible message naming `blocked` participants and saves nothing (FR-014)

**Checkpoint**: US1 walkthrough passes; draw persists across refresh

---

## Phase 4: User Story 2 - Pass-and-play secret reveal (Priority: P1)

**Goal**: One device is passed around; each person privately sees only their own assignment

**Independent Test**: quickstart.md › US2 (needs a draw from US1)

- [x] T022 [P] [US2] Build src/ui/components/RevealCard.tsx: recipient, budget, locally formatted date, wishlist or "No wishlist notes yet"; CSS 3D flip on transform/opacity, 150 ms fade under `prefers-reduced-motion` (FR-020, FR-035)
- [x] T023 [US2] Build src/ui/RevealScreen.tsx name list: names only, "viewed" tick per participant, document title never contains a recipient, and no "show all" path exists (FR-018, FR-023, FR-025, SC-004)
- [x] T024 [US2] Wire the reveal flow in src/ui/RevealScreen.tsx: name → ConfirmDialog "Are you sure you are {name}?" → RevealCard (in-memory state only) → markViewed; "Hide & Next Person" clears the card and returns focus to the list heading; re-reveal allowed (FR-019, FR-021, FR-022, FR-024)

**Checkpoint**: US1 + US2 together are the in-person MVP

---

## Phase 5: User Story 3 - Exclusion rules (Priority: P2)

**Goal**: Organizer adds two-way "must not draw each other" pairs; the draw respects them or explains why it can't

**Independent Test**: quickstart.md › US3

- [x] T025 [US3] Add the exclusions section to src/ui/SetupScreen.tsx: on/off switch (rules kept but ignored when off), two participant pickers + "Add rule", rule list with remove, refusal messages for self-pair, duplicates and the 200-rule cap, all via reducer actions covered by T012 (FR-008 – FR-010)

**Checkpoint**: Excluded pairs never draw each other; impossible sets show named people

---

## Phase 6: User Story 4 - Remote sharing (Priority: P3)

**Goal**: Faraway participants get a per-person secret link, a link-only email, or a guarded result message

**Independent Test**: quickstart.md › US4

### Tests for User Story 4

- [x] T026 [P] [US4] Write failing tests in tests/unit/shareLink.test.ts: encode/decode round-trip incl. emoji and non-Latin text, base64url alphabet only, payload has exactly the SharePayloadV1 fields incl. `t`, maximum-size payload round-trips and its length is reported, malformed/oversized/unknown-version inputs return typed errors
- [x] T027 [P] [US4] Write failing tests in tests/unit/message.test.ts and tests/unit/locality.test.ts: message lines and empty-field omission, link present only when not local, mailto body contains greeting + link and never the recipient or wishlist, long-link flag above 2,000 characters, `isLocalOnly` host list (`.local` is not local)

### Implementation for User Story 4

- [x] T028 [P] [US4] Implement src/share/shareLink.ts to pass T026: one participant's data only, payload after `#`, never in the query string (FR-027, FR-028, contracts/share-link.md)
- [x] T029 [P] [US4] Implement src/share/message.ts and src/share/locality.ts to pass T027 (FR-026, FR-026b, FR-026c)
- [x] T030 [US4] Build src/ui/SharedRevealPage.tsx and hash routing in src/main.tsx (initial load and `hashchange`): decode, "Shared on {t}" note, "I'm {g}" → ConfirmDialog → RevealCard, broken-link and newer-version pages; never touches storage (FR-026a, FR-026d, FR-026e)
- [x] T031 [US4] Add per-participant share options to src/ui/RevealScreen.tsx: "Copy link" (link only), "Email" (only with email; long-link warning), both disabled with the explanation when local-only; "Copy message" behind ConfirmDialog "This copies {name}'s secret. Don't read it. Continue?"; Toast on success, CopyFallbackDialog on clipboard failure (FR-026 – FR-026c, FR-029)

**Checkpoint**: A copied link opened in another browser shows only that person's reveal

---

## Phase 7: User Story 5 - Manage the event lifecycle (Priority: P3)

**Goal**: Edit details and people after the draw, reset the draw, or start over

**Independent Test**: quickstart.md › US5

- [x] T032 [US5] Build src/ui/ManageEventPanel.tsx, opened from RevealScreen: edit event name/date/budget; per-participant edit of email, wishlist and name via ParticipantEditor with the "Links you already sent still show the old name" note; read-only participant and rule lists (names only) with the lock explanation (FR-031, FR-032)
- [x] T033 [US5] Add "Reset draw" (ConfirmDialog; clears pairings and viewed ticks, returns to SetupScreen) to src/ui/ManageEventPanel.tsx (FR-031)
- [x] T034 [US5] Add "Start new event" with ConfirmDialog to src/ui/SetupScreen.tsx and src/ui/ManageEventPanel.tsx, clearing storage and returning to empty setup (FR-033)

**Checkpoint**: All stories work independently and together

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T035 [P] (partial: focus return after Hide & Next and field labels checked; Escape, aria-live and a full keyboard-only run of every flow still to do) Accessibility pass: keyboard-only run of every quickstart flow, labels, focus order, `aria-live` errors; fix issues found (FR-036, SC-006)
- [x] T036 [P] Contrast check of every text/background token pair in src/styles.css against WCAG AA; adjust tokens if any fail (Principle V)
- [x] T037 [P] (360 px and desktop checked; 768 px not separately checked) Responsive check at 360 px, 768 px and desktop; long names, emoji and 500-character wishlists wrap without overflow (FR-037)
- [x] T038 [P] Write README.md: what it is, `npm install` / `npm run dev` / `npm test` / `npm run build` / `npm run preview`, that secret links need the app hosted at a public address, and that `dist/index.html` can't be opened from disk
- [ ] T039 (partial: build clean and 85 tests green; walkthrough of US1–US5 done in the browser pane except two-tab sync, plain-http LAN link, reduced motion and the phone timing) Run `npm run build` (no warnings) and `npm test` (all green), then the quickstart.md walkthrough section by section (US1–US5), recording a pass/fail line per section and one screenshot as proof; time SC-001 and SC-003 during it

---

## Phase 9: Amendment 2026-12-10 - Sent markers (User Story 4, FR-023a)

**Goal**: The reveal screen's name list shows "✉ sent" for every participant the organizer has
shared with, kept across refreshes, untouched by edits, cleared with the draw (spec
Clarifications 2026-12-10; research R12; contracts/storage-schema.md version 2)

**Independent Test**: quickstart.md › US4 steps 7–8 and US5 steps 3 and 8; `npm test` green

**Out of scope**: the other two clarifications of 2026-12-10 (no sharing from the reveal card,
long-link Email warning) already match the code (research R13); no tasks.

### Tests for the amendment (write first, must fail)

- [ ] T040 [P] [US4] Fix the migration-order test in tests/unit/storage.test.ts so it saves the real `migrations[1]` and `migrations[2]` before overwriting them and restores them in `finally` (it currently deletes them, which would remove the real 1 → 2 step)
- [ ] T041 [US4] Extend tests/unit/storage.test.ts for schema version 2: the shared fixture's draw gains `sent: ["b"]`; the `doc()` helper writes `schemaVersion: 2`; a version-1 document with a draw and no `sent` loads as `ok` with `draw.sent` `[]`; a version-1 document with `draw: null` loads as `ok`; `migrations[1]` output has `schemaVersion: 2` and changes nothing else; `save()` writes `schemaVersion: 2`; version-2 documents are `corrupt` when `draw.sent` is missing, not an array, holds a non-string, holds an id that is not a current participant (`"zzz"`) or holds a duplicate id; `schemaVersion: 3` is `future` (contracts/storage-schema.md)
- [ ] T042 [P] [US4] Extend tests/unit/reducer.test.ts: `applyDraw` starts with `sent: []`; `markSent` adds the id once (second call returns the same state object); `markSent` is ignored with no draw and for an unknown id; `editParticipant` (name, email, wishlist) and `setEventDetails` after the draw leave `sent` unchanged ("Editing event details or participants after sharing MUST NOT clear or change sent markers"); `resetDraw` and `startNewEvent` remove it with the draw (FR-023a, FR-031, FR-033)
- [ ] T043 [P] [US4] Add `sent: []` to the hand-built draw in tests/unit/shareLink.test.ts so it matches the new `Draw` type (share payload itself unchanged)

### Implementation for the amendment

- [ ] T044 [US4] Add `sent: Id[]` to the `Draw` interface in src/domain/types.ts with a doc comment: "Participant ids the organizer has shared with (FR-023a)" (data-model.md › Draw)
- [ ] T045 [US4] In src/storage/schema.ts set `SCHEMA_VERSION = 2`, rename `StoredStateV1`/`isStoredStateV1` to `StoredStateV2`/`isStoredStateV2` (`schemaVersion: 2`), and validate `draw.sent` like `draw.viewed`: an array of strings, every id a current participant, no duplicates (contracts/storage-schema.md › Document (schemaVersion 2))
- [ ] T046 [US4] In src/storage/storage.ts register `migrations[1]`: when `draw` is not null add `sent: []`, set `schemaVersion: 2`, change nothing else; make `load()` use `isStoredStateV2` and `save()` write `schemaVersion: SCHEMA_VERSION`; keep `STORAGE_KEY` as `"secret-santa:v1"` and update the "Version 1 has none" comment; T040–T041 pass (research R12)
- [ ] T047 [US4] In src/state/reducer.ts add action `{ type: "markSent"; id: Id }` (ignored without a draw or for an unknown participant, idempotent), and make `applyDraw` create `sent: []`; no other action may touch `sent`; T042 passes (FR-023a)
- [ ] T048 [P] [US4] Add `sent: "sent"` next to `viewed` in src/copy.ts
- [ ] T049 [US4] In src/ui/RevealScreen.tsx pass an `onShared(id)` callback into `ShareDialog` that dispatches `markSent`; call it when "Copy link" is pressed (before `copyToClipboard`, so the manual-copy fallback counts), when the "Email" anchor is clicked, and in the "Copy message" confirm handler; never on cancel or close; disabled local-only buttons never call it (FR-023a, research R12)
- [ ] T050 [US4] In src/ui/RevealScreen.tsx render a "✉ {copy.sent}" badge after the "✓ {copy.viewed}" badge on the name button when `draw.sent` includes the participant, same badge classes, inside the button so screen readers read it; wrap both badges so long names and two badges fit at 360 px (FR-023a, FR-037)

### Validation

- [ ] T051 [US4] Run `npm test` (all green, incl. T040–T043) and `npm run build` (no warnings), then walk through quickstart.md › US4 steps 7–8 and US5 steps 3 and 8 in the browser, recording pass/fail per step and one screenshot of a list showing both "✓ viewed" and "✉ sent"

**Checkpoint**: Sent markers appear, survive refresh and edits, vanish on reset; a saved
version-1 event still opens

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)** → **Foundational (Phase 2)** → user stories → **Polish (Phase 8)**
- **Amendment (Phase 9)** builds on the finished app (Phases 1–7); it does not wait for T035
  or T039.

### Amendment (Phase 9) order

- T040 → T041 (same file, storage.test.ts); T042 and T043 in parallel with them.
- T044 first among implementation tasks (type change breaks compilation until T045–T047 land).
- T045 → T046 (storage), T047 (reducer), T048 (copy) after T044; T047 and T048 can run in
  parallel with T045–T046.
- T049 → T050 (same file, RevealScreen.tsx) after T047 and T048.
- T051 last.

### User Story Dependencies

- **US1 (P1)**: after Foundational. No story dependencies.
- **US2 (P1)**: needs a stored draw, so it builds on US1's draw flow (T021).
- **US3 (P2)**: after Foundational; uses US1's SetupScreen and `draw()`, which already accepts rules.
- **US4 (P3)**: UI needs US2's RevealScreen and RevealCard; share modules (T026–T029) can start right after Foundational.
- **US5 (P3)**: needs the US1 and US2 screens.

### Within Each Story

- Tests are written first and must fail before implementation.
- Pure modules before the UI that uses them.
- SetupScreen.tsx tasks (T019 → T020 → T021 → T025 → T034) touch one file and run in order.
- RevealScreen.tsx tasks (T023 → T024 → T031) run in order.

### Parallel Opportunities

- T003 and T004 alongside T002 once the scaffold exists.
- T006, T008, T010, T012 (test files) in parallel; T014 alongside T011–T013.
- T016 and T018 in parallel; T022 in parallel with T023.
- T026–T029 in parallel with US2/US3 work.
- T035–T038 in parallel.

---

## Parallel Example: User Story 4

```text
Task: "Write failing tests in tests/unit/shareLink.test.ts"            (T026)
Task: "Write failing tests in tests/unit/message.test.ts and locality" (T027)
then
Task: "Implement src/share/shareLink.ts"                               (T028)
Task: "Implement src/share/message.ts and src/share/locality.ts"       (T029)
```

---

## Implementation Strategy

### MVP First (US1 + US2)

1. Phase 1 Setup → Phase 2 Foundational
2. US1 (setup + draw) → validate with quickstart US1
3. US2 (pass-and-play) → validate with quickstart US2. **Stop: usable in-person MVP.**

### Incremental Delivery

4. US3 exclusions → 5. US4 remote sharing → 6. US5 lifecycle → 7. Polish and final validation

---

## Notes

- 39 tasks: Setup 4, Foundational 11, US1 6, US2 3, US3 1, US4 6, US5 3, Polish 5.
- Phase 9 (added 2026-12-10 after `/speckit-clarify`): 12 tasks, T040–T051, all US4.
- Revised 2026-12-08 after the cross-artifact analysis (22 findings, all addressed).
- Implementation notes: Toast, CopyFallbackDialog and StorageBanner live together in
  src/ui/components/Feedback.tsx; the event form is shared via src/ui/EventDetailsForm.tsx;
  clipboard access is in src/ui/clipboard.ts.
- Commit only when the project owner asks (auto-commit hooks are disabled in
  .specify/extensions/git/git-config.yml).
