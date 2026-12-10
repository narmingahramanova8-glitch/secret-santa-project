# Research: Secret Santa Generator

Phase 0 decisions for [plan.md](./plan.md). Every Technical Context unknown is resolved here.

## R1. UI approach: React vs vanilla JavaScript

- **Decision**: React 19 + TypeScript, built with Vite.
- **Rationale**: The app has four distinct views (setup, reveal list, reveal card, stand-alone
  shared reveal), several dialogs, and state that must re-render consistently after every edit
  and persist on every change. A reducer plus components keeps this declarative and testable;
  vanilla DOM code would mean hand-written re-render logic for lists and locks. TypeScript
  catches shape errors in the persisted and shared payloads, which are the riskiest data.
- **Alternatives considered**: Vanilla JS (fewer dependencies, but more hand-rolled rendering and
  harder to keep the lock/viewed state consistent); Preact (smaller, but no real gain at this
  size and less familiar tooling); no-build single HTML with Tailwind Play CDN (Tailwind's CDN
  build is not meant for production and loads a third-party script, against Principle III).

## R2. Styling: Tailwind version and setup

- **Decision**: Tailwind CSS v4 via the official Vite plugin, palette defined as theme tokens in
  CSS (`@theme`): `evergreen` (deep green), `pine` (darker green), `berry` (warm red), `cream`,
  `gold`. One self-hosted display font via Fontsource; body text uses the system font stack.
- **Rationale**: v4 needs no config file and compiles at build time. Self-hosting the font avoids
  a third-party request (Principle III).
- **Alternatives considered**: Google Fonts CDN (third-party request); plain CSS (brief asks for
  Tailwind).
- **Contrast rule**: text colour pairs are fixed in the design tokens and each pair is checked
  for ≥ 4.5:1 (≥ 3:1 for large text and UI borders) during implementation. Gold is used for
  accents and large text on evergreen only, never for body text on cream.

## R3. Draw algorithm (FR-011 – FR-017)

- **Decision**: three stages over an "allowed" matrix where `allowed[g][r]` is true when
  `g ≠ r` and no active exclusion covers `{g, r}`.
  1. **Exact feasibility**: maximum bipartite matching (givers × recipients) with augmenting
     paths (Kuhn's algorithm, O(n³) worst case, trivial for n ≤ 50). If the matching is not
     perfect, the draw is impossible.
  2. **Uniform sampling**: rejection sampling — shuffle recipients with a Fisher–Yates shuffle
     driven by `crypto.getRandomValues` (unbiased integer generation by rejection), accept the
     first permutation where every pair is allowed. Up to 2,000 attempts. When it succeeds, the
     result is uniform over all valid assignments.
  3. **Fallback**: if sampling runs out of attempts (heavily constrained but feasible groups),
     run the matching again with givers and every adjacency list shuffled by the secure RNG.
     This always succeeds because stage 1 proved a perfect matching exists; it is random but
     not exactly uniform, which is acceptable for FR-016.
- **Diagnostics (FR-014)**: when stage 1 fails, take an unmatched giver and collect all givers
  reachable from it by alternating paths; that set violates Hall's condition (they have fewer
  allowed recipients than members). Report their names, e.g. "Alex and Blair don't have enough
  people they're allowed to draw. Try removing a rule or adding a participant." A person with
  zero allowed recipients is reported alone.
- **Rationale**: Stage 1 makes "impossible" exact (FR-015, Principle II). Stage 2 gives the
  fairest result in the common case; stage 3 bounds run time.
- **Alternatives considered**: plain randomized backtracking (exact, but exponential worst case
  on adversarial rule sets); "sort and shift by one" single cycle (not uniform and breaks with
  exclusions); `Math.random` (not a secure source, against Principle II).

## R4. Randomness source

- **Decision**: `crypto.getRandomValues` for shuffles and for ids (a small RFC 4122 v4
  generator in `src/domain/ids.ts`). `crypto.randomUUID` is not used because browsers expose it
  only on secure contexts (https or localhost), and the app must also run over plain http on a
  LAN address. The draw module receives the RNG as a parameter so tests can inject a seeded
  generator.
- **Rationale**: `getRandomValues` is available in every supported browser on any origin, and
  in Node for tests. `navigator.clipboard` is also secure-context only; R8's manual-copy
  fallback covers that case.

## R5. Persistence (FR-030, FR-034)

- **Decision**: one localStorage key `secret-santa:v1` holding a versioned JSON document (now
  schema version 2, see R12; see
  [contracts/storage-schema.md](./contracts/storage-schema.md)). Load path: read → parse →
  validate shape → migrate by `schemaVersion` → state. Any failure yields a typed error that the
  UI shows as a recovery screen ("Your saved event couldn't be read. Start fresh?") instead of
  crashing. Saves happen after every state change.
- **Availability check**: write-and-remove a probe key at startup; if it throws (private mode,
  quota, disabled), show a persistent banner that data will not survive a refresh and keep
  working in memory.
- **Multi-tab**: listen for the `storage` event and reload state from disk; last write wins.
- **Validation**: hand-written type guards (the schema is small); no schema library.
- **Alternatives considered**: IndexedDB (overkill); zod (extra dependency for ~40 lines of
  guards).

## R6. Secret link format (FR-026 – FR-028, FR-026a)

- **Decision**: link = `<app base URL>#/r/<payload>`, where payload is base64url(UTF-8(JSON))
  of a version-tagged object with only: event name, date, budget, giver name, recipient name,
  recipient wishlist (see [contracts/share-link.md](./contracts/share-link.md)). The app
  routes on the hash: `#/r/...` renders the stand-alone reveal page, which never reads or writes
  the organizer's storage.
