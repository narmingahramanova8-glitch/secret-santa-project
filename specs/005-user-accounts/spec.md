# Feature Specification: Accounts for Everyone (sign in with an email code)

**Feature Branch**: `005-user-accounts`

**Created**: 2026-12-23

**Status**: Approved by the owner on 2026-12-23

**Input**: User description: "User accounts for everyone. Every person, organizer and participant,
signs in with an email address and a 6-digit one-time code sent by email (no passwords, codes sent
from a dedicated Gmail account). A claimed name and an organized event belong to the account instead
of the device, so 'My events' shows both on any device after signing in. The organizer link and the
personal link are removed; only the group link stays. Before the draw a reset frees the name; after
the draw the organizer gets a one-time invite link for the right person. The organizer never sees
participants' email addresses. Accounts can be deleted, and are deleted automatically after 12 months
without use. No notification emails."

## Clarifications

### Session 2026-12-23

Decided by the owner:

- Q: Should the app have accounts? → A: Yes. This reverses the "no accounts" rule; the constitution
  is amended to 3.0.0.
- Q: Who needs an account? → A: Everyone, organizers and participants.
- Q: How do people sign in, and what sends the codes? → A: An emailed code, sent from a free, separate
  Gmail account. No domain is bought for now.

Settled while checking the spec, and approved with it:

- Q: Gmail keeps a copy of every email it sends. Does that break the privacy promise? → A: It is a
  stated exception with limits (FR-048): a mailbox used for nothing else, open only to the owner, that
  deletes its sent mail by itself.
- Q: What is a name that was reset after the draw, until the right person takes it? → A: It keeps its
  place and its match, and waits for its invite (FR-032, FR-036). If the draw itself is cancelled, it
  becomes free like any other name (FR-037).

## Context

Feature 004 has no accounts. A secret in a link, remembered by the phone, proves who someone is. That
has three costs: an organizer who loses both the link and the phone's memory can never manage the
event again; anyone who gets the organizer link becomes the organizer; and "My events" differs on
every device.

This feature gives each person an account, so access follows the person instead of the phone. It
replaces the access parts of 004: FR-002 to FR-004, FR-006, FR-007, FR-010, FR-012 to FR-015,
FR-051 and, where they mention a device, FR-008, FR-030, FR-032 and FR-040. Everything else in 004
stays: creating an event, choosing a name, wishlists, exclusions, the draw, the reveal, redraws and
event deletion.

The sending account, with its daily limit and its own copies of sent mail, is the reason FR-007, FR-008
and FR-048 exist.

## Approaches considered

| Approach | Trade-off | Outcome |
|----------|-----------|---------|
| Emailed code, sent from Gmail | Free, works for any email address and in every browser. The sender is a `gmail.com` address, codes may land in spam, and there is a daily sending limit. | **Chosen** |
| Emailed code, sent from an own domain | Better delivery and a proper sender name, but about 10–12 US dollars a year. | Possible later without changing accounts (FR-009) |
| Google sign-in | Free and one tap, but only for people with a Google account, and Google blocks it inside other apps' built-in browsers. | Rejected |
| Email and password | Resetting a forgotten password needs email anyway, and passwords have to be protected. | Rejected |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in with an emailed code (Priority: P1)

A person enters their email address, receives a 6-digit code, types it in and is signed in. The first
sign-in creates the account; there is no separate registration. The phone stays signed in, so they
rarely see this step again.

**Why this priority**: Every other story depends on knowing which account is asking.

**Independent Test**: Sign in on one phone with a new address. Close the browser, open the app again:
still signed in. Sign out: the sign-in screen appears and nothing from the account is visible.

**Acceptance Scenarios**:

1. **Given** a signed-out visitor, **When** they enter a valid email address and continue, **Then** a
   6-digit code is sent to it and the app asks for the code, showing which address it went to.
2. **Given** the code step, **When** they enter the right code, **Then** they are signed in and land on
   the page they originally opened.
3. **Given** the code step, **When** they enter a wrong code, **Then** the app says so and lets them try
   again; after 5 wrong tries that code stops working and they must ask for a new one.
4. **Given** a code older than 10 minutes, or one already used, **When** it is entered, **Then** it is
   refused with an offer to send a new one.
5. **Given** a person who leaves the browser to read the email, **When** they return and the page has
   reloaded, **Then** they are still on the code step for the same address.
6. **Given** a mistyped address, **When** they choose "Use a different email", **Then** they return to
   the email step.

---

### User Story 2 - My organized events follow my account (Priority: P1)

An organizer signs in and creates an event. The event belongs to their account: they can manage it
from any device by signing in, and nobody else can. There is one link to share, the group link.

**Why this priority**: This fixes the biggest risk of 004, losing an event together with its link.

