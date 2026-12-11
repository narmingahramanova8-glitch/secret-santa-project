# Implementation Plan: Intro Screen

**Branch**: `002-intro-screen` | **Date**: 2026-12-10, amended 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-intro-screen/spec.md`

## Summary

On every page load, a full-screen intro covers the app (organizer app and secret-link
reveal page alike) and plays the provided 10-second silent portrait clip on a loop. The clip's
own drawn "Start the game ›" button is the Start button: an invisible native `<button>` is laid
exactly over it with percentage coordinates inside a box that keeps the clip's 540:960 ratio, so
it lines up at every screen size. The first frame is bundled as a still image and shown at once,
so Start works before the video loads, when it fails, and under reduced motion. Pressing Start
closes the intro; nothing is stored. A footer link
"Watch the intro again" reopens it. The intro is an overlay that sits above the page (the page
below is made `inert`), so replaying it never unmounts the app and no typed text or reveal state
is lost.

**Amendment 2026-12-10**: the intro now shows on every page load instead of only a browser's
first visit (spec Clarifications). The per-browser marker, its key `secret-santa:intro:v1`, the
module `src/storage/intro.ts`, its contract and tests were removed, and with them the plan's only
constitution deviation (research R1).

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), ES2022 browsers (unchanged)

**Primary Dependencies**: React 19, Vite 8, Tailwind CSS v4 (unchanged; no new dependencies)

**Storage**: none for this feature. The event stays in `secret-santa:v1` (schema 2, untouched);
the intro stores nothing (see [research R1](./research.md#r1-where-the-intro-seen-marker-lives)).

**Testing**: Vitest unit tests for the hotspot geometry (`src/ui/introGeometry.ts`); manual walkthrough in [quickstart.md](./quickstart.md) for the overlay.

**Target Platform**: Current and previous major Chrome, Edge, Firefox, Safari, desktop and mobile;
360 px and wider; plain `http://` LAN addresses

**Project Type**: Static single-page web application (no backend)

**Performance Goals**: Start visible and usable within 1 s of first paint (SC-001); the still is
about 110 KB and loads with the page, the 3.1 MB video streams afterwards and never blocks Start.

**Constraints**: No new secure-context-only APIs; Vite `base: "./"` keeps the two new assets
relative; nothing about an assignment may appear on or behind the intro; `prefers-reduced-motion`
respected; WCAG 2.1 AA.

**Scale/Scope**: One new overlay component, one footer link, one pure geometry module, two bundled
assets, a handful of copy strings.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Surprise Is Sacred | The intro shows only the clip's artwork. On a secret link the page under the intro is the existing "waiting for {giver}" card, never the recipient; the overlay is opaque and the page below is `inert`. `document.title` is unchanged. | Pass |
| II. Correct Draw or No Draw | Draw logic untouched. | Pass (n/a) |
| III. Client-Only & Private | Video and still ship inside `dist/assets`; no external host, analytics or tracking. The intro stores nothing and never enters a link, email or copied message. | Pass |
| IV. Tested Core Logic | The hotspot geometry is pure and unit-tested first. The overlay is UI and is verified by the quickstart walkthrough. | Pass |
| V. Accessible & Responsive | Native `<button>` named "Start the game" (matches the drawn text, WCAG 2.5.3), focused on open, gold focus ring; overlay is a labelled modal region with an sr-only heading; video `aria-hidden`; reduced motion shows the still; layout checked from 360 px up. | Pass |
| VI. Festive, Not Fragile | No destructive action added. Video or still failures fall back silently to a visible styled button. Event data and its schema are untouched. | Pass |
| VII. Simplicity | No new dependency; one component, one small pure module; no storage. | Pass |

No deviations. (The first version of this plan added a second localStorage key for a "seen"
marker; the 2026-12-10 amendment removed it.)

**Post-design re-check (after Phase 1)**: unchanged. Contracts keep the event document, its
schema version and the share-link format exactly as in feature 001; all principles still pass.

## Project Structure

### Documentation (this feature)

```text
specs/002-intro-screen/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R7
├── data-model.md        # Phase 1: overlay state, assets
├── quickstart.md        # Phase 1: walkthrough and checks
├── contracts/
│   └── intro-screen.md  # UI contract: when it shows, layout, hotspot, a11y, fallbacks
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── assets/
│   ├── intro.mp4             # NEW: the provided clip, unchanged (3.1 MB)
│   └── intro-poster.jpg      # NEW: first frame, 540×960 JPEG
├── ui/
│   ├── IntroScreen.tsx       # NEW: overlay, still + video, hotspot button, fallbacks
│   └── introGeometry.ts      # NEW: hotspot rectangle in % of the 540×960 frame (pure, tested)
├── main.tsx                  # CHANGED: Root decides open/closed, renders page + footer + overlay
├── copy.ts                   # CHANGED: introStart, introLabel, introReplay
└── styles.css                # CHANGED: --color-intro-paper token, .intro-hotspot focus style

tests/unit/
└── introGeometry.test.ts     # NEW: hotspot stays inside the frame and covers the drawn button
```

**Structure Decision**: Single project, existing layering; `src/storage` is untouched. The
overlay lives in `src/ui` and is wired in `src/main.tsx`, the one place that already wraps both
the organizer app and the secret-link page.

## Complexity Tracking

None. The amendment removed the only entry (a second localStorage key for the "seen"
marker).
