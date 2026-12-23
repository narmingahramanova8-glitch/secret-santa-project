# Research: Accounts for Everyone (005)

**Date**: 2026-12-23. Sources are named where a decision depends on them.

## R1. The session is an HttpOnly cookie, not `localStorage`

- **Decision**: Signing in sets one cookie: `HttpOnly; SameSite=Lax; Path=/; Max-Age=90 days`, and
  `Secure` in production. It is renewed at most once a day while used.
- **Rationale**: FR-006 promises 90 days. Safari deletes a site's script-writable storage, `localStorage`
  included, after 7 days of browser use without a visit, and WebKit advises HTTP-set `Secure; HttpOnly`
  cookies for authentication (webkit.org, "Full Third-Party Cookie Blocking and More" and "ITP 2.1").
  Scripts cannot read the cookie either.
- **Cross-site requests**: `SameSite=Lax` keeps the cookie off cross-site POSTs, and the handler accepts
  only `Content-Type: application/json`, which other origins cannot send without permission we never give.
- **Alternatives**: Token in `localStorage` and request body as in 004 (lost after a week on iPhones).

## R2. The server never stores an email address

- **Decision**: The account key is `HMAC-SHA256(AUTH_SECRET, "email:" + normalized address)`, cut to 128
  bits. The cookie holds a random session secret and the address. On each request the server recomputes
  the key from the address and checks the secret against the hashes in that account document.
- **Rationale**: The address is needed only to send a code, when the person has just typed it, and to
  show it back to them, when their cookie carries it. Not storing it makes SC-007 true by construction,
  and a leaked database names nobody. One key per account also needs no index and has no
  half-created state.
- **Consequence**: `AUTH_SECRET` must never change; a new one would orphan every account. It is therefore
  required, with no fallback to another variable.
- **Alternatives**: Storing the address (allowed by the constitution, but not needed); a random account id
  with an address index (two keys to keep in step).

## R3. The event document is the only truth about roles

- **Decision**: An event stores `ownerId` and each participant's `accountId`, a random id created with
  the account. The account document stores only a list of event ids, as a hint for "My events". It is
  written before the event changes and checked against each event when read.
- **Rationale**: Claims, resets and draws stay atomic in one document. A crash between the two writes
  leaves a hint too many, which the next read removes, never a role that cannot be found. Deleting an
  account and signing in again gives a new random id, so old roles cannot come back.

## R4. Sending mail: `nodemailer` over SMTP

- **Decision**: `nodemailer`, port 465 with TLS, one connection per message, 10 s timeouts. Host, port,
  user, password and sender come from the environment and default to Gmail.
- **Rationale**: Vercel blocks only port 25; 465 and 587 work from the Node.js runtime
  (vercel.com/kb/guide/serverless-functions-and-smtp). Correct SMTP by hand (TLS, authentication,
  encoding, header safety) is more risk than one dependency-free package. A later domain with a mail
  service such as Resend also speaks SMTP, so changing sender is configuration only (FR-009).
- **Must wait for the send**: a function may be paused after it answers, so the handler awaits the mail
  server before replying.
- **Alternatives**: Gmail's HTTP API (OAuth consent and refresh tokens); hand-written SMTP.

## R5. Limits on codes

| Limit | Value | Why |
|-------|-------|-----|
| Same address, next code | 60 s | FR-007; a retry inside it gets "already sent" and sends nothing |
| Same address | 5 an hour | FR-007 |
| Same IP, codes | 150 a day | A whole office shares one IP; one caller still cannot use up the day |
| Whole app, codes | 240 a day | Gmail allows about 500 in any rolling 24 hours (figure from a third-party guide). Counting by calendar window, two neighbouring days can fall into one rolling day, so half of it, rounded down |
| Wrong tries per code | 5 | FR-003 |

With 5 codes an hour and 5 tries each, guessing one address's code succeeds about once in 40,000 hours.

## R6. Request limits per account

- **Decision**: Signed-in requests count per account (300 in 10 minutes), signed-out ones per IP (600 in
  10 minutes). Creating and claiming count per account.
- **Rationale**: 004 counted everything per IP. An open page polls 40 times in 10 minutes, so eight people
  on one office network already reached the limit of 300, and 31 claims from one network hit the claim
  limit. Accounts make the fair key available.

## R7. Code storage and checking

- **Decision**: `HMAC-SHA256(AUTH_SECRET, "code:" + account key + ":" + code)`. Checking is a
  compare-and-set: a wrong try raises the counter, a right one marks the code used before the session is
  created.
- **Rationale**: A plain hash of 6 digits can be reversed in a moment. Compare-and-set makes the 5 tries
  and "works once" hold under simultaneous requests.

## R8. Deleting unused accounts

- **Decision**: The Redis expiry of an account is the later of 365 days after last use and the last end
  date among its events, refreshed at most once a day.
- **Known limit**: If an organizer moves an event's date more than a year past a participant's last visit,
  that participant's account can expire first. They sign in again and the organizer invites them.

## R9. Moving 004 events

- **Decision**: Event schema 1 is upgraded in memory on read and saved as 2 on the next change. The old
  token hashes stay until an account presents the token (`adopt`), then are removed.
- **Rationale**: No migration job, no downtime, and unmoved names still count as joined (FR-051, US6.3).

## R10. Signing in and returning

- **Decision**: The sign-in screen replaces the page content without changing the address, so signing in
  simply shows the page that was asked for. The pending address and time are kept on the device for the
  code's 10 minutes, which survives a reload.
