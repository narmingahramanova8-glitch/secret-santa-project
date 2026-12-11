---
description: "Task list for the Intro Screen"
---

# Tasks: Intro Screen

**Input**: Design documents from `/specs/002-intro-screen/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required for pure logic by constitution Principle IV: the intro marker storage
(`src/storage/intro.ts`) and the hotspot geometry (`src/ui/introGeometry.ts`). Write them first
and see them fail. The overlay itself is verified by the quickstart walkthrough, one section per
user story.

**Amendment 2026-12-10**: the intro now shows on every page load. T005 and T006 (the "seen"
marker and its tests) were built and then removed by T022–T024 below.

**Organization**: Tasks are grouped by user story so each story can be built and checked on its
own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on unfinished tasks)
- **[Story]**: US1–US3 from spec.md

## Path Conventions

Single project at the repository root: `src/`, `tests/unit/`. Layering stays one-way
(`src/ui` → `src/state` → `src/domain`, `src/storage`, `src/share`).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Assets, copy and style tokens every story uses.

- [x] T001 Copy the clip `/Users/narming/Downloads/qis-nagili-kicik.mp4` unchanged (no re-encoding) to `src/assets/intro.mp4`
- [x] T002 [P] Export the clip's first frame (time 0, exact, track transform applied) to `src/assets/intro-poster.jpg` at 540×960, JPEG quality 0.5 (about 110 KB); confirm it and shows the drawn "Start the game ›" pill (research R2)
- [x] T003 [P] Add `introStart: "Start the game"` and `introReplay: "Watch the intro again"` to `src/copy.ts` (contracts/intro-screen.md › Copy)
- [x] T004 [P] In `src/styles.css` add the token `--color-intro-paper: #fdead2` to `@theme`, and an `intro-hotspot` utility: transparent, `border-radius: 9999px`, no visible style except on `:focus-visible` a 3 px `var(--color-evergreen)` outline with 2 px offset (contracts/intro-screen.md › Layout)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The pure, tested modules the overlay and its wiring depend on.

**⚠️ CRITICAL**: No user story work starts until this phase is complete.

- [x] T005 [P] Write failing tests in `tests/unit/intro.test.ts` for contracts/intro-storage.md rules 1–7: empty → false; after `markIntroSeen` → true and only `secret-santa:intro:v1` written; values `"1"`/`"true"` → false; `undefined` storage or throwing `getItem` → false without throwing; throwing `setItem` → `markIntroSeen` returns false without throwing; an existing `secret-santa:v1` document is byte-for-byte unchanged; `clear()` from `src/storage/storage.ts` leaves the intro key in place. Reuse the `MemoryStorage`/`BrokenStorage` pattern from `tests/unit/storage.test.ts`
- [x] T006 Implement `src/storage/intro.ts`: `INTRO_KEY = "secret-santa:intro:v1"`, `hasSeenIntro(storage)` (true only when the value is exactly `"seen"`, never throws), `markIntroSeen(storage)` (writes `"seen"`, returns false on missing storage or a throwing write, never throws); no import from `storage.ts`. Make T005 pass
- [x] T007 [P] Write failing tests in `tests/unit/introGeometry.test.ts`: the hotspot rectangle lies inside 0–100 % on both axes; converted to 540×960 pixels it fully covers the measured pill x 98–438, y 803–892; it overhangs the pill by no more than 8 px on any side
- [x] T008 Implement `src/ui/introGeometry.ts`: `INTRO_FRAME = { width: 540, height: 960 }`, `INTRO_HOTSPOT = { left: 17.6, top: 83.2, width: 63.7, height: 10.0 }` (percent of the frame), and `hotspotStyle()` returning `{ left, top, width, height }` as `%` strings for inline style. Make T007 pass

**Checkpoint**: `npm test` green with the two new suites.

---

## Phase 3: User Story 1 - First-time welcome for the organizer (Priority: P1) 🎯 MVP

