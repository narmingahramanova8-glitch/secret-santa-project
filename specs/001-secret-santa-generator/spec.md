# Feature Specification: Secret Santa Generator

**Feature Branch**: `001-secret-santa-generator`

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Build a clean, responsive, and festive Secret Santa Generator web
application: group setup (event name, exchange date, budget), participant management (name,
optional email/wishlist, minimum 3, remove), optional exclusion rules, a draw that never assigns
anyone to themselves and strictly respects exclusions (clear error when impossible), and a secret
reveal screen (pass-and-play with confirmation, hide & next, copy invite link / copy result).
Data persists across refresh. Festive palette (deep evergreen, warm red, cream, gold) with smooth
reveal animations."

## Clarifications

### Session 2026-12-08

- Q: How do remote participants receive their result? → A: Both: a per-person link that opens a
  reveal page showing only their assignment, and a copyable plain-text result message.
- Q: Can the organizer ever see all pairings at once? → A: Never; pairings are only shown one
  person at a time.
- Q: May a participant re-open their assignment after viewing it? → A: Yes, freely; the list
  shows a "viewed" marker.
- Q: Which assignments are acceptable? → A: Any valid assignment (no self-draws, all exclusions
  respected); mutual pairs (A→B and B→A) are allowed; a single closed loop is not required.
  (Changed 2026-12-24 by 006 FR-001: mutual pairs are avoided unless the rules force one.)
- Q: Are exclusion rules two-way or can they be one-way? → A: Two-way only.
- Q: What is the optional email used for? → A: An "Email" action per participant opens the
  organizer's own mail app with a ready message containing that person's secret link; the app
  never sends email itself.

- Q: How are share actions guarded against the organizer seeing a result? → A: Link-first.
  "Copy link" and "Email" carry only the secret link, never the result, and need no
  confirmation. "Copy message" (full result text) sits behind a confirmation. When the app is
  local-only, "Copy link" and "Email" are disabled with an explanation.
- Q: Which participant fields can be edited, and when? → A: Before the draw: name, email and
  wishlist. After the draw: email and wishlist freely; name too, with a note that links already
  sent still show the old name.

(Specification-phase questions Q1–Q3 and clarify-phase questions Q4–Q6 were asked together;
Q7–Q8 came from the cross-artifact analysis.)

### Session 2026-12-10

- Q: Can a participant share their own secret link or message from their reveal card? → A: No.
  Share options exist only on the reveal screen's name list (FR-026); the reveal card has no
  share controls.
- Q: What happens when a secret link is too long for some mail apps? → A: "Email" stays enabled;
  when the link is longer than 2,000 characters a warning under it suggests "Copy link" instead.
- Q: Should the name list show who has been sent their share item? → A: Yes. Using "Copy link",
  "Email" or a confirmed "Copy message" for a participant adds a "sent" marker next to their
  name, separate from the "viewed" marker.
- Q: Do edits after sharing clear "sent" markers? → A: No. Sent markers are cleared only by
  "Reset draw" and "Start new event"; clearing them selectively on edits could reveal who drew
  whom.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Set up an event and run the draw (Priority: P1)

An organizer opens the app, enters the event's name, exchange date and budget, adds at least
three participants (name, plus optional email and wishlist notes), removes any added by mistake,
and runs the draw. The app confirms the draw succeeded without showing who drew whom.

**Why this priority**: Without a valid draw nothing else has value. This slice alone replaces
"names in a hat".

**Independent Test**: Create an event with 3–10 participants, run the draw, and confirm (through
the reveal flow or test tooling) that every participant gives exactly once, receives exactly
once, and nobody drew themselves.

**Acceptance Scenarios**:

1. **Given** a new event with 2 participants, **When** the organizer looks at the draw control,
   **Then** it is disabled and a message says at least 3 participants are needed.
2. **Given** 3 or more participants, **When** the organizer runs the draw, **Then** a success
   state appears that shows no pairings, and the app moves to the reveal stage.
3. **Given** a participant was added by mistake before the draw, **When** the organizer presses
   that participant's "Remove" button, **Then** they disappear from the list along with any
   exclusion rules that mention them.
4. **Given** a participant named "Sam" exists, **When** the organizer tries to add "sam " (case
   or spacing difference), **Then** the app refuses with a message that names must be unique.
5. **Given** a completed draw, **When** the organizer refreshes the page or closes and reopens
   the browser, **Then** the event, participants and draw are restored exactly.