**Independent Test**: Create an event on a phone. Sign in with the same address on a computer: "My
events" lists it and it can be managed there. Sign in with another address and open the group link:
no organizer controls appear.

**Acceptance Scenarios**:

1. **Given** a signed-in person, **When** they create an event, **Then** it is stored as theirs and the
   app shows only the group link, with Copy and Share.
2. **Given** an organizer signed in on a second device, **When** they open the app, **Then** "My events"
   lists every event they organize or play in, with their role in each.
3. **Given** an event, **When** a different account opens its group link, **Then** that account can never
   see or use the organizer controls.

---

### User Story 3 - Join and see my match from any device (Priority: P1)

A participant opens the group link, signs in, and picks their name. The name belongs to their account.
After the draw they can reveal their match on any device where they are signed in.

**Why this priority**: The draw waits for everyone, so joining has to stay easy.

**Independent Test**: Join as "Ben" on a phone. Sign in with the same address on a laptop: Ben's page
opens, and after the draw the match can be revealed on both, and nowhere else.

**Acceptance Scenarios**:

1. **Given** a signed-out visitor, **When** they open the group link, **Then** they see the event's name
   and date and the sign-in step, and no participant names.
2. **Given** they have just signed in from the group link, **When** the event opens, **Then** they see the
   names and can pick a free one, confirming "Are you [Name]?" as in 004.
3. **Given** a person who has claimed a name, **When** they open the group link or "My events" on any
   signed-in device, **Then** their own page opens without choosing a name again.
4. **Given** an account that already has a name in an event, **When** it tries to take a second one,
   **Then** it is refused.
5. **Given** a completed draw, **When** a signed-in person without a name in it opens the group link,
   **Then** they are told the names are drawn and to ask the organizer, and see no pairing.

---

### User Story 4 - Fix a wrong claim (Priority: P2)

Someone picks the wrong name, or takes a name that isn't theirs. The organizer resets it so the right
person can have it.

**Why this priority**: Names are still chosen on trust, so mistakes need a remedy, but most groups will
not need it.

**Independent Test**: Before the draw, reset Ben: the name is free and the old account loses it. After
the draw, reset Ana: the organizer gets an invite link; the right person opens it, signs in and has
Ana's page; opening the link again does nothing.

**Acceptance Scenarios**:

1. **Given** an event before the draw, **When** the organizer resets a name after confirming, **Then**
   the name is free, its wishlist is cleared, and the account that held it loses that page at once.
2. **Given** a completed draw, **When** the organizer resets a name after confirming, **Then** the
   organizer gets a one-time invite link to send privately, the match does not change, and the name
   never appears as free in the group link.
3. **Given** an invite link, **When** the right person opens it and signs in, **Then** the app asks "Are
   you [Name]?" and, after they confirm, gives their account the name; the link then stops working.
4. **Given** an unused invite link, **When** the organizer creates a new one for the same name, **Then**
   the earlier link stops working.
5. **Given** a reset name nobody has taken yet, **When** the organizer looks at the event, **Then** that
   name is shown as waiting for its invite to be opened.
6. **Given** a name waiting for its invite, **When** the organizer removes someone else or changes the
   rules after confirming, **Then** the names are drawn again at once and the waiting name gets a new
   match too.
7. **Given** a name waiting for its invite, **When** the organizer adds a person, which cancels the draw,
   **Then** the waiting name is free in the group link and its invite link leads there.

---

### User Story 5 - Control my account (Priority: P3)

A person can see which address they are signed in with, sign out, and delete their account.

**Why this priority**: People must be able to remove their data, but it is not part of the main flow.

**Independent Test**: Delete an account that organizes one event and plays in another. The first event
is gone for everyone; in the second, that name is no longer tied to an account.

**Acceptance Scenarios**:

1. **Given** a signed-in person, **When** they open their account page, **Then** they see their email
   address, "Sign out" and "Delete account".
2. **Given** a person who organizes events, **When** they choose "Delete account", **Then** the
   confirmation names the events that will be deleted for everyone.
3. **Given** they confirm, **When** deletion finishes, **Then** every device is signed out, the app no
   longer stores the email address, and signing in again starts an empty account.

---

### User Story 6 - Keep events made before accounts (Priority: P3)

People who already use an event from the version without accounts do not lose it.

**Why this priority**: It matters only for events that are live when this version is released, and those
expire by themselves.

**Independent Test**: On a phone that organizes an old event and plays in it, sign in: both roles
appear in "My events" and on a second signed-in device.

**Acceptance Scenarios**:

1. **Given** a device that remembers old events, **When** its owner signs in, **Then** those events and
   roles move to the account without further steps.
2. **Given** an old organizer or personal link, **When** someone opens it and signs in, **Then** that role
   moves to their account, and the link cannot give it to a second account.
