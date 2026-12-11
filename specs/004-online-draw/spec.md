# Feature Specification: Online Draw (each person on their own phone)

**Feature Branch**: `004-online-draw`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Online draw, DrawNames-style (replaces pass-and-play). An organizer
creates an event (name, date, budget, optional exclusions) and adds participants' names. The
organizer shares ONE group link (e.g. in a WhatsApp group). Each participant opens it on their
own phone, picks their own name from the list (a claimed name locks and the phone is remembered;
the organizer can reset a wrong claim), and may add a wishlist for themselves. When the organizer
draws, each participant sees on their own phone only whom they give to, plus that person's
wishlist. The organizer is usually also a participant and must never see other pairings.
Pass-and-play on one phone is removed. A minimal serverless backend on Vercel holds the shared
event state; no accounts, no analytics; data auto-deleted after the event (constitution 2.0.0)."

## Clarifications

### Session 2026-12-11

- Q: May the organizer draw before every name is claimed? → A: No. Draw is enabled only when
  every name has been claimed, so after the draw no free name is left for someone else to take
  and see that person's match.
- Q: Who can see a participant's wishlist? → A: Only the participant and, after the draw, the
  one person who drew them. The organizer sees only whether a wishlist exists.
- Q: After the draw, how is a reset name protected so that no one else can claim it and see that
  person's match? → A: It never becomes free in the group link again. The reset gives the
  organizer a new personal link for that participant, which the organizer sends to them.
- Q: Can one phone take part in several events at once? → A: Yes. The device remembers every
  event it created or joined, and the home screen lists them ("My events") with "New event".
- Q: How do participants learn that the draw has happened? → A: After the draw the organizer view
  offers a ready message ("The names are drawn, open the link to see yours") with the group link,
  to send through the Share sheet or Copy. Open participant pages also update by themselves. No
  push notifications.
- Q: Which language is the interface in? → A: English only, as now; translation is a later,
  separate feature. All strings stay in one place.
- Q: When the organizer is also a participant on the same phone, how are the two kept apart? →
  A: The event has two tabs, "Organize" and "My match". It always opens on "Organize"; the match
  shows only in "My match" after Reveal.
- Q: How do participants join? → A: One group link for everyone; each person picks their own
  name (honor system), and the organizer can reset a wrong claim. (Decided before specifying.)
- Q: Is pass-and-play kept as a fallback? → A: No, it is removed entirely. (Decided before
  specifying.)
- Q: Is a backend allowed? → A: Yes, a minimal one with no accounts or tracking and automatic
  deletion; constitution amended to 2.0.0. (Decided before specifying.)

## Context

Feature 001 shipped a device-only app: the organizer's phone holds the event, and people either
pass that phone around to reveal their match or receive a per-person secret link. The owner
finds passing one phone around a room pointless and wants the flow of sites such as DrawNames:
everyone joins from their own phone, claims their own name, writes a wishlist, and later sees
their match there. Constitution 2.0.0 (2026-12-11) allows a minimal backend for this, with no
accounts or tracking.

This feature replaces 001's User Story 2 (pass-and-play reveal) and User Story 4 (per-person
secret links). Event details, the participant rules, exclusion rules and the draw rules of 001
(FR-001–FR-017) stay as they are unless a requirement below changes them. The intro (features
002 and 003) and the storybook look (feature 003) stay.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Organizer creates an online event and shares one link (Priority: P1)

The organizer opens the app, enters the event name (and optionally the date and budget), adds
everyone's names and creates the event. The app gives them one group link to paste into the
group chat, and a private organizer link that only they keep, to manage the event from any
device.

**Why this priority**: Nothing else can happen until an event exists online and people can reach
it.

**Independent Test**: Create an event with 4 names on one phone. Copy the group link and open it
on a second phone: the event name and the 4 names appear. Open the organizer link on a third
device: the organizer view of the same event appears.

**Acceptance Scenarios**:

1. **Given** a fresh app, **When** the organizer enters an event name and at least 3 names and
   creates the event, **Then** the event is saved online and the app shows the group link with
   Copy and Share actions, and the organizer link with advice to keep it private.
2. **Given** a created event, **When** the organizer reopens the app on the same device, **Then**
   "My events" lists it, and choosing it opens the organizer view.
3. **Given** a created event, **When** anyone opens the group link, **Then** they see the event
   details and the list of names, and nothing that reveals a pairing.
4. **Given** the organizer view, **When** the organizer opens the organizer link on another
   device, **Then** that device also gets the organizer view.

---

### User Story 2 - Participant joins by claiming their own name (Priority: P1)

A participant opens the group link on their own phone, taps their own name and confirms it.
The name is then taken: others see it as joined and cannot choose it. Their phone remembers
them, so next time the link opens straight to their own page. The app also gives them a personal
link to get back in from another device.

**Why this priority**: Claiming is what ties a real person to a name, so each match reaches the
right phone.

**Independent Test**: On phone A, open the group link, pick "Ben" and confirm. On phone B, open
the same link: "Ben" shows as joined and cannot be picked. Reopen the link on phone A: Ben's own
page opens without asking again.

**Acceptance Scenarios**:

1. **Given** the group link with unclaimed names, **When** a participant taps their name,
   **Then** the app asks "Are you [Name]?" and only claims it after they confirm.
2. **Given** a claimed name, **When** someone else opens the group link, **Then** that name shows
   as joined and cannot be selected.
3. **Given** two people confirm the same name at nearly the same moment, **When** both requests
   arrive, **Then** exactly one succeeds and the other sees "This name was just taken" and the
   updated list.
4. **Given** a participant who claimed a name, **When** they reopen the group link on the same
   phone, **Then** their own page opens directly.
5. **Given** a participant who claimed a name, **When** they open their personal link on another
   device, **Then** that device opens their own page too.
6. **Given** someone took the wrong name before the draw, **When** the organizer resets that
   name, **Then** the name becomes free again and the device that claimed it loses access.
7. **Given** a completed draw, **When** the organizer resets a participant's claim, **Then** the
   name stays unselectable in the group link, the old device and personal link lose access, and
   the organizer gets a new personal link to send that participant.

---

### User Story 3 - The draw: everyone sees their match on their own phone (Priority: P1)

When everyone is in, the organizer presses Draw. Each participant's own page then shows whom
they give a gift to, with a reveal they start themselves, plus that person's wishlist. The
organizer, as organizer, never sees any pairing; if they are also a participant, they see only
their own match on their own participant page.

**Why this priority**: This is the reason the app exists.

**Independent Test**: With 4 claimed names, press Draw in the organizer view. On each of the 4
phones, the participant page shows one recipient after the reveal, every recipient is different,
nobody has themselves, and the organizer view shows only who has seen their match.

**Acceptance Scenarios**:

1. **Given** a draw is allowed (see FR-030), **When** the organizer presses Draw, **Then** a
   valid assignment is made once, saved online, and the organizer view says the draw is done
   without showing any pairing.
2. **Given** a completed draw, **When** a participant opens their own page, **Then** they see a
   "Reveal my match" step, and only after pressing it see their recipient's name and wishlist.
3. **Given** a revealed match, **When** the participant presses Hide, **Then** nothing about the
   match remains on screen, and they can reveal it again later.
4. **Given** exclusion rules make a draw impossible, **When** the organizer presses Draw,
   **Then** the app explains why in plain words and saves nothing (001 FR-014).
5. **Given** a completed draw, **When** anyone opens the group link without having claimed a
   name, **Then** they see the event and who has joined, and no pairing.

---

### User Story 4 - Participant writes their own wishlist (Priority: P2)

After claiming their name, a participant can add a wishlist: a few gift ideas, each with an
optional link. They can change it any time, before or after the draw; whoever drew them sees the
current version.

**Why this priority**: Wishlists make the gifts better, but a draw works without them.

**Independent Test**: As Ben, add two wishlist items. After the draw, the participant who drew Ben
sees both items; Ben edits one, and the giver sees the edit on their next view.

