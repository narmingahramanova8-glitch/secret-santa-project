# Contract: Links

All links are `<appBase>#/<kind>/...`. Everything after `#` stays in the browser (research R5).
`<appBase>` is the page address without its hash (existing `appBase()`).

| Link | Format | Who gets it | Opening it |
|------|--------|-------------|------------|
| Group | `#/e/<eventId>` | Everyone (chat) | Device with a claim or organizer access for the event → its event screen. Otherwise → the join view (pick your name). |
| Personal | `#/p/<eventId>/<participantToken>` | One participant (shown after claiming; or sent by the organizer after a reset) | Stores the token on the device after `getMe` succeeds, then replaces the address with `#/e/<eventId>`. A refused token → "This personal link no longer works; ask the organizer." |
| Organizer | `#/o/<eventId>/<organizerToken>` | Organizer only | Stores organizer access after `getOrganizer` succeeds, then replaces the address with `#/e/<eventId>`. |
| Home | `#/` or empty | — | "My events", or event creation when the device remembers none. |
| New | `#/new` | — | Event creation, from "New event" or a gone/broken link page. |
| Old (001) | `#/r/<payload>` | — | "This link is from an older version of the app" page; the payload is not decoded or shown. |

## Rules

- `eventId` and tokens: exactly 22 characters of `[A-Za-z0-9_-]` (128 bits, base64url, from
  `crypto.getRandomValues`). Anything else is treated as a broken link.
- No link ever contains a name, a wishlist or a match (FR-014, FR-052).
- The announce message (`src/share/announce.ts`, FR-035) contains the event name, the group link and
  fixed text only.
- Copy and Share are disabled with an explanation when `isLocalOnly` says other phones cannot
  open the address (existing 001 behaviour, kept).