- **Honesty about secrecy**: base64 is encoding, not encryption. The link protects against
  accidental spoilers (the result is not visible in the link text), not against someone who
  decodes it. This matches the spec's assumption. Encryption would need a key delivered
  separately, adding friction for no real gain in a family game.
- **Size**: fields total at most 660 characters plus a 10-character date. Plain text encodes
  to roughly 900–1,000 URL characters; the theoretical worst case (all 4-byte emoji) is about
  2,700 bytes, so roughly 3,600 base64url characters. Browsers and common chat apps accept
  this. Some mail apps cut `mailto:` URLs near 2,000 characters, so the Email action warns above
  that length (contracts/share-link.md).
- **Alternatives considered**: query string (sent to the server; violates Principle III);
  compression (adds a dependency; payload is already small); per-link encryption (above).

## R7. Local-only detection (FR-026c)

- **Decision**: treat the app as local when `location.protocol` is `file:` or the hostname is
  `localhost`, `127.0.0.1`, `[::1]`, `0.0.0.0`, or ends in `.localhost`. In that case "Copy
  link" and "Email" are disabled with an explanation, and "Copy message" omits the link.
- **Rationale**: Private LAN addresses (192.168.x.x) and `.local` mDNS names can work for
  people on the same Wi-Fi, so they are not treated as local.

## R8. Clipboard and email (FR-026, FR-026b, FR-029)

- **Decision**: `navigator.clipboard.writeText`; on rejection or absence (including insecure
  http origins), open a dialog with a
  read-only, pre-selected textarea and "Copy it manually" instructions. Email uses
  `mailto:<address>?subject=…&body=…` with `encodeURIComponent`, opened via a normal link so
  the browser hands it to the mail app.

## R9. Dialogs, focus and motion (FR-019, FR-035, FR-036)

- **Decision**: native `<dialog>` with `showModal()` for confirmations (built-in focus trap,
  Escape to close, inert background). Routing reads `location.hash` on load and on every
`hashchange`. After "Hide & Next Person", focus returns to the name list
  heading. Errors use an `aria-live="polite"` region. The reveal is a CSS 3D card flip
  (transform and opacity only); under `prefers-reduced-motion: reduce` it is a 150 ms fade.
- **Alternatives considered**: a headless UI library (extra dependency for two dialogs).

## R10. Testing

- **Decision**: Vitest for unit tests of the pure modules (draw, validation, storage, share link,
  message, local detection). Draw tests include a property test: 10,000 random groups (3–50
  people, random rule sets), each checked against FR-011–FR-013, and feasibility cross-checked
  against brute force for n ≤ 7. UI flows are verified by hand with the quickstart walkthrough
  (constitution IV).
- **Alternatives considered**: Playwright end-to-end tests (useful, but beyond the lean
  verification budget for v1; can be added later).

## R11. Delivery and hosting

- **Decision**: `npm run dev` for local use; `npm run build` produces a static `dist/` with a
  relative base path (`base: './'`) so it can be served from any static host or sub-path.
  Opening `dist/index.html` straight from disk is not supported (browsers block module scripts
  over `file:`); the quickstart says to use `npm run preview` instead.
- **Note**: secret links only work for other people once the app is hosted at a public address
  (any static host). Deployment is out of scope for this feature.

## R12. Sent markers (FR-023a, clarify session 2026-12-10)

- **Decision**: store sent markers as `draw.sent: Id[]`, next to `draw.viewed`. Keeping them
  inside `draw` means "Reset draw" (`draw = null`) and "Start new event" clear them with no
  extra code, and a fresh draw starts with `sent: []`. A new reducer action `markSent { id }`
  is idempotent and is ignored when there is no draw or the id is unknown, like `markViewed`.
  No other action touches `sent`: event and participant edits leave it alone (FR-023a forbids
  selective clearing because it would hint at who drew whom).
- **When a participant is marked**: the share dialog calls `onShared(id)` when "Copy link" is
  pressed (before the clipboard attempt, so the manual-copy fallback counts too), when the
  "Email" link is activated, and when "Copy message" is confirmed. Cancelling the "Copy message"
  confirmation and closing the dialog mark nothing. On a local-only origin "Copy link" and
  "Email" are disabled, so only a confirmed "Copy message" can mark.
- **Storage**: schema version 1 → 2. `draw.sent` is required in version 2; migration step 1
  adds `sent: []` to an existing draw and sets `schemaVersion: 2`. The localStorage key stays
  `secret-santa:v1`: it is a namespace, and renaming it would orphan every saved event (the
  version lives in `schemaVersion`). An older app build that opens a version-2 document shows
  the existing "newer version" recovery screen and deletes nothing.
- **Display**: a "✉ sent" badge after the "✓ viewed" badge on the name button, same badge
  style (already AA-checked), text inside the button so screen readers announce it.
- **Share payload**: unchanged. Links and messages do not carry markers, so
  [contracts/share-link.md](./contracts/share-link.md) needs no change.
- **Test impact**: the existing migration-order test in `tests/unit/storage.test.ts` overwrites
  and then deletes `migrations[1]` and `migrations[2]`; it must save and restore the real step 1
  instead of deleting it.
- **Alternatives considered**: a top-level `sent` list outside `draw` (needs extra clearing on
  reset and new event); an optional `sent` field in version 1 with a default (silently reshapes
  stored data, which the storage contract forbids); a timestamp per send (no requirement needs
  it, and it would grow the document for no visible benefit).

## R13. Spec-only alignments from clarify session 2026-12-10

- Reveal-card sharing: the spec now matches the code: share options exist only on the name
  list. No change.
- Long links: the spec now records the existing "Email" warning for links over 2,000
  characters (`LONG_LINK_CHARS`, `isLongLink`, `copy.emailLongLink`). No change; the
  2,000/2,001-character boundary is already covered in `tests/unit/message.test.ts`.
