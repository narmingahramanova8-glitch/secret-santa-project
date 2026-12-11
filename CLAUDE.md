# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Secret Santa Generator: a static, browser-only single-page app (no backend, no accounts) for
drawing names and revealing them one person at a time, either pass-and-play on one device or
through per-person secret links.

## Git workflow: one branch per feature

- **Every new feature gets its own branch before any file changes.** Never commit feature work
  directly on `main`. Small fixes to an existing feature go on that feature's branch if it is
  still open.
- Branch names follow Spec Kit's sequential convention `NNN-short-slug` (config in
  `.specify/extensions/git/git-config.yml`): `001-secret-santa-generator` was the first, so the
  next is `002-…`. Create it with the `/speckit-git-feature` skill, or by hand:
  `git switch main && git pull && git switch -c 002-short-slug`.
- The matching spec folder uses the same name: `specs/NNN-short-slug/`.
- `origin` is the owner's own repo (`narmingahramanova8-glitch/secret-santa-project`). Push the
  feature branch there (`git push -u origin <branch>`) and merge into `main` via a pull request;
  don't merge or push to `main` unless asked.

## Commands

Node.js 22 or newer.

```bash
npm install                                  # or npm ci
npm run dev                                  # Vite dev server on http://localhost:5173
npm test                                     # all Vitest suites (tests/unit/**/*.test.ts)
npx vitest run tests/unit/draw.test.ts       # one test file
npx vitest run -t "impossible"               # tests whose name matches
npm run build                                # tsc -b + vite build into dist/; must stay warning-free
npm run preview                              # serve dist/ (dist/index.html won't work over file://)
```

There is no linter; `tsc -b` (part of `npm run build`) is the type gate. `npm run dev -- --host`
exposes the dev server to phones on the same network.

## Process and governance

- `.specify/memory/constitution.md` overrides other practices. Key rules: surprise is sacred,
  a correct draw or no draw (exact feasibility check), private by design with at most a minimal
  backend (2.0.0: no accounts or tracking, auto-deleted data, nobody can fetch all pairings),
  tested core logic, WCAG AA and reduced motion, confirmation for destructive actions, and no feature beyond
  the approved spec (YAGNI).
- Features follow Spec Kit: specify → clarify → plan → tasks → analyze → implement (the
  `speckit-*` skills). Don't implement while the spec has `[NEEDS CLARIFICATION]` markers.
- Done means: build has no warnings, all tests pass, and the story's acceptance scenarios were
  walked through once with proof (a screenshot or test output).
- Feature 001's spec, plan, data model and contracts (draw API, share-link format, storage
  schema) are in `specs/001-secret-santa-generator/`; feature 002 (intro screen) is in
  `specs/002-intro-screen/`. Read the relevant contract before changing those modules.
- Feature 004 (online draw, in progress on `004-online-draw`) replaces pass-and-play and the
  per-person payload links with a group link, name claims on each person's own phone, wishlists
  and a server-side draw (one Vercel Function `api/rpc.ts` + Upstash Redis). Its plan and
  contracts are in `specs/004-online-draw/`; the Architecture section below still describes the
  device-only app until 004 is implemented.

## Architecture

Stack: React 19, TypeScript, Vite, Tailwind CSS v4 (CSS-first: tokens and custom classes via
`@theme`/`@utility` in `src/styles.css`, no `tailwind.config`), Vitest (node environment).

Layering, strictly one-way: `src/ui` → `src/state` → `src/domain`, `src/storage`, `src/share`.
Everything except `src/ui` and `src/state/useEventStore.ts` is pure and unit-tested; change it
test-first.

- **Routing** (`src/main.tsx`): hash-based. A `#/r/<payload>` hash renders
  `SharedRevealPage` (a single recipient's reveal, decoded from the link); anything else renders
  the organizer `App`. `Root` also owns the intro (feature 002): `IntroScreen` is an overlay
  shown on every page load and from the footer's "Watch the intro again" (it stores nothing),
  and the page under it stays mounted but `inert`, so a replay loses no state. The clip's drawn "Start the
  game" pill is the Start button: an invisible button placed with `src/ui/introGeometry.ts`.
- **Organizer boot** (`src/App.tsx`): `load()` from localStorage returns
  `ok | empty | corrupt | future | unavailable`. `corrupt`/`future` show `RecoveryScreen`;
  otherwise `EventApp` shows `SetupScreen` until a draw exists, then `RevealScreen`.
- **State** (`src/state/reducer.ts`): one pure reducer over `AppState`
  (`src/domain/types.ts`), which handles locks and cascades (for example editing people after
  a draw). `useEventStore` saves after every change, reloads when another tab saves (and bumps
  `syncTick` so open reveals close), and reports save failures.
- **Draw** (`src/domain/draw.ts`): bipartite matching first decides feasibility exactly, then a
  `crypto.getRandomValues` shuffle keeps the first valid assignment, with a randomised matching
  fallback for very constrained groups. `Rng` is injectable (`makeSeededRng`) so tests are
  deterministic; tests compare against brute force for groups up to 7.
- **Storage** (`src/storage/`): a single versioned key `secret-santa:v1`. `SCHEMA_VERSION` and
  `migrations` live in `schema.ts`/`storage.ts`. Changing the stored shape means bumping the
  version and adding a migration, never silently reshaping the data.
- **Share** (`src/share/`): the per-person payload is encoded into the URL fragment, never the
  query string. Links on `localhost`/`file:` are flagged by `isLocalOnly`, and the UI then
  disables Copy link and Email.

## Invariants to preserve

- Never show more than one participant's assignment on screen, in `document.title`, or in any
  shared item (link, email, copied message).
- All user-facing strings go in `src/copy.ts` (English).
- Don't use `crypto.randomUUID` or other secure-context-only APIs without a fallback: the app
  must work over plain `http://` on a LAN address (see `src/domain/ids.ts`).
- Vite `base` is `"./"` so the build works from any sub-folder; keep asset paths relative.
- Every destructive action (remove a person after the draw, reset the draw, start a new event)
  asks for confirmation.