6. **Given** a participant was added with a typo before the draw, **When** the organizer edits
   their name, email or wishlist, **Then** the change is saved, validated like a new entry, and
   any exclusion rules for that person are kept.

---

### User Story 2 - Pass-and-play secret reveal (Priority: P1)

After the draw, one device is passed around. The screen lists participant name buttons. A
person taps their own name, confirms "Are you sure you are [Name]?", and sees a reveal animation
showing who they buy for, plus the budget, exchange date and that recipient's wishlist notes.
They press "Hide & Next Person" and the screen returns to the neutral list.

**Why this priority**: This is the in-person delivery mechanism; without it the draw cannot be
shared without spoiling it.

**Independent Test**: With a completed draw, walk every participant through the reveal flow and
confirm each sees only their own assignment and that the list screen never shows any pairing.

**Acceptance Scenarios**:

1. **Given** a completed draw, **When** the reveal screen is shown, **Then** only participant
   names are visible; no recipient names appear anywhere on screen or in page titles.
2. **Given** the reveal screen, **When** a person taps "Sam", **Then** a confirmation asks "Are
   you sure you are Sam?" with confirm and cancel options, and nothing is revealed yet.
3. **Given** the confirmation, **When** the person cancels, **Then** they return to the list
   with nothing revealed.
4. **Given** the confirmation, **When** the person confirms, **Then** a reveal animation shows
   Sam's recipient, the budget, the exchange date and the recipient's wishlist notes (or "No
   wishlist notes yet" when empty).
5. **Given** a reveal is showing, **When** the person presses "Hide & Next Person", **Then** the
   reveal is cleared from the screen and the neutral list returns.
6. **Given** a reveal is showing, **When** the page is refreshed, **Then** the app returns to the
   neutral list, not to the open reveal.
7. **Given** a participant has already viewed their assignment, **When** the list is shown,
   **Then** their button shows a "viewed" marker, and they may still reveal again.

---

### User Story 3 - Exclusion rules (Priority: P2)

The organizer turns on the optional "Exclusion rules" setting and adds pairs who must not draw
each other (for example partners). The draw respects every rule, and when the rules make a draw
impossible the organizer sees a clear explanation instead of a result.

**Why this priority**: Common real-world need, but the core works without it.

**Independent Test**: Add 4 participants with one excluded pair and run many draws; neither
person in the pair ever draws the other. Then add rules that make the draw impossible and confirm
the error appears and no draw is saved.

**Acceptance Scenarios**:

1. **Given** exclusion rules are switched off, **When** the organizer views setup, **Then** no
   rule controls are shown and any saved rules are not applied to the draw.
2. **Given** rules are on and "Alex ✕ Blair" is added, **When** the draw runs, **Then** Alex does
   not draw Blair and Blair does not draw Alex.
3. **Given** the organizer tries to add a rule pairing a person with themselves or a duplicate of
   an existing rule, **When** they submit, **Then** the rule is refused with a message.
4. **Given** 3 participants where Alex ✕ Blair is excluded, **When** the draw runs, **Then** the
   app shows "No valid draw is possible with these rules" with a hint (e.g. which person has too
   few allowed recipients, or "try removing a rule or adding a participant") and saves nothing.

---

### User Story 4 - Remote sharing (Priority: P3)

For people who are not in the room, the organizer can copy something to send them from the
reveal screen's name list: a secret link or a result message. The reveal card itself offers no
share controls.

**Why this priority**: Extends the app to remote groups; in-person flow works without it.

**Independent Test**: After a draw, copy the share item for one participant, open or paste it on
another device or browser profile, and confirm it shows only that participant's assignment.

**Acceptance Scenarios**:

1. **Given** a completed draw on a hosted app, **When** the organizer presses "Copy link" for a
   participant, **Then** the clipboard receives that person's secret link and a "Copied"
   confirmation appears; nothing on screen shows the assignment.
2. **Given** a copied share item, **When** the recipient opens it, **Then** they see only their
   own assignment, after the same "Are you sure you are [Name]?" confirmation.
3. **Given** the clipboard is unavailable, **When** the user presses copy, **Then** the text is
   shown in a selectable field with an instruction to copy it manually.
4. **Given** a completed draw, **When** the organizer opens a participant's share options,
   **Then** "Copy link", "Email" (only if the participant has an email) and "Copy message" are
   offered; "Copy message" first asks "This copies [Name]'s secret. Don't read it. Continue?"
7. **Given** the app is running only on the organizer's computer, **When** the share options are
   shown, **Then** "Copy link" and "Email" are disabled with the explanation "Secret links only
   work when the app is online at a public address", and "Copy message" (with its confirmation)
   copies the full result without a link.
8. **Given** a participant opens a secret link, **When** the stand-alone page loads, **Then** it
   shows when the link was shared and says "If your organizer redrew since then, ask for a new
   link"
5. **Given** a participant's secret link, **When** it is opened in any browser, **Then** a
   stand-alone reveal page shows the event name, asks "Are you sure you are [Name]?", and on
   confirmation plays the same reveal animation; it never shows or stores the organizer's event.
6. **Given** a participant with an email, **When** the organizer presses "Email", **Then** the
   device's mail app opens with that address, a subject and a short message containing only the
   secret link (never the result), and the organizer sends it themselves.
9. **Given** a completed draw, **When** the organizer uses "Copy link", "Email" or a confirmed
   "Copy message" for Sam, **Then** Sam's name in the list shows a "sent" marker (alongside any
   "viewed" marker), and it stays after a refresh.

