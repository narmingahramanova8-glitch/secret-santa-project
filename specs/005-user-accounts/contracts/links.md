# Contract: Links, feature 005

| Link | Format | Opening it |
|------|--------|------------|
| Group | `#/e/<eventId>` | Signed out: event name, date and sign-in. Then the page for this account's role, or "Find your name". |
| Invite | `#/i/<eventId>/<token>` | Sign in, "Are you [Name]?", then `#/e/<eventId>`. A link that no longer works says so and leads to the group page. |
| Account | `#/account` | Address, sign out, delete account. |
| Home, new | `#/`, `#/new` | As in 004, after signing in. |
| Old organizer (004) | `#/o/<eventId>/<token>` | Sign in; the role moves to the account; then `#/e/<eventId>`. No longer created. |
| Old personal (004) | `#/p/<eventId>/<token>` | The same. No longer created. |
| Old (001) | `#/r/…` | "This link is from the old version". |

- Tokens: 22 characters of `[A-Za-z0-9_-]`, made in the browser with `crypto.getRandomValues`. The server
  keeps only their hash.
- A link with a token stays in the address bar while the person signs in, so a reload keeps it, and is
  replaced (not added to the history) once used.
- No link contains a name, an address, a wishlist or a match.
