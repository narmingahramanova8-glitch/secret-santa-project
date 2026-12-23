# Quickstart: Accounts for Everyone (005)

## Run locally (no email account needed)

```bash
npm install
npm run dev -- --host
```

Codes are printed in the terminal: `[dev] sign-in code for ana@example.com: 123456`. Data is lost when the
server restarts, sessions included. Use one browser profile per person.

## Automated checks

```bash
npm test
npm run build
```

Expected: all suites pass and the build has no warnings.

## Walkthrough (keep a screenshot of each numbered result)

1. **Sign in (US1)**: enter an address, a wrong code, then the right one. Reload on the code step: still
   there. Reload after signing in: still signed in.
2. **Organize (US2)**: create "Office Party" with Ana, Ben, Cem. Only the group link is shown. In a second
   profile sign in with the same address: "My events" lists it.
3. **Join (US3)**: in other profiles open the group link signed out: name, date and sign-in, no names. Sign
   in, pick a name. Draw. Reveal on two devices with the same address: the same match.
4. **Reset (US4)**: before the draw, reset a name: it is free. After the draw, reset one: an invite link
   appears and the name shows "waiting". Open it with a new address: "Are you Ben?" → his page. Open it
   again: "no longer works".
5. **Account (US5)**: the account page shows the address. Delete an account that organizes an event: the
   confirmation names it, and its group link then says the event is gone.
6. **Old events (US6)**: with a browser that holds a 004 event, sign in: the roles appear in "My events".
7. **Keyboard and 360 px**: repeat step 1 with the keyboard only, and look at each new screen at 360 px.

## Release

See "Release order" in [plan.md](./plan.md) and the mailbox steps in [contracts/mail.md](./contracts/mail.md).
After release, sign in with a Gmail, an Outlook and an iCloud address and note how long the codes take
(SC-004).