**Acceptance Scenarios**:

1. **Given** a claimed participant, **When** they add, edit or remove wishlist items and save,
   **Then** the wishlist is stored online and shown on their own page.
2. **Given** a completed draw, **When** the giver reveals their match, **Then** they see the
   recipient's current wishlist, or "No wishlist yet" when it is empty.
3. **Given** a wishlist item with a link, **When** the giver taps the link, **Then** it opens in
   a new tab, and the app never adds anything to the link.

---

### User Story 5 - Organizer follows and manages the event (Priority: P3)

The organizer view shows, for each name, whether the person has joined, whether they have a
wishlist and, after the draw, whether they have seen their match. Before the draw the organizer
can add, rename and remove names, set exclusion rules and reset a claim. After the draw, changes
that would break the draw ask for confirmation and lead to a redraw. The organizer can delete the
event at any time.

**Why this priority**: Needed to run a real group, but the core flow works without the extras.

**Independent Test**: With 4 names, 2 joined and 1 wishlist, the organizer view shows exactly that.
Reset one claim: that name becomes free. Delete the event after confirming: the group link and
all personal links show "This event no longer exists".

**Acceptance Scenarios**:

1. **Given** an event, **When** the organizer opens the organizer view, **Then** each name shows
   joined or not, wishlist or not, and (after the draw) seen or not, and never a pairing.
2. **Given** a completed draw, **When** the organizer removes or adds a participant, **Then** the
   app warns that everyone's match will change and only proceeds after confirmation; removing
   redraws at once, adding cancels the draw until the new person has joined.
3. **Given** any event, **When** the organizer deletes it and confirms, **Then** all of its data
   is removed online and every link to it shows that the event no longer exists.

---

### Edge Cases

- A participant clears their browser or changes phone: they use their personal link. If they lost
  it, the organizer resets their claim: before the draw they claim their name again; after the
  draw the organizer sends them the new personal link (FR-015).
- An outsider gets the group link and claims a free name: the real person sees the name taken
  and asks the organizer, who resets it (honor system, as chosen by the owner).
- The organizer renames a participant after they claimed: the claim stays with the participant.
- The organizer removes a participant who has claimed: their device loses access, and their
  wishlist is deleted with them.
- The organizer loses the organizer link and clears the organizer device: the event cannot be
  managed any more and is deleted automatically at the end of its retention period.
- The network drops or the server is unreachable: every screen says so in plain words and offers
  Retry; nothing claims, saves or draws twice when Retry is pressed.
- A link to an expired or deleted event: a clear "This event no longer exists" page with a way
  to start a new event.
- A reveal is open when the organizer redraws: the open reveal closes, and the participant sees
  that the draw has changed before revealing again.
- The old device-only event from feature 001 is still in the browser: see FR-061.

## Requirements *(mandatory)*

### Functional Requirements

**Event and organizer access**

- **FR-001**: The organizer MUST be able to create an event with the details and participant
  rules of 001 (FR-001–FR-007: name, optional date and budget, 3–50 unique names). Participant
  email and organizer-written wishlist notes from 001 are removed: people write their own
  wishlists (FR-020).
- **FR-002**: Creating an event MUST store it online and give the organizer two links: a group
  link for everyone and a private organizer link. Both MUST be unguessable.
- **FR-003**: The device that created the event MUST remember the organizer access, so the app
  opens into the organizer view there.
- **FR-004**: Opening the organizer link on any device MUST grant organizer access on that
  device.
- **FR-005**: The organizer view MUST offer Copy and the device's Share sheet for the group link.
- **FR-006**: A device MUST remember every event it created or joined, in any role. Opening the
  app without a link MUST show "My events": each event's name and date and the device's role in
  it (organizer, participant, or both), plus "New event". With no remembered events it opens
  event creation directly.
- **FR-007**: The device MUST be able to forget an event from "My events" after confirmation;
  this removes only the device's own access, not the event.
