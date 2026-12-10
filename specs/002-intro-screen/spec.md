# Feature Specification: Intro Screen

**Feature Branch**: `002-intro-screen`

**Created**: 2026-12-10

**Status**: Draft

**Input**: User description: "Intro screen: before the app, show a full-screen intro that plays
the provided 10-second, silent, portrait (540×960) video "qis-nagili-kicik.mp4" on a loop in the
background, with a "Start" button visible from the start over the video (no separate Skip).
Pressing Start continues to the app. Shown only the first time the app is opened in a browser; a
footer link "Watch the intro again" replays it. Shown both before the organizer app and before
the stand-alone secret-link reveal page."

## Clarifications

### Session 2026-12-10

- Q: When is the intro shown? → A: Only the first time the app is opened in a browser; a footer
  link replays it on request.
- Q: How does the user leave the intro? → A: A "Start" button is visible over the video from the
  first moment; the video loops until it is pressed. There is no separate Skip control and no
  automatic exit when the video ends.
- Q: Does the stand-alone secret-link reveal page get the intro too? → A: Yes, both the organizer
  app and the secret-link reveal page show it on a browser's first visit.
- Q: What else appears over the video besides Start? → A: Nothing visible: only the Start button.
  The app name is present as a heading for screen readers only.
- Q: How is the portrait video shown on wide screens? → A: Centred and always shown whole; the
  space around it takes the video's own background colour (the warm cream "paper" tone at its
  edges, constant through the clip) instead of the app's evergreen, so the video blends in.
- Q: The video already shows a drawn "Start the game ›" button; how does Start work? → A: That
  drawn button is the Start button: an invisible, pressable control sits exactly over it, named
  "Start the game" for screen readers, so only one button is ever visible. The video's first
  frame is shown until the video plays, so the button is visible at once.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - First-time welcome for the organizer (Priority: P1)

The first time someone opens the Secret Santa app in a browser, a full-screen intro plays the
festive video on a loop; the "Start the game ›" button drawn in the video is the Start button.
Pressing Start takes them to the
app exactly as it would have opened without the intro (setup, or their saved event). On every
later visit in the same browser the app opens directly, with no intro.

**Why this priority**: This is the feature itself: a warm first impression that never stands in
the way of returning users.

**Independent Test**: In a fresh browser profile, open the app: the intro appears with the
looping video and Start. Press Start: the setup screen appears. Refresh: the setup screen appears
directly.

**Acceptance Scenarios**:

1. **Given** a browser that has never opened the app, **When** the organizer opens it, **Then** a
   full-screen intro appears, the video plays silently on a loop, and its drawn "Start the
   game ›" button is visible and pressable immediately.
2. **Given** the intro is showing, **When** the video reaches its end, **Then** it starts again
   and the intro stays until the user presses Start.
3. **Given** the intro is showing, **When** the organizer presses Start (by tap, click or
   keyboard), **Then** the app opens on the screen it would otherwise have shown (setup or reveal
   list), with all saved data intact.
4. **Given** the organizer has pressed Start once, **When** they refresh or reopen the app later
   in the same browser, **Then** the app opens directly without the intro.
5. **Given** a browser that already holds a saved event from before this feature existed,
   **When** the organizer opens the app for the first time after the update, **Then** the intro
   is shown once and Start leads to their saved event unchanged.

---

### User Story 2 - Watch the intro again (Priority: P2)

On the organizer app, a small footer link "Watch the intro again" lets anyone replay the intro
on demand. Pressing Start returns them to where they were.

**Why this priority**: Lets the organizer show the video to the group (for example at the party)
after it has been dismissed, but it is not needed for the first impression.

**Independent Test**: After dismissing the intro, press "Watch the intro again" in the footer:
the intro plays; press Start: the same screen as before is back, with nothing lost.

**Acceptance Scenarios**:

1. **Given** the intro has been dismissed, **When** the user presses "Watch the intro again",
   **Then** the full-screen intro appears with the looping video and Start.
2. **Given** the intro was replayed from the setup screen with unsaved typing in a form field,
   **When** the user presses Start, **Then** the setup screen returns and the typed text is still
   there.
