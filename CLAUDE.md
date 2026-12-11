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
- Feature 004 (online draw, on `004-online-draw`) replaced pass-and-play and the per-person
  payload links with a group link, name claims on each person's own phone, wishlists and a
  server-side draw. Its plan and contracts (RPC API, links, device storage) are in
  `specs/004-online-draw/`. Not deployed yet: deploying needs the owner's Vercel and Upstash.

## Architecture

Stack: React 19, TypeScript, Vite, Tailwind CSS v4 (CSS-first: tokens and custom classes via
`@theme`/`@utility` in `src/styles.css`, no `tailwind.config`), Vitest (node environment).

Layering, strictly one-way: `src/ui` → `src/state` → `src/domain`, `src/storage`, `src/share`.
Everything except `src/ui` and the React hooks in `src/state` (`device.tsx`, `usePolling.ts`) is pure and unit-tested; change it
test-first.

- **Routing** (`src/main.tsx`, `src/share/links.ts`): hash-based, `parseRoute` → home (`#/`, "My
  events"), new (`#/new`), group (`#/e/<id>`), personal (`#/p/<id>/<token>`), organizer
  (`#/o/<id>/<token>`), old (`#/r/…`, feature 001 links) or broken. Personal and organizer links
  are stored on the device by `TokenIntake`, then the address is replaced with `#/e/<id>`.
  `Root` also owns the intro (feature 002): `IntroScreen` is an overlay on every page load and
  from the footer's "Watch the intro again"; the page under it stays mounted but `inert`. The
  clip's drawn "Start the game" pill is the Start button, placed with `src/ui/introGeometry.ts`.
- **Screens** (`src/ui/`): `HomeScreen`, `CreateEventScreen`, `EventScreen` (tabs "Organize" /
  "My match" when the device holds both roles), `OrganizeView`, `JoinView` (pick your name),
  `MyMatchView` (reveal and own wishlist), `GoneScreen`, `RecoveryScreen`.
- **Server** (`api/rpc.ts` → `server/`): one POST-only RPC endpoint, `{ action, ...params }`.
  `server/handler.ts` parses, rate-limits (`rateLimit.ts`), authorizes by token hash, runs a pure
  operation from `ops.ts` over one `EventDoc` (`eventDoc.ts`) and writes it back with
  compare-and-set (up to 3 tries, then `busy`). `views.ts` is the privacy boundary: each caller
  gets only what they may see. Stores (`server/store/`): `memoryStore` for dev, preview and
  tests; `upstashStore` (Redis REST over fetch) in production, configured by
  `KV_REST_API_URL`/`KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`.
  `npm run dev`/`preview` serve the same handler at `/api/rpc` (plugin in `vite.config.ts`,
  loading `server/devPlugin.ts` at run time so the config imports no server code).
- **Client** (`src/net/api.ts`, `src/state/`): typed `api.call(action, params)` (network failure
  → `offline`, `busy` retried once); `usePolling` re-reads every 15 s while visible
  (`pollSchedule.ts`); `device.tsx` holds what this device remembers.
- **Draw** (`src/domain/draw.ts`, run on the server): bipartite matching decides feasibility
  exactly, then a `crypto.getRandomValues` shuffle keeps the first valid assignment, with a
  randomised matching fallback. `Rng` is injectable (`makeSeededRng`) for deterministic tests.
- **Device storage** (`src/storage/`): one versioned key `secret-santa:v1`, schema 3
  `{ events: DeviceEvent[], legacy }` (tokens per event, newest first, at most 100). Migration
  2 → 3 moves the old device-only event into `legacy` for import. Changing the stored shape
  means bumping the version and adding a migration. Server documents have their own
  `schemaVersion`.

## Design system (`src/styles.css`)

- Colours and fonts are `@theme` tokens; components are `@utility` classes (`card`, `panel`,
  `field`, `notice`, `btn-*`). Use them instead of one-off classes.
- Radius scale: 8px list rows, 12px fields and notices, 16px cards and dialogs, full pills for
  buttons, chips and tabs.
- Corner smoothing: every surface except buttons and pills uses Figma's 80% corner smoothing.
  `smooth-corners` takes the radius from `--corner` and uses CSS `corner-shape` where it exists
  (radius × `--corner-fit`, `superellipse(--corner-k)`; the 1.51 / 1.70 defaults trace 80%).
  `smooth-surface` adds the Safari/Firefox fallback: a 9-slice SVG drawn with `border-image`
  (`--surface-art`, corner size `--corner-span`). Give a surface its fill with `--surface-fill`,
  never `background-color`, or the fallback loses the cascade. Figma lowers the smoothing on short
  boxes (the corner, (1 + s) × radius, must fit in half the short side): the one-line notice uses 50%.
- The fallback images bake in colours and radii: after changing a surface colour, radius or
  smoothing, update `SURFACES` in `scripts/squircle-corners.mjs`, run
  `node scripts/squircle-corners.mjs`, and set `--corner-span` to the footprint it prints. A new
  colour variant needs its own image and utility (see `card-gift`, `card-alert`).
- Fields (`input`, `textarea`, `select`): 48px tall, 12px side padding, `appearance: none` (iOS
  Safari otherwise overlaps the date field and centres nothing). Wrap a `select.field` in
  `select-wrap`, which draws its arrow.
- Focus: buttons show no outline; keyboard focus underlines the label instead (WCAG 2.4.7). Every
  other focusable element keeps the 3px evergreen outline.

## Invariants to preserve

- Never show more than one participant's assignment on screen, in `document.title`, or in any
  shared item (link, copied message). Only `revealMatch` returns a match, and only the caller's
  own; no response ever carries the pairing list, token hashes or someone else's wishlist
  (tested in `tests/unit/server/handler.auth.test.ts`).
- Ids and tokens travel in the request body or the URL fragment, never in a query string; the
  server stores tokens only as SHA-256 hashes and never logs bodies.
- All user-facing strings go in `src/copy.ts` (English).
- Don't use `crypto.randomUUID` or other secure-context-only APIs without a fallback: the app
  must work over plain `http://` on a LAN address (see `src/domain/ids.ts`, `newSecret`).
- Every relative import reachable from `api/rpc.ts` (all of `server/`, and the `src/domain`,
  `src/copy.ts`, `src/share/links.ts` files it uses) ends in `.js`: Vercel runs the function as
  native Node ESM, and one extensionless import makes it fail to load. Guarded by
  `tests/unit/server/esmImports.test.ts`.
- Vite `base` is `"./"` so the build works from any sub-folder; keep asset paths relative.
- Every destructive action (change people or rules after the draw, reset a claim, delete the
  event, forget it on a device) asks for confirmation; after the draw the server refuses such
  changes with `confirm-required` until the request says `confirm: true`.