- **FR-008**: When a device holds both organizer access and a participant claim for one event,
  the event MUST show two tabs, "Organize" and "My match", and MUST always open on "Organize".
  The organizer tab MUST never show the device's own match; it appears only in "My match" after
  "Reveal my match" (FR-033).

**Joining**

- **FR-010**: Opening the group link MUST show the event details and the participant names, each
  marked as joined or free.
- **FR-011**: Selecting a free name MUST ask "Are you [Name]?" and claim it only after
  confirmation.
- **FR-012**: A name MUST be claimable by only one device at a time; simultaneous claims MUST
  result in exactly one success and a clear message for the others.
- **FR-013**: A successful claim MUST be remembered on that device, so the group link opens the
  participant's own page directly and the event appears in "My events" (FR-006).
- **FR-014**: After claiming, the participant MUST be offered a personal link that opens their
  own page on any device. It MUST be unguessable and MUST NOT contain their match.
- **FR-015**: The organizer MUST be able to reset any claim; the device(s) that held it MUST lose
  access to that participant's page, and any personal link issued for it MUST stop working.
  Before the draw, a reset name becomes free in the group link again. After the draw, a reset
  name MUST NOT become selectable in the group link; instead the organizer receives a new
  personal link for that participant to send them privately.

**Wishlists**

- **FR-020**: A claimed participant MUST be able to create and edit their own wishlist: up to 20
  items, each with a title (1–80 characters) and an optional web link (http or https only).
- **FR-021**: A wishlist MUST be editable before and after the draw; the giver MUST see the
  latest saved version.
- **FR-022**: A participant's wishlist MUST be visible only to the participant themselves and,
  after the draw, to the one participant who drew them. The organizer view shows only whether a
  wishlist exists, never its items.
- **FR-023**: Wishlist links MUST open in a new tab, and MUST be shown as plain text links,
  never fetched or previewed by the app.

**Draw and reveal**

- **FR-030**: The Draw control in the organizer view MUST be enabled only when every name in
  the event has been claimed (and the 001 minimum of 3 participants is met); until then it MUST
  say how many names are still free. After the draw no name is ever free in the group link: a
  reset works through a new personal link (FR-015), and adding a participant cancels the draw
  (FR-041), so the new name is claimed before anyone draws again.
- **FR-031**: The draw MUST follow 001 FR-011–FR-017 (exactly one recipient and giver each, no
  self-match, exclusions respected, exact feasibility, secure randomness) and MUST be made once,
  in one place, so every participant sees the same result.
- **FR-032**: No screen, link or message available to the organizer MUST show any pairing.
  A device MUST receive only the match of the participant it has claimed.
- **FR-033**: A participant's page MUST show the match only after a deliberate "Reveal my match"
  action, and MUST offer Hide, which leaves nothing about the match on screen. The match MUST
  NOT appear in the page title, in a notification or in any link. On the participant's own
  device, this deliberate press is the confirmation step constitution Principle I requires; the
  "Are you [Name]?" confirmation happens once, when claiming (FR-011).
- **FR-034**: The system MUST record when each participant first reveals their match and show
  this in the organizer view as "seen", without the pairing.
- **FR-035**: After the draw, the organizer view MUST offer a ready message announcing the draw,
  containing the event name and the group link and no pairing, with Copy and the device's Share
  sheet. The app MUST NOT send notifications itself.

**Organizer management**

- **FR-040**: Before the draw, the organizer MUST be able to add, rename and remove names, edit
  event details, manage exclusion rules (001 FR-008–FR-010) and reset claims.
- **FR-041**: After the draw, adding or removing a participant, or changing exclusion rules,
  MUST warn that every match will change, and MUST proceed only after confirmation. Removing a
  participant or changing rules redraws at once. Adding a participant cancels the draw: the
  event returns to joining, the new name can be claimed, and the organizer draws again
  (FR-030). Renaming and editing event details MUST NOT change the draw.
- **FR-042**: The organizer MUST be able to delete the event after confirmation; all its data
  MUST then be removed online, and every link to it MUST show "This event no longer exists".

