# Research: Intro Screen

Decisions for the open technical points in [plan.md](./plan.md). Each has a decision, the
reasoning, and the alternatives that were rejected.

## R1. Where the "intro seen" marker lives

**Superseded 2026-12-10**: the intro now shows on every page load, so nothing is remembered and
no key is used. The original decision is kept below for the record.

- **Original decision**: a separate localStorage key `secret-santa:intro:v1` with the value
  `"seen"`, read and written by a pure module `src/storage/intro.ts`. Any other value, or no
  value, meant "not seen".
- **Rationale**: the marker has to outlive "Start new event" and "Start fresh" (FR-008), be
  writable on secret-link pages that never touch the organizer's event, and work while the
  event document is corrupt or from a newer version. Keeping the `secret-santa:` namespace and a
  `:v1` suffix keeps it namespaced and versioned. Documented as a deviation in the plan's
  Complexity Tracking.
- **Alternatives**: a field in the event document (wiped by resets, needs schema 3, breaks the
  secret-link page's read-only rule); sessionStorage (forgets on every new tab, so returning
  users would see the intro again); a cookie (sent to the server on every request, against
  Principle III).

## R2. How the video and still ship

- **Decision**: copy the clip unchanged to `src/assets/intro.mp4`, export its first frame to
  `src/assets/intro-poster.jpg` (540×960, JPEG quality 0.5, about 110 KB; 0.8 gave 200 KB with no visible gain), and `import` both in
  `IntroScreen.tsx`. Vite fingerprints them into `dist/assets/` and, with `base: "./"`, emits
  relative URLs, so the build works from any folder and over a LAN address.
- **Rationale**: no external host (FR-014); hashed names cache well; `vite/client` types already
  declare `*.mp4` and `*.jpg` imports.
- **Alternatives**: `public/` folder (no hashing, absolute-path pitfalls with `base: "./"`);
  re-encoding the clip smaller (not asked for; 3.1 MB is accepted in the spec, and the still
  covers slow connections); inlining as base64 (bloats the JS bundle by about 4.2 MB and blocks
  the first paint).

## R3. Making the drawn button the Start button

- **Decision**: render the media inside a "frame" box that always has the clip's aspect ratio
  (`aspect-ratio: 540 / 960`, width `min(100vw, 100dvh × 540/960)`, centred). Inside it, an
  absolutely positioned native `<button>` uses percentages of the frame measured from the clip:
  the pill sits at about x 98–438 and y 803–892 of 540×960 in every sampled frame (0 s, 5 s,
  9.8 s), so the hotspot is left 17.6 %, top 83.2 %, width 63.7 %, height 10.0 % (a few pixels of
  slack on each side). The numbers live in `src/ui/introGeometry.ts`.
- **Rationale**: because the frame and the media share one ratio and the media uses
  `object-fit: contain` inside it, percentage coordinates line up at every screen size with no
  JavaScript measuring. A native button gives keyboard, focus and screen-reader behaviour for
  free; its accessible name "Start the game" matches the drawn text (WCAG 2.5.3 Label in Name).
- **Alternatives**: making the whole video clickable (a mis-tap anywhere would leave the intro,
  and the drawn button would be meaningless); a separate visible button (two start buttons on
  screen, rejected in clarify); measuring the rendered video with `ResizeObserver` (more code,
  same result).

## R4. Showing something at once, then the motion

- **Decision**: the still `<img>` is always rendered as the bottom layer. The `<video muted
  playsInline loop autoPlay preload="auto" aria-hidden>` sits on top with `opacity: 0` and fades
  in on its `playing` event. Under reduced motion the `<video>` is not rendered at all.
- **Rationale**: the still (about 110 KB) paints with the page, so the drawn button is visible
  immediately (FR-003a, SC-001). Muted plus `playsInline` is what mobile Safari and Chrome
  require for autoplay. If autoplay is blocked, the `playing` event never fires and the still
  simply stays.
- **Alternatives**: the `poster` attribute alone (browsers differ in when they drop the poster
  and some show a play glyph when autoplay is blocked); waiting for `canplay` before showing
  anything (blank screen on slow connections).

## R5. Overlay, not a route

- **Decision**: `Root` in `src/main.tsx` keeps rendering the page as today and, while the intro
  is open, also renders `<IntroScreen>` as a fixed, opaque, full-screen layer above it. The page
  wrapper gets the `inert` attribute while the intro is open, and `document.body` scroll is
  locked. The overlay is a `<section role="dialog" aria-modal="true">` labelled by an sr-only
  `<h1>` "Secret Santa".
- **Rationale**: the page stays mounted, so replaying the intro keeps typed form text, the
  reveal list and the secret-link page's stage (FR-007, SC-004). `inert` removes the page from
  focus order and the accessibility tree, so neither the keyboard nor a screen reader can reach
  anything behind the intro (Principle I). On first boot the organizer app or the link page
  loads underneath while the user watches, so Start is instant.
- **Alternatives**: a hash route like `#/intro` (would collide with the `#/r/<payload>` secret
  link and lose the payload); `<dialog>.showModal()` (top-layer dialogs cannot be styled
  full-bleed reliably across browsers and fight with the existing confirm dialogs).

## R6. Reduced motion and focus

- **Decision**: read `matchMedia("(prefers-reduced-motion: reduce)")` once when the intro opens.
  Focus moves to the Start button on open. On close, focus returns to the "Watch the intro
  again" link if that opened it; after the page-load intro it is left to the page. Escape does nothing
  (FR-005: no Skip).
- **Rationale**: matches the existing reveal card's reduced-motion handling and the dialog focus
  pattern; Escape-to-close would be a hidden Skip.
- **Alternatives**: listening for live changes to the media query (needless for a short-lived
  overlay).

## R7. Failures

- **Decision**: if the still fails to load (`<img onError>`) and the video is not playing, the
  overlay shows a visible `btn-primary` "Start the game" button centred near the bottom on the
  cream background, in place of the invisible hotspot. A video `error` event just leaves the
  still in place. The intro does not use storage, so blocked storage cannot affect it.
- **Rationale**: FR-012; no error text is ever shown.
- **Alternatives**: an error message (the spec forbids it).
