# Contract: Secret Link & Result Message

Covers FR-026 – FR-026e, FR-027, FR-028. Research: R6, R7, R8.

## Secret link

```text
<base>#/r/<payload>

base    = location.origin + location.pathname of the organizer's app (no query string)
payload = base64url( UTF-8( JSON(SharePayloadV1) ) )   — no padding, alphabet [A-Za-z0-9_-]
```

```ts
type SharePayloadV1 = {
  v: 1;            // payload version; unknown versions → "This link is from a newer version"
  e: string;       // event name
  d: string | null;// exchange date, YYYY-MM-DD
  b: string;       // budget ("" when not set)
  g: string;       // giver name (the person who opens the link)
  r: string;       // recipient name
  w: string;       // recipient wishlist ("" when empty)
  t: string;       // share date, YYYY-MM-DD (local) — FR-026d
};
```

Rules:

- The payload MUST NOT contain any other participant, assignment, email or id (FR-027).
- Nothing personal goes in the query string (Principle III); everything is after `#`.
- `encode(decode(x))` round-trips exactly, including emoji and non-Latin scripts.
- `decode` of malformed input (bad base64, bad JSON, missing/extra-typed fields, field longer
  than the data-model limits) returns a typed error, never throws to the UI. The page then shows
  "This link looks broken. Ask your organizer for a new one."

Size: typical payloads produce links under 1,000 characters. The worst case (every field at its
limit and written entirely in 4-byte emoji) is about 3,600 characters; modern browsers and chat
apps accept that. If a link exceeds 2,000 characters, the "Email" action warns that some mail
apps may cut it and suggests "Copy link" instead.

## Stand-alone reveal page (route `#/r/<payload>`)

Routing listens to `hashchange` as well as the initial load, so pasting a link into an open app
tab shows this page (FR-026e).

1. Shows the event name, "A Secret Santa assignment is waiting for **{g}**", and "Shared on {t}.
   If your organizer redrew since then, ask for a new link." (FR-026d)
2. Button "I'm {g}" opens the confirmation dialog "Are you sure you are {g}?" (FR-019).
3. On confirm: same reveal card as pass-and-play — recipient `r`, budget `b`, date `d`,
   wishlist `w` or "No wishlist notes yet" (FR-020).
4. "Hide" returns to step 1. Refresh returns to step 1 (FR-022).
5. The page MUST NOT read, write or display the organizer storage key (FR-026a).

## Result message ("Copy message")

Plain text, built from the same fields. Empty fields drop their line. The button first shows
the confirmation "This copies {g}'s secret. Don't read it. Continue?" (FR-026).

```text
🎅 Secret Santa: {e}

Hi {g}! You're the Secret Santa for… {r}!
Budget: {b}
Gift exchange: {d formatted as e.g. "Sat, 20 Dec 2026"}
{r}'s wishlist: {w}

Open your reveal: {link}        ← omitted when the app is local-only (FR-026c)
Keep it secret! 🤫
```

## Copy link action

Copies only the secret link. No confirmation (the link text does not show the result).
Disabled when local-only, with the explanation "Secret links only work when the app is online at
a public address" (FR-026c).

## Email action (FR-026b)

```text
mailto:{email}?subject={encodeURIComponent("Your Secret Santa for " + e)}
             &body={encodeURIComponent("Hi " + g + "! Open your Secret Santa reveal: " + link)}
```

- The body contains only a greeting and the link, never the recipient or wishlist.
- Only offered when the participant has an email; disabled when local-only (FR-026c).

## Local-only detection (FR-026c)

`isLocalOnly(location)` is true when protocol is `file:` or hostname is `localhost`,
`127.0.0.1`, `[::1]`, `0.0.0.0`, or ends with `.localhost`. (`.local` mDNS names are reachable
on the same network, so they are not local-only.)