---

### User Story 5 - Manage the event lifecycle (Priority: P3)

The organizer can edit event details, reset the draw to change participants or rules, or start a
completely new event.

**Why this priority**: Needed for mistakes and next year, but not for the first successful use.

**Independent Test**: After a draw, edit the budget, reset the draw, change participants, draw
again, then start a new event and confirm everything is cleared.

**Acceptance Scenarios**:

1. **Given** a completed draw, **When** the organizer opens "Manage event" on the reveal
   screen, **Then** participants and exclusion rules are listed read-only (names only, never
   pairings), adding/removing people, changing rules and the exclusions switch are locked with an
   explanation, and "Reset draw" is offered.
2. **Given** a completed draw, **When** the organizer confirms "Reset draw", **Then** pairings,
   viewed markers and sent markers are discarded and participants and rules become editable
   again.
3. **Given** a completed draw, **When** the organizer edits event name, date, budget, or a
   participant's email, wishlist notes or name, **Then** the change is saved and shown in later
   reveals without a redraw; editing a name shows the note "Links you already sent still show
   the old name".
4. **Given** any state, **When** the organizer confirms "Start new event", **Then** all data is
   cleared and the empty setup screen appears.

---

### Edge Cases

- Participant count at the limits: fewer than 3 blocks the draw; more than 50 is refused with a
  message.
- A person excluded from everyone (no allowed recipients, or no one may give to them): draw is
  reported impossible and that person is named in the hint.
- Rules that are individually fine but jointly impossible: the feasibility check still reports
  impossible; it never hangs or returns a partial result.
- Saved data is corrupt, from an unknown future version, or storage is unavailable (private
  mode, quota full): the app shows a clear recovery message (with an option to start fresh) and,
  if storage is unavailable, warns that data will not survive a refresh.
- Two tabs open on the same event: the last save wins; the other tab reloads the saved state
  immediately and closes any reveal it had open.
- Very long names, wishlist text or emoji: input lengths are capped and text wraps without
  breaking layout.
- Exchange date in the past: accepted with a gentle warning.
- The app is running only on the organizer's own computer (not hosted at a public address):
  secret links would not open on anyone else's device, so "Copy link" and "Email" are disabled
  with an explanation, and "Copy message" carries the full result text without a link.