3. **Given** the intro was replayed from the reveal list, **When** the user presses Start,
   **Then** the reveal list returns unchanged and no participant's assignment is shown.
4. **Given** the intro was replayed, **When** the user later refreshes the page, **Then** the app
   opens directly (replaying does not make the intro appear again on the next visit).

---

### User Story 3 - Intro before a secret-link reveal (Priority: P2)

A participant who opens their personal secret link in a browser that has never opened the app
first sees the same intro. Pressing Start shows their reveal page, which still asks them to
reveal their own assignment as before. The secret-link reveal page also offers "Watch the intro
again" in its footer.

**Why this priority**: Remote participants get the same festive welcome as people in the room,
but the reveal page already works without it.

**Independent Test**: In a fresh browser profile, open a secret link: the intro appears; press
Start: the reveal page for that person appears and nothing about their match was shown before
they chose to reveal it.

**Acceptance Scenarios**:

1. **Given** a browser that has never opened the app, **When** a participant opens their secret
   link, **Then** the intro appears first and no part of their assignment (including their
   recipient's name) is visible on the intro, in the page title, or behind the intro.
2. **Given** the intro is showing on a secret link, **When** the participant presses Start,
   **Then** their reveal page appears in its normal first state, and the link still works (the
   participant does not need to reopen it).
3. **Given** a browser that has already dismissed the intro (on the organizer app or on any
   secret link), **When** a secret link is opened, **Then** the reveal page appears directly.
4. **Given** the secret-link reveal page is showing, **When** the participant presses "Watch the
   intro again", **Then** the intro appears, and Start returns them to the reveal page in the
   same state it was in.

---

### Edge Cases

- **Video cannot play** (slow or failed loading, browser blocks playback, unsupported format):
  the first-frame still stays on screen with its drawn button working as Start; the user is never
  stuck and never sees a broken-video icon or error.
- **Slow connection**: the first-frame still and its Start button appear before the video has
  loaded; pressing Start does not wait for the video.
- **Reduced motion**: when the device asks for reduced motion, the video does not play; its first
  frame is shown as a still, and its drawn button works as Start.
- **Browser storage unavailable or blocked**: the app cannot remember that the intro was seen, so
  the intro may appear on each visit; Start still works every time and nothing else breaks.
- **Saved data is corrupt or from a newer version**: the intro (if due) appears first; Start
  leads to the existing recovery screen as before.
- **Wide or landscape screens**: the portrait video is shown whole at the largest size that fits,
  centred, without stretching or cropping; the space around it is filled with the video's own
  cream background colour so there is no visible edge.
- **Very small phones (360 px wide)**: the Start button stays fully visible and reachable without
  scrolling.
- **Two tabs**: dismissing the intro in one tab does not interrupt an intro already showing in
  another tab; both remember it on the next visit.
- **Broken or outdated secret link**: after Start, the existing "This link looks broken" or
  "newer version" message appears as before.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST show a full-screen intro before its first screen the first time it is
  opened in a browser, on both the organizer app and the stand-alone secret-link reveal page.
- **FR-002**: The intro MUST play the provided festive video silently, on a continuous loop,
  without any visible player controls.
- **FR-003**: The "Start the game ›" button drawn in the video MUST act as the Start button: a
  pressable control MUST sit exactly over it at every screen size, so that only one start button
  is visible. The intro MUST add no other visible text; the app name MUST be present as a heading
  for screen readers only.
- **FR-003a**: The video's first frame MUST be shown as a still image from the moment the intro
  appears until the video plays, so the drawn button is visible and pressable at once,
  independent of whether the video has loaded.
- **FR-004**: Pressing Start MUST close the intro and show the screen the app would have shown
  without it (setup, reveal list, recovery screen, or the person's secret-link reveal page),
  with all saved and on-screen data unchanged.
- **FR-005**: The intro MUST NOT offer a separate Skip control and MUST NOT close by itself when
  the video ends.
- **FR-006**: After Start is pressed once, the browser MUST remember that the intro was seen and
  the app MUST open directly on later visits; this memory MUST be shared between the organizer
  app and secret-link reveal pages in the same browser.
- **FR-007**: The organizer app and the secret-link reveal page MUST each show a footer link
  "Watch the intro again" that replays the intro on demand; pressing Start returns the user to
  the same screen and state.
- **FR-008**: The remembered "intro seen" state MUST NOT be cleared by resetting the draw or
  starting a new event, and MUST NOT be part of the saved event data or of any shared link,
  email or copied message.
- **FR-009**: The intro MUST NOT show, hint at, or expose (including in the page title) any
  participant's assignment.
- **FR-010**: The intro MUST be usable by keyboard and screen reader: the Start button receives
  focus when the intro appears, is announced as "Start the game" (matching its drawn text), shows
  a clearly visible focus outline around the drawn button, and the video is treated as
  decoration.
- **FR-011**: When the device asks for reduced motion, the intro MUST show the video's first frame
  as a still image instead of playing it; its drawn button still works as Start.
- **FR-012**: If the video fails to load or play, the intro MUST keep showing the first-frame
  still with its drawn button working as Start, without showing an error. If the still image
  cannot be shown either, a visible "Start the game" button in the app's own style MUST appear
  in its place.
- **FR-013**: The video MUST be shown whole and centred at the largest size that fits the screen,
  keeping its portrait proportions (no stretching or cropping); the rest of the screen MUST use
  the video's own cream background colour rather than the app's evergreen. The drawn button
  already meets WCAG 2.1 AA contrast (cream text on red); the focus outline MUST also be
  clearly visible against the cream and red.
- **FR-014**: The video MUST ship with the app (no external host or streaming service), so the
  intro works wherever the app itself is served, including a plain `http://` LAN address.
- **FR-015**: All new user-facing text ("Start the game", "Watch the intro again", and the
  intro's accessible labels) MUST be in English and kept with the rest of the app's copy.

### Key Entities

- **Intro seen marker**: a per-browser yes/no memory that the intro has been dismissed with
  Start. It holds no personal data, is shared by the organizer app and secret-link pages, and
  lives apart from the event so that event resets do not affect it.
- **Intro video**: the provided 10-second, silent, portrait festive clip, bundled with the app,
  together with a still image of its first frame. Its artwork includes the "Merry Christmas!"
  title, a short invitation line and a drawn "Start the game ›" button near the bottom.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On first visit, the drawn Start button is visible and usable within 1 second of the page
  appearing, even on a slow connection where the video is still loading.
- **SC-002**: A first-time user reaches the app's first screen with exactly one action (pressing
  Start).
- **SC-003**: In 100% of later visits in the same browser, the app opens directly with no intro.
- **SC-004**: Replaying the intro and pressing Start loses no data: saved event, typed form text
  and the reveal page state are identical before and after.
- **SC-005**: The intro passes the app's existing accessibility bar: keyboard-only and
  screen-reader use work, Start meets AA contrast, and reduced-motion users see no motion.
- **SC-006**: The intro displays correctly with no horizontal scrolling or hidden Start button
  from 360 px wide phones up to desktop widths, in portrait and landscape.

## Assumptions

- The video provided by the user (`qis-nagili-kicik.mp4`, about 10 seconds, 540×960, silent,
  about 3.1 MB) is cleared for use in the app and is used as is; it has no sound, so no audio
  controls are needed.
- "First time in a browser" means per browser profile and site address: a different browser,
  device, private window or app address counts as a first visit.
- The intro adds no visible text of its own; the only text on screen is the artwork in the video
  ("Merry Christmas!", its invitation line and the drawn button). It does not explain how the app
  works.
- The "Watch the intro again" link sits in a small footer at the bottom of the page, visually
  quiet, like the existing secondary links.
- Replay does not reset the "seen" memory; the intro only appears automatically once.
- How the "seen" memory is stored is a planning decision, but it must respect the constitution's
  storage rule (localStorage only, namespaced and versioned) and stay out of the event document.
- The added download size of the video (about 3.1 MB) is acceptable for a festive intro; the app
  stays usable before the video finishes loading.
