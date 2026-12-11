# Data Model: Intro Screen

No change to the event document (`secret-santa:v1`, schema 2) or to the share-link payload.
The intro stores nothing: it shows on every page load (amended 2026-12-10; the earlier
per-browser "seen" marker was removed).

## Intro overlay state (in memory, `Root`)

| Field | Type | Meaning |
|---|---|---|
| `open` | boolean | Overlay is showing. Initial value: `true` on every page load. |
| `replay` | boolean | The overlay was opened from "Watch the intro again" (focus returns to the link on close). |

Transitions:

```text
page load ─────────────────────────► open (replay = false)
open ── Start pressed ──────────────► closed
closed ── "Watch the intro again" ──► open (replay = true)
```

## Intro media (bundled assets)

| Asset | Source | Size | Notes |
|---|---|---|---|
| `src/assets/intro.mp4` | `qis-nagili-kicik.mp4`, unchanged | about 3.1 MB | 10 s, 540×960, H.264, no audio track |
| `src/assets/intro-poster.jpg` | first frame of the clip | about 110 KB | 540×960; shown at once and as the reduced-motion and failure still |

Frame facts the layout depends on (measured on frames at 0 s, 5 s and 9.8 s):

- edge colour is a constant warm cream, about `#FDEAD2`: used as the overlay background so the
  letterbox blends in;
- the drawn "Start the game ›" pill spans about x 98–438, y 803–892 of 540×960 and does not move.
