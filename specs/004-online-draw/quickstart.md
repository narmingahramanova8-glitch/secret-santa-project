# Quickstart: Online Draw (004)

How to run, test and walk through the feature. Details live in
[contracts/rpc-api.md](./contracts/rpc-api.md), [contracts/links.md](./contracts/links.md),
[contracts/device-storage.md](./contracts/device-storage.md) and
[data-model.md](./data-model.md).

## Prerequisites

- Node.js 22 or newer.
- For the multi-device walkthrough: two or three phones on the same network as the computer,
  or separate browser profiles (each profile is a separate "device").
- For deployment only: a Vercel account (Hobby) and an Upstash Redis database connected from
  the Vercel Marketplace.

## Run locally (no account needed)

```bash
npm install
npm run dev -- --host
```

`/api/rpc` is served by the Vite plugin with an in-memory store (research R10): data is lost
when the server restarts. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or the
`KV_REST_API_*` pair) in `.env.local` to use a real database instead.

Local LAN testing runs over plain `http://`; that is for development only, and the deployed app
is served over HTTPS by Vercel (constitution III).

Note: links copied from `localhost` cannot be opened on other phones; open the app on the
computer through its LAN address (the "Network" URL Vite prints) before sharing.

## Automated checks

```bash
npm test
npm run build
```

Expected: all suites pass, including `ops`, `views`, `handler` (authorization matrix and the
privacy invariants in rpc-api.md), `memoryStore`, `upstashStore` (fake fetch), `links`,
`storage` (migration 2 → 3) and the existing `draw` property tests; the build has no warnings.

## Walkthrough (one pass per story; keep a screenshot of each numbered result)

Devices: **O** (organizer, also a participant), **A**, **B**, **C**.

1. **Create (US1)**: On O, New event → name "Office Party", names O-name, Ana, Ben, Cem →
   Create. Result: group link and organizer link are shown; "My events" lists the event as
   organizer.
2. **Join (US2)**: Open the group link on A, pick "Ana", confirm. On B, open the group link:
   "Ana" shows joined and cannot be picked. Pick "Ben" on B. On C and on O (group link), claim
   "Cem" and O-name. Result: A reopening the link goes straight to Ana's page; O shows tabs
   "Organize" and "My match", opening on "Organize".
3. **Race (FR-012)**: Before step 2's last claim, have two devices confirm the same free name
   at once. Result: one succeeds, the other sees "This name was just taken".
4. **Wishlist (US4)**: On B, add two items (one with a link). Result: saved; the organizer view
   shows Ben "has wishlist" and no items.
5. **Draw (US3)**: Before all four joined, Draw is disabled and says how many are free. After,
   press Draw. Result within 30 s on every open device: "Reveal my match" appears; each reveal
   shows one different recipient, never oneself; whoever drew Ben sees his two items. The
   organizer view shows "seen" flags only. Copy the announce message: it has the group link and
   no names of pairs.
6. **Hide**: Press Hide on A. Result: nothing about the match remains; the page title never
   showed it.
7. **Reset after draw (FR-015)**: In Organize, reset Cem. Result: Cem's device loses access;
   the group page does not offer "Cem"; the organizer gets a new personal link. Open it on
   another device: Cem's page with the same match.
8. **Change after draw (US5)**: Add "Dan" → confirm. Result: draw cancelled, Dan free on the
   group page; after Dan joins, Draw again. Remove Dan → confirm. Result: immediate redraw,
   every device closes an open reveal and shows the new round.
9. **Delete**: Delete the event, confirm. Result: group, personal and organizer links all show
   "This event no longer exists"; "My events" marks it gone and lets the device forget it.
10. **Old data (FR-061)**: In a profile that still has a 001 event, open the app. Result:
    one-time card offers to start an online event from it or discard it (with confirmation).
11. **Offline (FR-070)**: Stop the dev server, press Save on a wishlist. Result: plain-language
    error with Retry; after restarting and retrying, the item is saved once.
12. **Accessibility**: Repeat steps 2 and 5 with keyboard only and with VoiceOver/TalkBack, and
    once with reduced motion on.

## Deploy (Vercel)

- **D1**: Import the repository in Vercel (framework preset "Other" or Vite; build
  `npm run build`, output `dist`). `api/rpc.ts` becomes the only function.
- **D2**: Add Upstash Redis from the Marketplace and connect it to the project. Check the
  injected variable names under Settings → Environment Variables (research R2) and add
  `RATE_LIMIT_SALT` (a random string).
- **D3**: Open the deployment, run steps 1, 2 and 5 on real phones, and confirm in the Upstash
  console that the event key has a TTL (FR-050).
