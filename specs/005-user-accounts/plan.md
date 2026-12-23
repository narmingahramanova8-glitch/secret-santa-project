# Implementation Plan: Accounts for Everyone (sign in with an email code)

**Branch**: `005-user-accounts` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-user-accounts/spec.md`

## Summary

Access moves from secrets in links to accounts. A person enters an email address, gets a 6-digit code
and is signed in; events and claimed names then belong to that account. The organizer and personal
links go away, a one-time invite link replaces them for resets after the draw, and events made with
004 move to an account the first time their owner signs in.

Technically: the same single function and the same Redis store. Two new documents (account, sign-in
code) join the event document, which goes to schema version 2. The session is an HttpOnly cookie. The
server stores no email address, only a keyed hash; the address itself lives in the person's own cookie.
Codes go out over SMTP through a replaceable mailer, by default Gmail. Locally the code is printed in
the terminal, so nothing needs an email account.

## Technical Context

**Language/Version**: TypeScript 5.9 (strict); Node.js 22+ on Vercel and locally

**Primary Dependencies**: React 19, Vite, Tailwind v4, Vitest as before. One new runtime dependency on
the server: `nodemailer` (MIT-0, no dependencies of its own; research R4), plus its types for
development. The browser bundle gets no new dependency.

**Storage**: Upstash Redis: `ss:event:<id>` (schema 2), new `ss:account:<key>` and `ss:code:<key>`
([data-model.md](./data-model.md)). Device: `localStorage` key `secret-santa:v1` at schema version 4
([contracts/device-storage.md](./contracts/device-storage.md)) and one HttpOnly session cookie.

**Testing**: Vitest (node). A fake mailer gives tests the codes; the clock and randomness are injected.
Walkthrough in [quickstart.md](./quickstart.md).

**Target Platform**: Browsers as before; Vercel Functions, Node.js runtime (SMTP does not work on Edge)

**Project Type**: Web application: static SPA plus one serverless function

**Performance Goals**: Changes visible on other devices within 30 s (15 s polling, unchanged); the code
request answers as soon as the mail server has accepted the message, normally a few seconds

**Constraints**: At most 240 code emails a day, so that no rolling 24 hours exceed Gmail's limit of about
500 (R5); address, codes and session secrets never in URLs or logs; plain `http://` on the LAN keeps
working in development

**Scale/Scope**: Events of 3–50 people; up to 100 events per account; 5 new or changed screens

## Constitution Check

*GATE: checked before research and again after design.* (Constitution 3.0.0)

| Principle | How this plan complies | Status |
|-----------|------------------------|--------|
| I. Surprise Is Sacred | `revealMatch` finds the participant by the session's account and returns that one recipient. Invite links carry a random token only. A reset removes access on the next request, and signing out unmounts any open match. | Pass |
| II. Correct Draw or No Draw | `draw.ts` is unchanged. Draw still needs every name claimed; redraws include names waiting for an invite (FR-036). | Pass |
| III. Private by Design | The server keeps a keyed hash of the address, never the address (R2), session hashes and event ids. Codes are keyed hashes that expire in 10 minutes. The mailer receives the address and the code message only. Signed-out callers get an event's name and date. | Pass |
| IV. Tested Core Logic | Sign-in, sessions, account documents, event migration, moving roles and invites are pure or injectable, and written test-first. The authorization matrix covers every action × signed out / other account / participant / organizer. | Pass |
| V. Accessible & Responsive | New screens reuse the existing components; the code step moves focus to its field and announces errors. | Pass |
| VI. Festive, Not Fragile | Storybook look kept. Reset, delete event and delete account confirm. Event, account, code and device documents are versioned, with migrations 1 → 2 (event) and 3 → 4 (device). | Pass |
| VII. Simplicity | Same endpoint and store, one server dependency, no index keys, no scheduled jobs: Redis expiry deletes unused accounts. | Pass |

**After design**: Pass. No deviations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/005-user-accounts/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/rpc-api.md, links.md, device-storage.md, mail.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
api/rpc.ts                  # + mailer and AUTH_SECRET from the environment
server/
├── handler.ts              # parse → session → rate limit → authorize by role → run → save
├── signIn.ts               # NEW request and check codes (store + mailer)
├── session.ts              # NEW session cookie: read, write, clear
├── accountDoc.ts           # NEW account document: check, sessions, event list, expiry
├── accounts.ts             # NEW authenticate, touch, list events, delete account
├── ops.ts                  # by account instead of token; + adopt, acceptInvite, releaseAccount
├── eventDoc.ts             # schema 2 and the 1 → 2 migration
├── views.ts                # + signed-out view, waiting state
├── rateLimit.ts            # per account when signed in, per IP otherwise; code limits
├── secrets.ts              # + keyed hash (HMAC)
├── mail/mailer.ts          # NEW Mailer interface, message text, console mailer
├── mail/smtpMailer.ts      # NEW SMTP through nodemailer, configured by the environment
└── store/                  # + getMany (MGET)
src/
├── domain/api.ts, validation.ts   # new actions and codes; email and code checks
├── net/api.ts              # reports "signed-out" to one listener
├── share/links.ts          # + invite and account routes; old #/p and #/o still parse
├── storage/                # schema 4: leftover 004 access, the 001 event, the pending sign-in
├── state/account.tsx       # NEW who is signed in, their events, sign out; moves 004 access
└── ui/
    ├── SignInScreen.tsx    # NEW email step and code step
    ├── AccountScreen.tsx   # NEW address, sign out, delete account
    ├── InviteScreen.tsx    # NEW "Are you Ana?" from an invite link
    ├── OldLinkScreen.tsx   # replaces TokenIntake: moves the role from an old link
    ├── App, HomeScreen, CreateEventScreen, EventScreen, JoinView, MyMatchView, OrganizeView
    └── (removed) personal link, organizer link, "Forget"
tests/unit/                 # new: signIn, session, accountDoc, accounts, mail; the rest updated
```

**Structure Decision**: Unchanged layering: `src/ui` → `src/state` → `src/domain`, `src/storage`,
`src/share`, `src/net`; the server stays beside it and imports `src/domain`, `src/share/links.ts` and
`src/copy.ts` only. Every relative import under `server/` ends in `.js` (guarded by a test).

## Release order

The app is already deployed from `main`, so merging this branch releases it. Before merging, the owner
must set `AUTH_SECRET`, `SMTP_USER` and `SMTP_PASS` in Vercel ([contracts/mail.md](./contracts/mail.md));
without them nobody can sign in. Event documents are rewritten as schema 2 on their first change, and
the 004 version cannot read those, so going back after release would lose access to changed events.
