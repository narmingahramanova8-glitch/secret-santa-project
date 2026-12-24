# Secret Santa 🎄

Draw names for a gift exchange online. Everyone finds out who they're buying for on their own phone, and
nobody, the organizer included, can see anyone else's match.

- **Sign in with your email**: no password, just a 6-digit code. Your events are there on every device you
  sign in on.
- **One group link**: set up an event (name, date, budget, 3–50 people) and send one link to the chat.
  Everyone opens it and picks their own name.
- **Exclusion rules** ("Alex and Blair must not draw each other"). If the rules make a draw impossible,
  the app says so and names the people who are stuck.
- **Private reveal**: each person opens their own match, with that person's wishlist and the budget.
- **Wrong person picked a name?** The organizer resets it. After the draw they get a one-time invite link
  for the right person.
- **Private by design**: an email address is used only to send sign-in codes. The app's database never
  holds it, and nobody else can see it. Events delete themselves 30 days after the exchange, and you can delete your
  account at any time.

## Run it locally

You need Node.js 22 or newer (24 LTS recommended). No email account or database is needed.

```bash
npm install
npm run dev
```

Open http://localhost:5173. Sign-in codes are printed in the terminal
(`[dev] sign-in code for ana@example.com: 123456`), and data lives in memory until the server stops.

Other commands:

```bash
npm test          # unit tests
npm run build     # type-check and production build into dist/
npm run preview   # serve the built app from dist/
```

To try it on phones on the same Wi-Fi, run `npm run dev -- --host` and open the network address it
prints. Links made on `localhost` only open on your own computer.

## Deploy

The app runs on Vercel: static files plus one function, `api/rpc.ts`, with an Upstash Redis database from
the Vercel Marketplace. Set these environment variables for Production:

| Variable | What it is |
|----------|------------|
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Added by the Upstash integration (`UPSTASH_REDIS_REST_URL` / `_TOKEN` also work) |
| `RATE_LIMIT_SALT` | Optional: a random text used to scramble visitors' IP addresses |
| `AUTH_SECRET` | A random text of at least 32 characters. Never change it: every account depends on it |
| `SMTP_USER`, `SMTP_PASS` | A Gmail address used only for this app, and its app password |

How to prepare the mailbox is in
[`specs/005-user-accounts/contracts/mail.md`](specs/005-user-accounts/contracts/mail.md).

## How it's built

React 19, TypeScript, Vite and Tailwind CSS v4. The project was planned with
[Spec Kit](https://github.com/github/spec-kit); specs, plans and contracts are in [`specs/`](specs/).

| Folder | What's in it |
|--------|--------------|
| `api/`, `server/` | The one server function: sign-in, accounts, event operations, what each caller may see |
| `src/domain/` | Draw algorithm, validation, secure randomness, ids (pure, unit-tested) |
| `src/net/`, `src/state/` | Calls to the server, who is signed in, polling |
| `src/storage/`, `src/share/` | What the browser remembers, and the links |
| `src/ui/` | Screens |
| `tests/unit/` | Vitest suites |

**The draw** runs on the server. It first checks with bipartite matching whether any valid assignment
exists, so "impossible" is never reported wrongly. It then shuffles with `crypto.getRandomValues` and
keeps the first valid result where no two people draw each other, which makes all of those equally likely.
For very constrained groups it falls back to randomised matchings and breaks up the mutual pairs; two
people draw each other only when the rules leave no other way. The tests check it against brute-force
search for group sizes up to 7.

**Accessibility**: every text and background pair is at least 4.5:1 contrast, everything works from the
keyboard, and with reduced motion turned on the card flip becomes a fade.
