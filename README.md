# Secret Santa 🎄

Draw names for a gift exchange and reveal them one person at a time. The app runs entirely in your
browser: there are no accounts and no server, and nothing is tracked.

- Set up an event (name, date, budget) and add 3–50 people, with optional emails and wishlists.
- Optional exclusion rules ("Alex and Blair must not draw each other").
- A draw that never assigns anyone to themselves and always respects the rules. If the rules make
  a draw impossible, it says so and names the people who are stuck.
- **Pass-and-play reveal**: pass the device around; each person taps their own name, confirms,
  and sees their match with a card-flip animation, then presses "Hide & Next Person".
- **Remote people**: each person gets a secret link that opens a reveal page just for them. An
  email button sends only that link, and "Copy message" copies the full result as text behind a
  confirmation.
- Everything is saved in this browser, so refreshing the page loses nothing.

## Run it locally

You need Node.js 22 or newer (24 LTS recommended).

```bash
npm install
npm run dev
```

Open http://localhost:5173.

Other commands:

```bash
npm test          # unit tests (draw algorithm, validation, storage, links)
npm run build     # type-check and production build into dist/
npm run preview   # serve the built app from dist/
```

To try it on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the network address
it prints.

`dist/index.html` can't be opened straight from disk, because browsers block module scripts over
`file://`. Use `npm run preview` or any static host instead.

## Secret links need a public address

A secret link points back at wherever the app is running. While it runs on `localhost`, links only
open on your own computer, so the app disables "Copy link" and "Email" and explains why.
"Copy message" still works. To send real links, put the contents of `dist/` on any static host
(GitHub Pages, Netlify, Cloudflare Pages, Vercel and so on). The build uses relative paths, so a
sub-folder works too.

Links keep their data after the `#`, which browsers never send to a server. They are encoded, not
encrypted: they stop accidental spoilers, not a determined snoop.

## How it's built

React 19, TypeScript, Vite and Tailwind CSS v4. The project was planned with
[Spec Kit](https://github.com/github/spec-kit); the spec, plan, contracts and tasks are in
[`specs/001-secret-santa-generator/`](specs/001-secret-santa-generator/).

| Folder | What's in it |
|--------|--------------|
| `src/domain/` | Draw algorithm, validation, secure randomness, ids (pure, unit-tested) |
| `src/storage/` | Versioned localStorage document, validation, migration, recovery |
| `src/share/` | Secret-link encoding, result message, email link, local-only detection |
| `src/state/` | Pure reducer (locks, cascades) and the React hook that persists it |
| `src/ui/` | Screens: setup, reveal, manage event, shared reveal page, recovery |
| `tests/unit/` | Vitest suites |

**The draw**: the app first checks with bipartite matching whether any valid assignment exists,
so "impossible" is never reported wrongly. It then shuffles with `crypto.getRandomValues` and
keeps the first valid result, which makes every valid assignment equally likely. For very
constrained groups it falls back to a randomised matching. The tests check it against brute-force
search for every group size up to 7.

**Design tokens** (in `src/styles.css`): pine, evergreen, berry (red), cream and gold. Every text
and background pair is at least 4.5:1 contrast. With reduced motion turned on, the card flip
becomes a fade.
