# Data Model: Intro Screen

No change to the event document (`secret-santa:v1`, schema 2) or to the share-link payload.

## Intro marker (persistent, per browser)

| Field | Where | Values | Meaning |
|---|---|---|---|
| marker | localStorage key `secret-santa:intro:v1` | `"seen"` or absent | `"seen"`: the intro was dismissed with Start in this browser. Anything else (absent, other text, unreadable storage) counts as not seen. |

- Written once, when Start is pressed and the marker was not already `"seen"`.
- Never cleared by the app: not by "Reset draw", "Start new event", recovery's "Start fresh",
  nor by replaying the intro.
- Shared by the organizer app and every secret-link page on the same origin.
- Holds no personal data; never included in a link, email or copied message.
- Contract: [contracts/intro-storage.md](./contracts/intro-storage.md).

## Intro overlay state (in memory, `Root`)

| Field | Type | Meaning |
|---|---|---|
| `open` | boolean | Overlay is showing. Initial value: `!hasSeenIntro(localStorage)`. |
| `replay` | boolean | The overlay was opened from "Watch the intro again" (focus returns to the link on close). |

Transitions:

```text
boot ── marker "seen" ──────────────► closed
boot ── otherwise ──────────────────► open (replay = false)
open ── Start pressed ──► markIntroSeen() ──► closed
closed ── "Watch the intro again" ──► open (replay = true)
```

`markIntroSeen` runs on every Start; writing `"seen"` again is harmless.

## Intro media (bundled assets)

| Asset | Source | Size | Notes |
|---|---|---|---|
| `src/assets/intro.mp4` | `qis-nagili-kicik.mp4`, unchanged | about 3.1 MB | 10 s, 540×960, H.264, no audio track |
| `src/assets/intro-poster.jpg` | first frame of the clip | about 60–90 KB | 540×960; shown at once and as the reduced-motion and failure still |

Frame facts the layout depends on (measured on frames at 0 s, 5 s and 9.8 s):

- edge colour is a constant warm cream, about `#FDEAD2`: used as the overlay background so the
  letterbox blends in;
- the drawn "Start the game ›" pill spans about x 98–438, y 803–892 of 540×960 and does not move.
