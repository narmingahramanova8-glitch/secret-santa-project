# Quickstart & Validation: Secret Santa Generator

How to run the app and prove each user story works. Contracts: [draw-api](./contracts/draw-api.md),
[share-link](./contracts/share-link.md), [storage-schema](./contracts/storage-schema.md).

## Prerequisites

- Node.js 22 or newer (24 LTS recommended) and npm.

## Commands

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest), must be all green
npm run build      # type-check + production build to dist/, must have no warnings
npm run preview    # serve dist/ locally
```

Opening `dist/index.html` directly from disk is not supported; use `npm run preview` or any
static host. To test on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the
printed network address.

## Validation walkthrough

Use a fresh browser profile or clear the `secret-santa:v1` key first. Record pass/fail per
section (T039).

### US1: Setup and draw

1. Enter event "Office Party", a date next week, budget "$25". Change the date to yesterday →
   gentle past-date warning; set it back.
2. Add Alex, Blair. The draw button is disabled with "Add at least 3 participants".
3. Add Casey, Dana (Dana with wishlist "Socks"). Try adding "alex " → refused as duplicate.
4. Add "Erin" with a typo "Ern", then Edit → "Erin". Remove Erin.
5. (Cap check, optional) Paste-add participants until 50 → the 51st is refused.
6. Start a timer, run the draw → success screen, no names paired on screen (SC-001 for a
   first-time user from step 1).
7. Refresh → reveal screen restored with the same participants.

### US2: Pass-and-play

1. Check the browser tab title and page: only names, no recipients.
2. Tap "Alex" → "Are you sure you are Alex?" → Cancel → nothing shown.
3. Start a timer, tap "Alex" → Confirm → card flips to show recipient, $25, the date, and
   wishlist (or "No wishlist notes yet") → "Hide & Next Person" → stop timer (SC-003 < 20 s).
4. Reveal again, refresh while the card is open → back to the list, nothing revealed.
5. Alex shows a "viewed" tick; reveal Alex again → allowed (FR-024).
6. With OS "reduce motion" on, the reveal fades instead of flipping.

### US3: Exclusions

1. "Start new event" (confirm), add Alex, Blair, Casey, turn on exclusions, add Alex ✕ Blair.
2. Draw → error naming Alex and Blair; nothing saved (refresh shows setup, not reveal).
3. Turn exclusions off → draw is allowed (rules kept but ignored); reset the draw, turn them
   back on.
4. Add Dana and draw → success. Reveal Alex and Blair: neither drew the other.
5. Try adding Alex ✕ Alex and a duplicate Blair ✕ Alex → both refused.

### US4: Remote sharing

1. On `localhost`, open Casey's share options → "Copy link" and "Email" disabled with the
   "online at a public address" explanation; "Copy message" asks "This copies Casey's secret…"
   → confirm → pasted text contains the full result and no link.
2. Run `npm run dev -- --host` and open the app at the LAN address over plain http. Draw. The app
   works (ids generate); "Copy link" for Casey either copies or shows the manual-copy field.
3. Open that link in another browser → "Shared on {today}" note → "I'm Casey" → confirm → only
   Casey's assignment; that browser has no `secret-santa:v1` key.
4. Paste the same link into the organizer's already-open tab → the stand-alone page appears
   without a manual reload; press Back to return.
5. In Manage event, give Dana an email; Dana's "Email" opens the mail app with subject and a
   link-only body (no recipient name).
6. Corrupt a link (delete characters) → "This link looks broken" page.
7. Sent markers (FR-023a): after step 2, Casey shows "✉ sent". Open Blair's "Copy message" and
   cancel → no marker; confirm → Blair shows "✉ sent". Dana's "Email" marks Dana. Close the
   share dialog without using anything for Alex → no marker. Refresh → markers stay. Edit
   Dana's wishlist and the budget → every marker stays.
8. Long link (FR-026b): give every participant a 500-character wishlist (a link carries its
   giver's recipient's wishlist) in a 3-byte script, e.g. `雪` × 500 (a Latin-only wishlist can't pass 2,000 characters: 500
   ASCII characters give a link of about 830). On the LAN address, open the share options of
   anyone with an email → "Email" stays enabled with the "This link is long…" warning.

### US5: Lifecycle

1. Open "Manage event" after a draw → participants and rules shown read-only, no pairings;
   add/remove and the exclusions switch are locked with an explanation.
2. Edit the budget, Dana's wishlist and Blair's name → name edit shows the "links you already
   sent" note; the next reveal shows the changes without a redraw.
3. Reset draw (confirm) → setup screen; participants editable. Draw again → viewed ticks and
   sent markers are gone.
4. Draw again, then "Start new event" (confirm) → empty setup.
5. In DevTools set `secret-santa:v1` to `{bad json` and reload → recovery screen → "Copy saved
   data" copies the raw text → "Start fresh" asks for confirmation → empty setup.
6. Set `schemaVersion` to 99 and reload → "newer version" screen; nothing is cleared until
   confirmed.
7. Open the app in two tabs, reveal in tab A, add a wishlist edit in tab B → tab A reloads and
   closes its open reveal.
8. Migration: with a drawn event, set `secret-santa:v1` to the same document with
   `"schemaVersion": 1` and no `draw.sent`, then reload → the reveal screen loads with no sent
   markers and nothing revealed; after any change the stored document has `"schemaVersion": 2`
   and `"sent": [...]`.

### Automated checks

`npm test` must cover every guarantee in [contracts/draw-api.md](./contracts/draw-api.md),
round-trip/malformed/maximum-size cases for the share link, every load outcome in the storage
schema (including the 1 → 2 migration with and without a draw, and invalid `sent` values), and
the reducer's lock and cascade rules (including `markSent`: idempotent, ignored without a draw
or for unknown ids, untouched by edits, cleared by reset and new event).

### Phone check (FR-017)

On a mid-range phone, draw 50 participants with ~20 exclusion rules; the result appears in under
a second.
