# Implementation Plan: Online Draw (each person on their own phone)

**Branch**: `004-online-draw` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-online-draw/spec.md`

## Summary

Turn the device-only app into a small online one. The organizer creates an event that is saved
on a minimal backend and gets a group link and a private organizer link. Each participant opens
the group link on their own phone, claims their name (the device keeps a secret token) and
writes a wishlist. Once every name is claimed the organizer draws; the server runs the existing
tested draw once, and each device can fetch only its own match and that person's wishlist.

Technically: the React/Vite app stays a static SPA; one Vercel Function (`api/rpc.ts`) serves a
POST-only RPC API whose logic lives in pure, unit-tested operations over one JSON document per
event; Upstash Redis (via the Vercel Marketplace, over REST) stores those documents with
automatic expiry and compare-and-set writes. Secrets are client-generated 128-bit tokens,
hashed on the server, carried in URL fragments and POST bodies only. Pass-and-play and
per-person payload links are removed.

## Technical Context

**Language/Version**: TypeScript 5.9 (strict) for browser and server; Node.js 22+ on Vercel and
locally

**Primary Dependencies**: Existing React 19, Vite, Tailwind v4, Vitest. No new runtime
dependency: Upstash is called with `fetch` (research R2), the function uses Web
`Request`/`Response` (R1).

**Storage**: Server: Upstash Redis, one key `ss:event:<eventId>` per event (see
[data-model.md](./data-model.md)), plus short-lived rate-limit keys. Device: localStorage key
`secret-santa:v1` at schema version 3 (see
[contracts/device-storage.md](./contracts/device-storage.md)).

**Testing**: Vitest (node environment) for `src/domain`, `src/storage`, `src/share`, `server/`
(operations, handler authorization matrix, in-memory and Upstash stores with a fake `fetch`).
Manual multi-device walkthrough in [quickstart.md](./quickstart.md).

**Target Platform**: Browsers as before (current and previous Chrome, Edge, Firefox, Safari;
360 px and wider); server on Vercel Functions (Node.js runtime).

**Project Type**: Web application: static SPA plus one serverless API function.

**Performance Goals**: Changes visible on other open devices within 30 s (FR-071; 15 s polling);
draw result available to every participant within 30 s (SC-004); each API call answers in well
under a second for events up to 50 people.

**Constraints**: No accounts, analytics or third-party scripts; no personal data in URLs, query
strings or logs; secrets only in fragments and bodies; event data expires automatically
(FR-050); free tiers of Vercel Hobby and Upstash; runs locally with `npm run dev` and no account.

**Scale/Scope**: Events of 3–50 participants, up to 20 wishlist items each; tens of events at a
time; about 10 screens/views.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.* (Constitution 2.0.0)

| Principle | How this plan complies | Status |
|-----------|------------------------|--------|
| I. Surprise Is Sacred | The group page shows names and joined state only. `revealMatch` returns one recipient for the caller's own token; no action returns a pairing list; organizer actions return joined/wishlist/seen flags only (FR-032, contract tests). The match appears only after "Reveal my match", Hide clears it, and it never enters `document.title`, links or the announce message. | Pass |
| II. Correct Draw or No Draw | The server reuses `src/domain/draw.ts` unchanged (exact feasibility, secure RNG); draws are atomic under compare-and-set; impossible draws save nothing and report the most constrained names. | Pass |
| III. Private by Design, Minimal Backend | One function, one store, holding only event details, names, claims (hashed tokens), wishlists, exclusions and assignments. No accounts, analytics or trackers. Expiry by `EXPIREAT` plus organizer delete. Ids and tokens in fragments and POST bodies only; nothing logged but action and error code. HTTPS to the app's own `/api/rpc` only. | Pass |
| IV. Tested Core Logic | New pure modules (`server/ops`, link parsing, device storage migration, wishlist validation) are test-first. The handler is tested with an in-memory store, including an authorization matrix (every action × no/wrong/other/right token). The Upstash store is tested with a fake `fetch`. Every story has a walkthrough in quickstart. | Pass |
| V. Accessible & Responsive | New screens reuse the existing components and patterns (labelled controls, focus moves into dialogs and reveals, live-region errors), phone-first layouts from 360 px, reduced motion respected. Polling updates announce only meaningful changes (e.g. "The names have been drawn"). | Pass |
| VI. Festive, Not Fragile | Storybook look from 003 kept. Destructive actions (remove after draw, add after draw, change rules after draw, reset claim, delete event, forget event, discard old event) confirm. Device storage versioned with a 2 → 3 migration; server documents carry `schemaVersion`; unreachable server and missing events show clear recovery pages. | Pass |
| VII. Simplicity | No new runtime dependency; one function; one document per event; polling instead of sockets; pass-and-play and payload links removed. | Pass |

**Post-design re-check (after Phase 1)**: Pass. The contracts keep every secret in bodies or
fragments, the authorization table in [contracts/rpc-api.md](./contracts/rpc-api.md) gives each
action exactly one credential, and no response type contains more than one assignment.

## Project Structure

### Documentation (this feature)

```text
specs/004-online-draw/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R15
├── data-model.md        # Phase 1: server document, device memory, state transitions
├── quickstart.md        # Phase 1: run, test and multi-device walkthrough, deploy
├── contracts/
│   ├── rpc-api.md       # POST /api/rpc actions, auth, responses, errors
│   ├── links.md         # group, personal and organizer link formats
│   └── device-storage.md# localStorage schema v3 and the 2 → 3 migration
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks), not created here
```

### Source Code (repository root)

```text
api/
└── rpc.ts                  # Vercel Function entry: builds the store from env, calls server/handler

