# Contract: Intro Screen (UI)

Component: `src/ui/IntroScreen.tsx`, rendered by `Root` in `src/main.tsx`.

```ts
interface IntroScreenProps {
  onStart: () => void;           // Root marks the intro seen and closes it
}
```

## When it shows

| Situation | Intro |
|---|---|
| Any page load (organizer app or `#/r/<payload>`) and `hasSeenIntro` is false | open over the page |
| Marker is `"seen"` | not shown |
| "Watch the intro again" pressed | open |
| Hash changes while open (for example a secret link opened in the same tab) | stays open; the page below updates |

The page below is always rendered (organizer app, recovery screen, or secret-link page) and is
`inert` while the intro is open.

## Layout

- Fixed full-screen layer, background `--color-intro-paper` (`#FDEAD2`), above everything else.
- Centred frame with `aspect-ratio: 540 / 960` and width `min(100vw, 100dvh * 0.5625)`.
- Inside the frame, bottom to top: still `<img>` (`alt=""`), `<video>` (`aria-hidden`, fades in on
  `playing`), hotspot `<button>`.
- Hotspot rectangle from `introGeometry.ts`, in % of the frame: left 17.6, top 83.2, width 63.7,
  height 10.0; rounded to a pill; transparent; on `:focus-visible` a 3 px evergreen outline with
  2 px offset (visible on both cream and red).
- No other visible text. An sr-only `<h1>` holds the app name.

## Accessibility

| Item | Value |
|---|---|
| Overlay | `role="dialog"`, `aria-modal="true"`, `aria-labelledby` → sr-only heading |
| Start | native `<button type="button">`, accessible name `copy.introStart` ("Start the game") |
| Focus | moves to Start when the overlay opens; returns to the replay link after a replay |
| Escape | ignored (no Skip) |
| Media | `<img alt="">` and `<video aria-hidden="true">`: decoration |

## Motion and failures

| Condition | Behaviour |
|---|---|
| `prefers-reduced-motion: reduce` | no `<video>` element; still only |
| Video blocked, slow or failing | still stays; hotspot works |
| Still fails to load and video not playing | visible `btn-primary` "Start the game" near the bottom replaces the hotspot |
| localStorage blocked | intro shows on each visit; Start always closes it |

## Footer link

- `<footer>` after the page in `Root`, on both the organizer app and secret-link pages.
- A text button styled like the existing quiet links: `copy.introReplay` ("Watch the intro
  again").
- Hidden while the overlay is open (it is inside the `inert` area).

## Copy (`src/copy.ts`)

| Key | Text |
|---|---|
| `introStart` | Start the game |
| `introReplay` | Watch the intro again |

The overlay heading reuses `copy.appName`.