**Privacy and data lifetime**

- **FR-050**: Event data MUST be deleted automatically 30 days after the exchange date, or 60
  days after the event was created when it has no date.
- **FR-051**: The app MUST NOT ask for an email, phone number, password or account; names and
  wishlists are the only personal data.
- **FR-052**: No personal data MUST appear in the query string of any address; link identifiers
  MUST NOT reveal names.
- **FR-053**: The app MUST NOT use analytics, advertising or third-party tracking.

**Removed from feature 001**

- **FR-060**: The pass-and-play reveal on one device (001 User Story 2, FR-018–FR-024) and
  per-person secret links with email sharing (001 User Story 4, FR-026–FR-029) MUST be removed.
- **FR-061**: If an old device-only event from feature 001 is found in the browser, the app MUST
  tell the organizer once that events now live online, and offer to start a new online event
  prefilled with the old event's details, names and exclusion rules, or to discard the old event
  after confirmation.

**Resilience and quality**

- **FR-070**: When the server cannot be reached or returns an error, every screen MUST say so in
  plain words and offer Retry; retrying a claim, a save or a draw MUST NOT apply it twice.
- **FR-071**: Changes made on one device (a claim, a wishlist save, a draw) MUST appear on other
  open devices without a manual reload within 30 seconds, or at once after a reload.
- **FR-072**: All screens MUST keep the storybook look (feature 003), work from 360 px wide
  phones to desktop, be usable by keyboard and screen reader, and respect reduced motion
  (constitution V).

### Key Entities

- **Event**: name, optional exchange date and budget, exclusion-rule switch, draw state, created
  date and deletion date. Reached by its group link; managed through organizer access.
- **Organizer access**: the secret that grants the organizer view of one event; held by the
  devices that created the event or opened the organizer link.
- **Device memory**: on each device, the list of remembered events with the organizer access
  and/or participant claim it holds for each; never shared with the server as a list.
- **Participant**: a name in an event (unique, 1–40 characters); joined or free; may own one
  wishlist.
- **Claim**: the link between a participant and the device(s) that confirmed being them; reset
  by the organizer.
- **Wishlist item**: a title and an optional web link, owned by one participant.
- **Exclusion rule**: two participants who must not draw each other (as in 001).
- **Assignment**: for each participant, the one participant they give to; never readable as a
  whole by anyone.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An organizer can create an event with 10 names and have the group link copied in
  under 3 minutes.
- **SC-002**: A participant can go from tapping the group link to having claimed their name in
  under 30 seconds and two taps after the page loads.
- **SC-003**: In 1,000 automated draws over varied groups, every result satisfies the draw rules,
  and no participant or organizer request ever returns more than one participant's match.
- **SC-004**: Once the organizer presses Draw, every participant can see their match on their
  own phone within 30 seconds.
- **SC-005**: No event data remains retrievable after the event is deleted or its retention
  period ends.
- **SC-006**: A group of 10 people, each on their own phone, completes join, wishlist and reveal
  without the organizer needing to explain the steps.

## Assumptions

- Participants open links on smartphones with a current browser and an internet connection;
  offline use is out of scope now that pass-and-play is removed.
- The organizer shares the group link themselves (chat, message, email); the app sends no
  messages and stores no contact details.
- Anyone holding the group link can claim a free name (honor system, chosen by the owner); the
  organizer's claim reset is the remedy for a wrong claim.
- The organizer may or may not be a participant. When they are, they claim their name through
  the group link like everyone else, and their participant page is the "My match" tab (FR-008).
- Participants cannot add themselves to the list; only the organizer adds names.
- One organizer per event; co-organizers are out of scope.
- A live "everyone reveals together" moment is out of scope; each person reveals when they
  choose.
- The 30-day and 60-day retention periods are reasonable defaults the plan may refine within
  constitution III.
- The user interface stays in English, with all strings in one place (clarified 2026-12-11);
  translation, including Azerbaijani, is out of scope for this feature.