**Goal**: A browser's first visit shows the looping intro; the drawn button starts the app; later
visits open directly.

**Independent Test**: quickstart.md › US1 steps 1–5 in a fresh profile.

### Implementation for User Story 1

- [x] T009 [US1] Create `src/ui/IntroScreen.tsx` with props `{ onStart: () => void }` per contracts/intro-screen.md: a fixed full-screen `<section role="dialog" aria-modal="true" aria-labelledby>` on `bg-intro-paper` with an sr-only `<h1>` holding `copy.appName`; a centred frame with `aspect-ratio: 540 / 960` and width `min(100vw, 100dvh * 0.5625)`; inside it the still `<img src={poster} alt="">` and, unless `prefers-reduced-motion: reduce` (read once on mount), `<video src={video} muted playsInline loop autoPlay preload="auto" aria-hidden="true">` with `object-fit: contain`, starting at opacity 0 and fading in on `playing`; the hotspot `<button type="button" className="intro-hotspot">` absolutely positioned with `hotspotStyle()` and containing sr-only text `copy.introStart`; focus the hotspot on mount; Escape does nothing. Import both assets from `src/assets/`
- [x] T010 [US1] Add the failure fallback in `src/ui/IntroScreen.tsx`: track `posterFailed` (`<img onError>`) and `playing`; when `posterFailed && !playing`, render a visible `btn-primary` with `copy.introStart`, centred near the bottom of the frame, in place of the invisible hotspot; a video `error` event changes nothing (research R7)
- [x] T011 [US1] Wire the intro in `src/main.tsx` `Root`: get storage with `browserStorage()`; `open` starts as `!hasSeenIntro(storage)`; wrap the current page output in a `<div inert={open}>`; render `<IntroScreen onStart>` after it while `open`; `onStart` calls `markIntroSeen(storage)` and closes; lock `document.body` scrolling while open. The page keeps rendering under the overlay, and the organizer and secret-link branches are unchanged
- [x] T012 [US1] Walk through quickstart.md › US1 steps 1–5 and Edge cases 1–4, 6 and 7 on `npm run dev`; keep a screenshot of the intro at 360 px and one after Start

**Checkpoint**: US1 works on its own; the MVP can ship.

---

## Phase 4: User Story 2 - Watch the intro again (Priority: P2)

**Goal**: A footer link reopens the intro; Start returns to the same screen and state.

**Independent Test**: quickstart.md › US2 steps 1–3.

### Implementation for User Story 2

- [x] T013 [US2] In `src/main.tsx` `Root`, add a `<footer>` after the page and inside the `inert` wrapper, holding a text button (`text-sm text-cream/70 underline underline-offset-4 hover:text-cream`, like the existing quiet links) labelled `copy.introReplay` that opens the intro with `replay = true`
- [x] T014 [US2] In `src/main.tsx`, after an intro opened by replay closes, return focus to the footer button (keep a ref); first-visit closes leave focus to the page (research R6)
- [x] T015 [US2] Walk through quickstart.md › US2 steps 1–3 (typed text kept, reveal list unchanged, no intro after refresh)

**Checkpoint**: US1 and US2 both work.

---

## Phase 5: User Story 3 - Intro before a secret-link reveal (Priority: P2)

**Goal**: A first visit through a secret link shows the intro before the reveal page, with
nothing about the match visible or reachable.

**Independent Test**: quickstart.md › US3 steps 1–4.

### Implementation for User Story 3

- [x] T016 [US3] Check in `src/main.tsx` that the overlay and footer cover the secret-link branch exactly as the organizer branch: the `<SharedRevealPage>` stays mounted under the `inert` wrapper, a hash change while open keeps the intro open, and `document.title` keeps showing only the event name. Fix any gap found
- [x] T017 [US3] Walk through quickstart.md › US3 steps 1–4 on a LAN address (`npm run dev -- --host`), including the private-window first visit and the replay after reveal

