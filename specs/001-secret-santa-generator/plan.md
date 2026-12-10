# Implementation Plan: Secret Santa Generator

**Branch**: `001-secret-santa-generator` | **Date**: 2026-12-08, amended 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-secret-santa-generator/spec.md`

## Summary

A client-only, single-page Secret Santa app. The organizer sets up one event, adds 3–50
participants and optional two-way exclusion rules, and runs a draw that is exact about
feasibility (bipartite matching) and fair in its result (secure-random rejection sampling with a
matching fallback). Results are delivered by a pass-and-play reveal screen (confirm → card flip
→ Hide & Next) and, for remote people, by per-person secret links whose payload lives in the URL
fragment, plus copyable messages and `mailto:` emails. State persists in one versioned
localStorage key with validation, migration and safe recovery. Built with React + TypeScript +
Vite + Tailwind v4; pure logic modules are unit-tested with Vitest.

**Amendment 2026-12-10** (clarify session): the name list gains a "sent" marker for people the
organizer has shared with (FR-023a). It is stored as `draw.sent` and needs storage schema
version 2 with a 1 → 2 migration (research R12). The other two clarifications only align the
spec with existing behaviour (R13).

## Technical Context

**Language/Version**: TypeScript 5.x (strict), targeting ES2022 browsers

**Primary Dependencies**: React 19, Vite (current stable), Tailwind CSS v4 with
`@tailwindcss/vite`, one Fontsource display font. Dev: Vitest, `@vitejs/plugin-react`.

**Storage**: Browser localStorage, single key `secret-santa:v1` holding schema version 2 (see
[contracts/storage-schema.md](./contracts/storage-schema.md))

**Testing**: Vitest unit tests for `src/domain`, `src/storage`, `src/share`; manual walkthrough
in [quickstart.md](./quickstart.md) for UI flows

**Target Platform**: Current and previous major Chrome, Edge, Firefox, Safari (desktop and
mobile); 360 px and wider

**Project Type**: Static single-page web application (no backend)

**Performance Goals**: Draw result < 1 s on a typical phone for 50 participants (target < 100 ms
in Node tests); reveal animation at 60 fps using transform/opacity only

**Constraints**: No network calls after load, no third-party scripts or fonts, no personal data
in http(s) query strings, runs on any origin including plain-http LAN addresses (no
secure-context-only APIs without a fallback), WCAG 2.1 AA. Offline use is out of scope.

**Scale/Scope**: 1 event, ≤ 50 participants, ≤ 200 rules; 4 views (setup, reveal list with
"Manage event" panel, reveal card, stand-alone shared reveal)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | How the plan complies | Status |
|-----------|-----------------------|--------|
| I. Surprise Is Sacred | Reveal list and Manage event show names only; confirm dialog before every reveal and before "Copy message"; Hide clears; reveal state never persisted; no reveal-all (FR-025); share items carry one assignment; links and emails never contain result text | ✅ |
| II. Correct Draw or No Draw | Matching-based exact feasibility; rejection sampling + matching fallback; `crypto.getRandomValues`; Hall-set diagnostics | ✅ |
| III. Client-Only & Private | No backend or analytics; self-hosted font; link payload in `#` fragment; `mailto:` allowed per v1.0.1 wording | ✅ |
| IV. Tested Core Logic | Pure modules with Vitest; property test of 10k draws; brute-force cross-check n ≤ 7; storage and link round-trip/malformed tests | ✅ |
| V. Accessible & Responsive | Native `<dialog>`, focus return, `aria-live` errors, AA-checked token pairs, reduced-motion fade, 360 px layouts | ✅ |
| VI. Festive, Not Fragile | Palette tokens; confirmations on reset, new event and "Start fresh"; "Copy saved data" before any clear; versioned storage with recovery screen; draw validation only against rules that were active | ✅ |
| VII. Simplicity | 4 runtime deps (React, ReactDOM, Tailwind, one font); no router, state or schema library; each justified in research.md | ✅ |

