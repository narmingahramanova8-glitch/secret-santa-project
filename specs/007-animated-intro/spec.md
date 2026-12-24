# Feature Specification: Animated Intro

**Feature Branch**: `007-animated-intro`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "My main problem is the intro. It is a single picture, so it is hard to
animate." The owner tried a throwaway prototype built from their separate drawings, asked for a natural
walk for the fox and the hedgehog and a shorter way in, then asked to move it to the site.

## Why

The intro showed one flat picture with snow over it. The owner has the characters as separate drawings,
so the scene can move without a video or an animation file.

## Requirements

Everything in 002 about when the intro shows, how it closes and where focus goes stands. This replaces its
picture, its hotspot and its layout.

- **FR-001**: The intro MUST be drawn from the owner's separate pictures. The title, the tagline and the
  "Start the game" button are ordinary page elements over it; the button works from the first moment,
  before the pictures have loaded.
- **FR-002**: The scene MUST open with the sled already on its way and be settled within 3.5 seconds. Then
  the bunny lights the star and the scene idles until Start is pressed.
- **FR-003**: The fox and the hedgehog MUST walk: a foot that is on the ground stays where it is, one foot
  is always down, the legs pass each other, and nothing jumps.
- **FR-004**: Ears, tails, scarves, bells, baubles and the robin's wing move by bending the picture around
  a joint; everything outside the limb stays as painted.
- **FR-005**: Under `prefers-reduced-motion: reduce`, without WebGL 2, when a picture fails to load, or when
  the browser takes the graphics away, a still picture of the settled scene MUST stand in, and the button
  MUST keep working.
- **FR-006**: On windows wider than the 9:16 frame the snow and the ground MUST reach both edges.
- **FR-007**: The scene's pictures together MUST stay under 700 KB. The still is loaded only when it is
  needed.

## Design

- `src/ui/intro/motion.ts`: pure, every movement as a function of time. Unit-tested.
- `src/ui/intro/scene.ts`: loads the pictures, cuts the legs out of the fox and the hedgehog, draws with
  WebGL 2. `startScene(host, frame, onFail)` returns the function that stops it.
- `src/assets/intro-scene/`: the owner's drawings as WebP, scaled to about twice their size on the
  540 × 960 stage. Points in `motion.ts` are pixels of the original drawings (`PICTURES`), so a picture can
  be exported again at another size without touching them. `still.webp` is the settled scene on a square,
  faded at the sides: make it again when the scene's end pose changes.

Considered instead: a video (heavy, can't be sharp on every screen, and blocked in Low Power Mode) and
Rive or Lottie (a new dependency and a tool the owner would have to learn).

## Acceptance scenarios

1. **Given** a page load, **When** the intro opens, **Then** the sled comes in with the fox and the
   hedgehog walking, stops, the star lights, and the scene keeps moving gently.
2. **Given** the scene is still coming in, **When** Start is pressed, **Then** the page opens at once.
3. **Given** reduced motion, or no WebGL, **When** the intro opens, **Then** the still picture shows and
   Start works.
4. **Given** the page is open, **When** "Watch the intro again" is pressed and then Start, **Then** the
   scene plays from the beginning and focus returns to the link.
