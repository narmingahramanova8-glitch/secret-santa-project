# Quickstart: Intro Screen

How to prove the feature works. Behaviour details are in
[contracts/intro-screen.md](./contracts/intro-screen.md) and
[contracts/intro-storage.md](./contracts/intro-storage.md).

## Prerequisites

- Node.js 22+, dependencies installed (`npm ci`).
- `npm run dev` for the walkthrough; add `-- --host` to try a phone on the same network.
- To simulate a first visit, remove the marker in DevTools → Application → Local Storage
  (`secret-santa:intro:v1`) or use a private window.

## Automated checks

```bash
npm test          # includes tests/unit/intro.test.ts and tests/unit/introGeometry.test.ts
npm run build     # tsc -b + vite build, no warnings; dist/assets holds intro-*.mp4 and intro-poster-*.jpg
```

## Walkthrough

### US1: first-time welcome (organizer)

1. First visit to the app: the cream intro covers the page; the still shows at once and the
   clip starts looping. The drawn "Start the game ›" is the only button.
2. Wait past 10 s: the clip loops, the intro stays.
3. Press Tab: the focus ring outlines the drawn button. Press Enter: the setup screen appears.
4. Refresh: the app opens directly. `secret-santa:intro:v1` reads `seen`.
5. With a saved event from before this feature (marker removed), reload: intro once, Start →
   the saved event, unchanged.

### US2: watch the intro again

1. Type a name in "Add person" without submitting. Press "Watch the intro again" in the footer:
   the intro appears. Press Start: the typed name is still in the field, focus is back on the
   footer link.
2. After a draw, replay from the reveal list: Start returns the list unchanged, no assignment
   shown.
3. Refresh: no intro.

### US3: secret link

1. Make a draw on a LAN address and copy someone's link. Open it in a private window: the intro
   comes first; the recipient's name is nowhere on screen, in the tab title, or reachable by Tab.
2. Press Start: the "A Secret Santa assignment is waiting for …" card appears; the link still
   works.
3. Reload the link in the same window: no intro. Press "Watch the intro again" after revealing:
   Start returns to the same revealed state.
4. In a normal window that already dismissed the intro on the organizer app, open a secret
   link: no intro.

### Edge cases

1. DevTools → Network → "Slow 4G", marker removed, reload: the still and its button appear
   within about 1 s; Start works before the video plays.
2. Block `intro-*.mp4` (DevTools request blocking): the still stays, Start works, no error.
3. Block both the video and `intro-poster-*.jpg`: a visible red "Start the game" button appears
   on the cream background and works.
4. Emulate `prefers-reduced-motion: reduce`: still only, no motion; Start works.
5. Resize to 360 × 640, 768 × 1024 and 1440 × 900 (and landscape phone): the whole clip is
   visible and centred, the cream fills the rest with no visible edge, and the focus ring sits
   exactly on the drawn pill.
6. Corrupt `secret-santa:v1` (set it to `{`), remove the marker, reload: intro first, Start →
   the recovery screen. "Start fresh" keeps the marker.
7. Block site storage (browser settings) and reload twice: the intro appears each time and Start
   always closes it.
8. Screen reader (VoiceOver): opening announces "Secret Santa" dialog and the button "Start the
   game"; nothing behind the intro is reachable.