3. **Given** an old event in which some people have not signed in yet, **When** the organizer looks at it,
   **Then** their names still count as joined and the draw is unchanged.

---

### Edge Cases

- The code does not arrive: the code step suggests checking spam and offers a new code after 60 seconds.
- The daily sending limit is reached, or the mail service is down: the app says a code can't be sent
  right now and to try later. People who are already signed in are not affected.
- Someone requests several codes: only the newest one works.
- Someone enters another person's address: that person receives a code they did not ask for and can
  ignore it. The app never says whether an address already has an account.
- `Ben@Mail.com` and `ben@mail.com` are the same account.
- A link opened inside a chat app's built-in browser: signing in works there too. Opening the event
  later in the normal browser needs one more code, and nothing is lost.
- A shared phone: after signing out, another person can sign in and sees only their own events.
- A session ends while a page is open: the app asks to sign in again and returns to the same page.
- A match is on screen when the person signs out, or when their name is reset: it disappears.
- A person without an email address cannot join. One address holds one name per event, so two people
  cannot share one.
- A participant deletes their account before the draw: the name is free again and its wishlist is
  deleted. After the draw: the wishlist is deleted, the matches stay, and the organizer can create an
  invite link for the name.
- Someone loses access to their email address: they stay signed in where they already are. Otherwise
  the organizer resets their name for a new account. An organizer in this position cannot recover the
  event.
- Two people open the same invite link at once: exactly one gets the name.
- An invite link is opened by an account that already has a name in the event: it is refused and the
  link stays usable for the right person.

## Requirements *(mandatory)*

### Functional Requirements

**Signing in**

- **FR-001**: Creating an event, seeing an event's participant names, claiming a name, and every
  organizer or participant page MUST require being signed in.
- **FR-002**: People MUST sign in by entering an email address and a 6-digit code sent to it. The first
  successful sign-in MUST create the account; nothing is created before the code is confirmed.
- **FR-003**: A code MUST work once, for 10 minutes, and MUST stop working after 5 wrong tries or when a
  newer code is requested.
- **FR-004**: After signing in, the person MUST return to the page they opened, including the group link
  or an invite link. The code step MUST survive a page reload.
- **FR-005**: The code field MUST accept a pasted code and let the phone suggest the code from the
  email.
- **FR-006**: A device MUST stay signed in until the person signs out, the account is deleted, or 90
  days pass without use.
- **FR-007**: A new code for the same address MUST be available only after 60 seconds, and at most 5 per
  hour. Requests MUST also be limited per caller and in total per day, below the mail account's own
  limit.
- **FR-008**: When a code cannot be sent, the app MUST say so and offer to try again. It MUST never show
  the code step as if a code had been sent.
- **FR-009**: The code email MUST contain only the app name, the code, how long it is valid and a line
  saying to ignore it if it was not requested. The sending address MUST be changeable later without
  affecting accounts.
- **FR-010**: The answer to a sign-in request MUST be the same whether or not the address has an account.
- **FR-011**: Email addresses MUST be compared without regard to capital letters or surrounding spaces.

**Events and accounts**

- **FR-020**: An event MUST belong to the account that created it, and only that account may use the
  organizer controls.
- **FR-021**: "My events" MUST list every event the account organizes or plays in, with the role, on
  every device where it is signed in. A signed-in person with no events goes straight to creating one.
- **FR-022**: The organizer link and the personal link MUST be removed. The group link is the only link
  that is always shown.
- **FR-023**: "Forget" in "My events" MUST be removed, because the list now belongs to the account.
- **FR-024**: To a signed-out visitor, a group link MUST show only the event's name and date.

**Joining and resetting**

- **FR-030**: A claimed name MUST belong to one account, and an account MUST hold at most one name per
  event. Simultaneous claims MUST give exactly one success.
- **FR-031**: The organizer MUST be able to reset a name after confirming. The account that held it MUST
  lose access at once and the name's wishlist MUST be deleted; the confirmation MUST say both.
- **FR-032**: Before the draw, a reset name MUST become free. After the draw it MUST NOT; instead the
  organizer MUST get an invite link for that name.
- **FR-033**: An invite link MUST be unguessable, work once, and carry no name, match or email address.
  Opening it MUST ask "Are you [Name]?" before taking the name. It MUST stop working when a newer one
  is created, the draw is cancelled, the name is removed or the event ends. A link that stopped working
  MUST say so and lead to the event's group page while the event exists.
- **FR-034**: The organizer MUST see which reset names are still waiting for their invite to be opened,
  and MUST be able to create a new link for them.
- **FR-035**: Pressing Draw MUST still require every name to be claimed (004 FR-030), now by an account.
- **FR-036**: After the draw, a name without an account (reset, or its account deleted) MUST keep its
  place and count as taken. Removing someone or changing the rules MUST still redraw at once (004
  FR-041), with the waiting name included.