**Checkpoint**: All three stories work independently.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T018 [P] Update `CLAUDE.md`: under Architecture note the intro overlay in `Root` (`src/main.tsx`, `src/ui/IntroScreen.tsx`) and the second key `secret-santa:intro:v1` (`src/storage/intro.ts`, kept apart from the event document by design); point to `specs/002-intro-screen/` for its contracts
- [x] T019 Run `npm test` and `npm run build`: all tests pass, no build warnings, `dist/assets/` holds `intro-*.mp4` and `intro-poster-*.jpg`, and the built JS references them with relative paths
- [x] T020 Responsive and accessibility pass per quickstart.md › Edge cases 5 and 8: 360×640, 768×1024, 1440×900 and a landscape phone (whole clip visible, cream fills the rest, focus ring on the pill); VoiceOver announces the dialog and "Start the game"; nothing behind is reachable
- [x] T021 Mark finished tasks `[x]` in `specs/002-intro-screen/tasks.md`

---

## Phase 7: Amendment - intro on every page load

- [x] T022 Amend `specs/002-intro-screen/spec.md` (Clarifications, US1–US3 scenarios, edge cases, FR-001/006/008, SC-001–003, Key Entities, Assumptions) so the intro shows on every page load and nothing is remembered
- [x] T023 In `src/main.tsx` start the intro open on every load (`useState({ open: true, replay: false })`) and drop the marker calls; delete `src/storage/intro.ts` and `tests/unit/intro.test.ts`
- [x] T024 Update `plan.md` (summary, storage, constitution check, structure, Complexity Tracking now empty), `research.md` R1 (superseded) and R7, `data-model.md`, `contracts/intro-screen.md`, `quickstart.md`, delete `contracts/intro-storage.md`, and update `CLAUDE.md`
- [x] T025 Run `npm test` and `npm run build` (no warnings), then check in the browser that the intro appears on load, on refresh and on a secret link, and that Local Storage holds no intro key

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none. T001 before T002 (T002 reads the copied clip or the original).
- **Foundational (Phase 2)**: after Setup. T005 → T006, T007 → T008.
- **US1 (Phase 3)**: after Phase 2. T009 → T010 → T011 → T012.
- **US2 (Phase 4)**: after T011 (needs the overlay wired in `Root`).
- **US3 (Phase 5)**: after T011; independent of US2 except that T016 also checks the footer
  from T013 if it exists.
- **Polish (Phase 6)**: after the stories you ship.

### User Story Dependencies

- **US1**: only Phase 2.
- **US2**: US1's wiring in `src/main.tsx` (same file, so sequential).
- **US3**: US1's wiring; no new code expected.

### Within Each User Story

- Tests before implementation (Phase 2), and see them fail first.
- Component before wiring before walkthrough.

### Parallel Opportunities

- T002, T003 and T004 touch different files.
- T005 and T007 (test files) can be written together; T006 and T008 after their tests.
- T018 (CLAUDE.md) can run any time after T011.

---

## Parallel Example: Foundational

```bash
# Write both failing test suites together:
Task: "T005 tests/unit/intro.test.ts"
Task: "T007 tests/unit/introGeometry.test.ts"
```

## Parallel Example: Setup

```bash
Task: "T002 src/assets/intro-poster.jpg"
Task: "T003 src/copy.ts"
Task: "T004 src/styles.css"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 and Phase 2.
2. Phase 3 (US1).
3. Stop and validate with quickstart.md › US1; this is shippable on its own.

### Incremental Delivery

1. Setup + Foundational → tests green.
2. US1 → first-visit intro works.
3. US2 → replay link.
4. US3 → confirm and walk through secret links.
5. Polish → docs, build, responsive and accessibility pass.

---

## Notes

- Never show an assignment on or behind the intro, or in `document.title` (constitution I).
- Keep the event key, its schema and the share-link format exactly as in feature 001.
- All new strings live in `src/copy.ts`.
- Commit after each phase or logical group.