Post-design re-check (after data model and contracts): still all ✅. Contracts introduced no new
dependencies, and the `mailto:` question was settled by the constitution PATCH to 1.0.1.
Post-analysis re-check (cross-artifact report, 22 findings): every finding was fixed in the
spec, contracts, research, data model or tasks; still all ✅.
Amendment re-check (2026-12-10, sent markers): I: the marker shows only that something was
shared, never what, and edits never clear it selectively, so it cannot hint at a pairing. III:
markers stay in localStorage and are never put into links or messages. IV: migration, schema
guard and `markSent` get unit tests. VI: data is migrated through the versioned registry, and
older builds see the "newer version" recovery screen. VII: no new dependency; the feature is in
the amended spec. Still all ✅.

## Project Structure

### Documentation (this feature)

```text
specs/001-secret-santa-generator/
├── plan.md              # This file
├── research.md          # Phase 0 decisions R1–R13
├── data-model.md        # Entities, rules, state transitions
├── quickstart.md        # Run commands + validation walkthrough
├── contracts/
│   ├── draw-api.md      # Draw module API + test obligations
│   ├── share-link.md    # Secret link, message, email formats
│   └── storage-schema.md# Persisted document, load outcomes, migration
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
index.html
vite.config.ts            # react + tailwind plugins, base: './', vitest config
tsconfig.json
package.json
src/
├── main.tsx              # mount; hash route on load + hashchange: '#/r/…' → SharedRevealPage, else App
├── App.tsx               # load outcome → Recovery | Setup | Reveal
├── styles.css            # @import "tailwindcss"; @theme palette tokens; flip keyframes
├── copy.ts               # all user-facing strings (English)
├── domain/
│   ├── types.ts          # Event, Participant, ExclusionRule, Draw
│   ├── validation.ts     # field rules, uniqueness, rule validity
│   ├── random.ts         # cryptoRng, unbiased int, Fisher–Yates
│   ├── ids.ts            # UUID v4 from getRandomValues (no secure-context requirement)
│   └── draw.ts           # isFeasible (matching + Hall set), draw
├── storage/
│   ├── schema.ts         # StoredStateV2 type guards (SCHEMA_VERSION 2)
│   └── storage.ts        # load (outcomes), save, migrate (1 → 2 adds draw.sent), probe, storage-event subscribe
├── share/
│   ├── shareLink.ts      # encode/decode SharePayloadV1 (base64url)
│   ├── message.ts        # result message + mailto builder
│   └── locality.ts       # isLocalOnly
├── state/
│   ├── reducer.ts        # pure reducer: actions (incl. markViewed, markSent), lock rules, rule cascade (unit-tested)
│   └── useEventStore.ts  # React hook: reducer + persistence + cross-tab reload
└── ui/
    ├── SetupScreen.tsx   # event form, participant form/list, exclusions, draw button
    ├── RevealScreen.tsx  # name list, viewed and sent badges, share options (marks sent)
    ├── ManageEventPanel.tsx # post-draw: edit details/participants, read-only lists, reset, new event
    ├── SharedRevealPage.tsx
    ├── RecoveryScreen.tsx
    └── components/       # ConfirmDialog, RevealCard, CopyFallbackDialog, Toast, StorageBanner, ParticipantEditor
tests/
└── unit/
    ├── draw.test.ts
    ├── validation.test.ts
    ├── random.test.ts
    ├── reducer.test.ts
    ├── storage.test.ts
    ├── shareLink.test.ts
    ├── message.test.ts
    └── locality.test.ts
```

**Structure Decision**: Single static web project. Pure logic (`domain`, `storage`, `share`) is
kept free of React so it can be unit-tested in Node; `state` and `ui` depend on it, never the
reverse.

## Complexity Tracking

No constitution violations to justify.