- The app is served over plain http on a local network address (e.g. a laptop's Wi-Fi IP): it
  still works; copying falls back to the manual-copy field where the browser blocks the
  clipboard.
- Opening a secret link after the organizer edited a wishlist, reset or redrew: the page still
  shows what was encoded when the link was shared, together with that share date and a hint to
  ask for a new link.
- A secret link longer than 2,000 characters (for example a long wishlist): "Email" still works
  but warns that some mail apps may cut the link and suggests "Copy link" (FR-026b).
- A secret link pasted into a tab where the app is already open: the stand-alone reveal page is
  shown without needing a manual reload.
- Saved data from a newer app version or unreadable data: nothing is deleted without the user
  confirming, and the raw saved data can be copied first.

## Requirements *(mandatory)*

### Functional Requirements

**Event setup**

- **FR-001**: Users MUST be able to enter an event name (required, 1–60 characters), an exchange
  date (optional, a calendar date) and a budget limit (optional, free text up to 20 characters,
  e.g. "$25" or "€30").
- **FR-002**: The system MUST show a non-blocking warning when the exchange date is in the past.

**Participants**

- **FR-003**: Users MUST be able to add a participant with a name (required, 1–40 characters,
  trimmed), an optional email (validated for basic format) and optional wishlist notes (up to 500
  characters).
- **FR-003a**: Before the draw, users MUST be able to edit a participant's name, email and
  wishlist with the same validation as adding; edits keep the participant's exclusion rules.
- **FR-004**: Participant names MUST be unique within an event. Names are normalised before
  saving (trim ends, collapse internal runs of whitespace to one space, Unicode NFC) and compared
  case-insensitively.
- **FR-005**: Each participant in the list MUST have a "Remove" control; removing a participant
  MUST also remove every exclusion rule that names them.
- **FR-006**: The system MUST allow at most 50 participants per event.
- **FR-007**: The draw control MUST stay disabled, with an explanation, until there are at least
  3 participants.

**Exclusion rules**

- **FR-008**: Users MUST be able to switch exclusion rules on or off before the draw; when off,
  saved rules are kept but MUST NOT affect the draw. The switch is locked after the draw
  (FR-031).
- **FR-009**: An exclusion rule names two different participants and is always two-way: neither
  may draw the other. One-way rules are out of scope.
- **FR-010**: The system MUST refuse self-pairs and duplicate rules (in either order), and
  MUST allow at most 200 rules per event.

**Draw**

- **FR-011**: A draw MUST assign every participant exactly one recipient and make every
  participant the recipient of exactly one giver.
- **FR-012**: No participant may be assigned to themselves.
- **FR-013**: Every active exclusion rule MUST be respected.
- **FR-014**: If no assignment satisfies FR-011–FR-013, the system MUST show a clear,
  plain-language error, MUST save nothing, and SHOULD name the participant(s) most constrained.
- **FR-015**: The system MUST NOT report "impossible" when a valid assignment exists.
- **FR-015a**: Any assignment meeting FR-011–FR-013 is acceptable: two participants MAY draw
  each other, and the assignment need not form a single closed loop. (Replaced by 006 FR-001: people
  draw each other only when the rules leave no other way.)
- **FR-016**: Draw results MUST be random: repeated draws on the same group produce varied
  assignments, and the outcome is not predictable from participant order.
- **FR-017**: The draw outcome for a feasible group of up to 50 participants MUST be available
  within 1 second on a typical phone.

**Reveal (pass-and-play)**

- **FR-018**: After a draw, the system MUST show a reveal screen listing participant names only;
  no assignment is visible by default.
- **FR-019**: Selecting a name MUST open a confirmation "Are you sure you are [Name]?" before
  anything is revealed.
- **FR-020**: On confirmation, the system MUST reveal, with an animation, the recipient's name,
  the event budget, the exchange date and the recipient's wishlist notes.
- **FR-021**: A "Hide & Next Person" control MUST clear the reveal and return to the name list.
- **FR-022**: An open reveal MUST NOT survive a page refresh or app reopen.
- **FR-023**: The system MUST record which participants have viewed their assignment and mark
  them in the list without revealing anything else.
- **FR-023a**: The system MUST record which participants have been sent a share item and show a
  "sent" marker next to their name, separate from the "viewed" marker. A participant is marked
  when the organizer uses "Copy link" (including the manual-copy fallback), "Email", or
  confirms "Copy message" for them; cancelling "Copy message" marks nothing. The marker shows
  only that something was shared, never what, and does not prove the person received it.
  Editing event details or participants after sharing MUST NOT clear or change sent markers
  (selective clearing would reveal who drew whom); only "Reset draw" and "Start new event" do.
- **FR-024**: A participant MAY reveal their assignment again any number of times; each reveal
  requires the same confirmation.
- **FR-025**: The system MUST NOT offer any view, export or share item that shows more than one
  participant's assignment at once, for the organizer or anyone else.

**Remote sharing**

- **FR-026**: For each participant the reveal screen MUST offer share options: "Copy link" (their
  secret link only, no result text) and "Copy message" (a plain-text result: greeting, recipient
  name, budget, exchange date, recipient's wishlist notes and, when not local-only, the secret
  link). Neither displays the assignment on screen. "Copy message" MUST first show the
  confirmation "This copies [Name]'s secret. Don't read it. Continue?"
- **FR-026a**: Opening a secret link MUST show a stand-alone reveal page for that one participant
  with the same confirmation and reveal animation as pass-and-play; it MUST NOT read, change or
  display the organizer's stored event on that device.
- **FR-026b**: For participants with an email, an "Email" action MUST open the device's mail app
  with recipient, subject and a short message containing only the secret link prefilled; the
  message MUST NOT contain the result. The system MUST NOT send email itself. When the secret
  link is longer than 2,000 characters, "Email" MUST stay enabled and show the warning "This
  link is long and some mail apps may cut it. If it doesn't work, use Copy link instead."
- **FR-026c**: When the app is served from an address other devices cannot reach (the local
  machine), "Copy link" and "Email" MUST be disabled with the explanation "Secret links only
  work when the app is online at a public address", and "Copy message" MUST leave the link out.
- **FR-026d**: Every secret link MUST record the date it was shared, and the stand-alone page
  MUST show it with the hint "If your organizer redrew since then, ask for a new link".
- **FR-026e**: Opening or pasting a secret link MUST show the stand-alone page even when the app
  is already open in that tab.
- **FR-027**: A share item MUST contain only one participant's own assignment plus event details;
  it MUST NOT contain other participants' assignments.
- **FR-028**: Any shared link MUST keep its data out of the part of the address sent to servers
  (constitution III).
- **FR-029**: When clipboard access fails, the system MUST show the text in a selectable field.

**Persistence & lifecycle**

- **FR-030**: Event, participants, rules, draw, viewed markers and sent markers MUST persist on
  the device and be restored on refresh or reopen.
- **FR-031**: After a draw, adding or removing participants, changing rules and the exclusions
  switch MUST be locked. A "Manage event" area on the reveal screen lists participants and rules
  read-only (never pairings) and offers a confirmed "Reset draw", which discards pairings,
  viewed markers and sent markers.
- **FR-032**: Event details, and each participant's email, wishlist notes and name, MUST remain
  editable after a draw without a redraw; a name edit shows the note "Links you already sent
  still show the old name".
- **FR-033**: "Start new event" MUST, after confirmation, clear all stored data.
- **FR-034**: Corrupt, unrecognised or unavailable storage MUST produce a clear recovery message
  rather than a broken screen. The recovery screen MUST offer "Copy saved data" and a
  confirmed "Start fresh"; nothing is deleted without confirmation.

**Experience**

- **FR-035**: The interface MUST use the festive palette (deep evergreen, warm red, cream, gold)
  and a card-flip or similar reveal animation; with reduced-motion preference the reveal uses a
  simple fade.
- **FR-036**: All flows MUST be operable by keyboard and screen reader, with focus moved into and
  out of dialogs and reveals, and errors announced.
- **FR-037**: Layouts MUST work from 360 px wide screens to desktop.

### Key Entities

- **Event**: the gift exchange. Name, exchange date, budget, whether exclusion rules are on,
  creation time. Exactly one active event at a time.
- **Participant**: a person in the exchange. Stable identifier, name, optional email, optional
  wishlist notes.
- **Exclusion Rule**: an unordered pair of two different participants who must not draw each
  other.
- **Draw**: the result. A mapping from each giver to one recipient, the time it was made, and
  which participants have viewed their assignment (viewed markers) and which have been sent a
  share item (sent markers). The saved data as a whole
  carries a version so it can be migrated.
- **Share Item**: a self-contained secret link or result message for one participant: their
  name, their recipient's name and wishlist, event name, date and budget, and the share date.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An organizer can set up an event with 6 participants and complete a draw in under
  3 minutes on first use, without instructions (checked by timing one first-time user during
  the walkthrough).
- **SC-002**: Across 10,000 automated draws on assorted groups and rule sets, 100% satisfy
  FR-011–FR-013, and 100% of impossible configurations are reported as impossible.
- **SC-003**: Each participant can go from tapping their name to seeing their assignment and
  hiding it again in under 20 seconds (timed during the walkthrough).
- **SC-004**: At no point in the pass-and-play flow is more than one participant's assignment
  visible on screen.
- **SC-005**: After a refresh or browser restart, 100% of saved event data and pairings are
  restored.
- **SC-006**: Every flow can be completed with keyboard only, and all text meets WCAG 2.1 AA
  contrast.

## Assumptions

- The organizer may also be a participant and has no special identity in the app; the confirmation
  step is an honour system, not authentication.
- One device holds the event; there is no sync between devices or user accounts.
- The app never sends email itself; an email address is used only to prefill the organizer's own
  mail app (FR-026b).
- One active event at a time; "Start new event" replaces it.
- English-only copy for this version.
- Dates are calendar dates in the device's local time zone; "in the past" means before today
  on that device.
- "Secret link" is the brief's "invite link"; the app uses the term "secret link".
- Anyone holding the organizer's device or a share link can technically read what it contains;
  the app protects against accidental spoilers, not against a determined snoop.