server/                     # Pure or injectable; imports src/domain only
├── handler.ts              # Request → action dispatch, body parsing, auth, error mapping
├── ops.ts                  # Pure operations over EventDoc (create, claim, reset, wishlist, draw, edit…)
├── views.ts                # EventDoc → public / participant / organizer views (the privacy boundary)
├── eventDoc.ts             # EventDoc type, schema check, expiry calculation
├── secrets.ts              # SHA-256 hashing and constant-time comparison
├── rateLimit.ts            # Fixed-window limits over the store
└── store/
    ├── store.ts            # Store interface (get, create-if-absent, compare-and-set, delete, incr)
    ├── memoryStore.ts      # Dev and tests
    └── upstashStore.ts     # REST over fetch (EVAL compare-and-set, SET NX EXAT, DEL)

src/
├── domain/                 # Existing; validation.ts gains wishlist rules; types.ts gains shared API types
├── net/
│   └── api.ts              # Typed client for /api/rpc with retry for idempotent calls
├── share/
│   ├── links.ts            # Build/parse #/e, #/p, #/o links; new secrets (getRandomValues)
│   ├── announce.ts         # Ready "names are drawn" message (no pairing)
│   └── locality.ts         # Kept: warn when sharing from localhost
├── storage/                # schema v3, migration 2 → 3, device-memory helpers
├── state/                  # Device memory hook; per-event polling hook (replaces the old reducer flow)
└── ui/
    ├── HomeScreen.tsx      # "My events" + New event; old-event import offer (FR-061)
    ├── CreateEventScreen.tsx  # Reuses EventDetailsForm, ParticipantEditor, exclusions UI
    ├── EventScreen.tsx     # Tabs "Organize" / "My match" when the device has both roles
    ├── JoinView.tsx        # Group page: pick your name, confirm
    ├── MyMatchView.tsx     # Wishlist editor, personal link, Reveal my match / Hide
    ├── OrganizeView.tsx    # Status list, links, announce message, edit, reset, draw, delete
    ├── GoneScreen.tsx      # Event deleted/expired, old #/r/ links
    └── (removed) RevealScreen.tsx, SharedRevealPage.tsx, SetupScreen.tsx flow

tests/unit/                 # Existing suites + ops, views, handler (auth matrix), stores, links,
                            # device storage migration, wishlist validation

vite.config.ts              # + dev/preview plugin mounting server/handler at /api/rpc (memory store)
tsconfig.node.json          # include api/ and server/
```

**Structure Decision**: One repository, one Vercel project. The SPA keeps its layering
(`src/ui` → `src/state` → `src/domain`, `src/storage`, `src/share`, `src/net`). Server code
lives beside it in `server/` (pure, tested) with a thin `api/rpc.ts` entry, and may import
`src/domain` but nothing else from `src/`. The browser never imports `server/`.

## Complexity Tracking

No constitution violations. The backend itself is permitted by Principle III (2.0.0); its single
function, single store and zero new dependencies are the smallest form that meets FR-010–FR-071.