- **FR-037**: When adding a person cancels the draw, every waiting name MUST become free in the group
  link, and the confirmation MUST say so.

**Account and privacy**

- **FR-040**: The account page MUST show the person's own email address and offer "Sign out" and "Delete
  account". It MUST be reachable from every screen while signed in.
- **FR-041**: In the app, an email address MUST be visible only to its owner. No organizer view,
  participant view, link or message may contain it. FR-048 covers the sending mailbox.
- **FR-042**: Email addresses MUST be used only to send sign-in codes. The app MUST NOT send
  notifications, reminders or marketing.
- **FR-043**: Deleting an account MUST ask for confirmation, naming the events that will be deleted. It
  MUST then remove the email address, sign out every device, delete the events it organizes, and
  delete the wishlists of the names it holds. Names in other people's events become free before the
  draw; after the draw the matches stay and the organizer can invite someone to the name.
- **FR-044**: An account not used for 12 months MUST be deleted automatically. An account that organizes
  or plays in an event that still exists MUST NOT be.
- **FR-045**: Signing out MUST remove the account's events, wishlist and match from the device.
- **FR-046**: Codes, invite links and sign-in sessions MUST be stored only in a form that cannot be
  turned back into the original, and MUST never appear in logs.
- **FR-047**: Events keep their retention periods: 30 days after the exchange date, or 60 days after
  creation when there is no date (004 FR-050).
- **FR-048**: The mail account that sends the codes keeps copies of them, with the addresses. It MUST be
  used for nothing else, MUST be open only to the app's owner, and MUST be set up to delete its sent
  mail automatically within 31 days. The setup steps MUST be written down and checked before release.

**Events made before accounts**

- **FR-050**: When a person signs in on a device that remembers events from the version without
  accounts, the roles it holds MUST move to their account.
- **FR-051**: Old organizer and personal links MUST keep working until their events expire: after sign-in
  the role moves to that account, and only the first account to use a link gets it.
- **FR-052**: Moving a role MUST NOT change names, wishlists, the draw or who has seen their match.

**Quality**

- **FR-060**: The sign-in, account and invite screens MUST keep the storybook look, work from 360 px
  wide phones to desktop, be usable by keyboard and screen reader, and respect reduced motion.
- **FR-061**: When the server cannot be reached, every new screen MUST say so and offer Retry. Retrying
  MUST NOT send a second code within 60 seconds or apply a claim twice.

### Key Entities

- **Account**: one email address. Organizes events and holds names in events.
- **Sign-in code**: a 6-digit number for one address, valid briefly and once.
- **Session**: one device being signed in to one account.
- **Event**: as in 004, now owned by one account.
- **Claim**: the tie between one name in an event and one account.
- **Invite**: a one-time way for the right person to take over a name after the draw.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new participant gets from tapping the group link to having claimed their name in under
  2 minutes, including reading the email.
- **SC-002**: A person who is already signed in opens their event page from the group link with no extra
  steps.
- **SC-003**: After signing in on a second device, a person sees the same events and roles as on the
  first, within 10 seconds.
- **SC-004**: In a test of 20 codes to Gmail, Outlook and iCloud addresses, at least 19 arrive within 1
  minute, counting the spam folder.
- **SC-005**: Automated checks of every kind of request show that nobody receives another person's email
  address, another person's match, or participant names while signed out.
- **SC-006**: Automated checks show that wrong, expired, used, replaced and exhausted codes never sign
  anyone in.
- **SC-007**: After an account is deleted, its email address cannot be found anywhere in the app's stored
  data, and no sent code is left in the sending mailbox after 31 days.
- **SC-008**: Every event that exists when this version is released can still be managed and revealed by
  the people in it.

## Assumptions

- Everyone who plays has their own email address and can read it while joining.
- Names are still chosen on trust: an account proves who owns an email address, not that they are Ben.
  The organizer's reset is the remedy, as in 004.
- An organizer who resets a name after the draw could open the invite link with a second address and see
  that match. The person who held the name would notice, because they lose access. This is accepted, as
  in 004.
- The app's owner can already read everything the app stores, including the matches, because they run
  its database. The sending mailbox adds an easier way: whoever can open it could read a fresh code and
  sign in as that person. Everyone in a group therefore trusts the app's owner, and nobody else.
- The owner creates the separate Gmail account and puts its access key into the hosting settings
  themselves. Until then, codes can be tested locally without sending email.
- A group of 50 people joining on one day fits within the mail account's daily limit; the plan confirms
  the exact number.
- At least one event may be live when this version is released, so User Story 6 is included. If the owner
  confirms that none is, it can be dropped.
- Out of scope: passwords, Google or Apple sign-in, notification emails, changing an account's email
  address, more than one organizer per event, handing an event to another organizer, and translation.
