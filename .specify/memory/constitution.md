# Secret Santa Generator Constitution

## Core Principles

### I. Surprise Is Sacred

- No screen shown by default MAY display another person's assignment. Pairings are hidden
  unless one participant has explicitly asked to see their own.
- A reveal MUST require a deliberate confirmation step and MUST be dismissible in one action
  that leaves nothing on screen.
- Shared text or links meant for one participant MUST carry only that participant's own
  assignment, never the full pairing list. A link shared with the whole group, and an invite link
  for one person, MUST carry no assignment at all.
- The server MUST give a signed-in account only the assignment of the participant that account has
  claimed, plus that recipient's wishlist. No endpoint MAY return the full pairing list to anyone,
  the organizer included.

Rationale: the product's only job is to keep the secret. A leak cannot be undone.

### II. Correct Draw or No Draw

- Every draw MUST give each participant exactly one recipient and exactly one giver, with no
  self-assignment and with every exclusion rule respected.
- If no valid assignment exists, the app MUST say so clearly and MUST NOT produce a partial or
  rule-breaking result.
- Feasibility detection MUST be exact: the app MUST NOT report "impossible" when a valid
  assignment exists.
- Draws MUST use a cryptographically secure random source where the platform provides one.

Rationale: a wrong draw is worse than no draw, because nobody finds out until the party.

### III. Private by Design, Minimal Backend

- A minimal serverless backend MAY exist only to hold an event's shared state (its details,
  participants, name claims, wishlists, exclusions and assignments) and the accounts that take part
  in it. It MUST NOT hold anything else.
- Everyone signs in with an email address and a one-time code sent to it. The email address MUST be
  the only personal data an account holds; what else is stored for it is limited to its sign-in
  sessions and the events it organizes or plays in.
- An email address MUST be used only for signing in. It MUST NOT be shown to anyone but its owner,
  the organizer included.
- One-time codes MUST be short-lived, single-use and limited in attempts, and codes and session
  secrets MUST be stored only as hashes.
- There MUST be no passwords, analytics, advertising or third-party tracking.
- Event data MUST be deleted automatically after the event (the retention period is set in the
  spec) and MUST be deletable earlier by the organizer. An account MUST be deletable at any time by
  its owner and MUST be deleted automatically after a period without use set in the spec.
- Personal data, codes and session secrets MUST NOT be placed in the query string of an http(s) URL
  or in server logs. Event and invite identifiers in links MUST be unguessable.
- Data MUST travel only over HTTPS or an equally encrypted connection to the app's own backend. The
  one exception is the mail service that delivers sign-in codes, which MUST receive nothing but the
  recipient's address and the code message.
- The sending mail account may keep copies of the codes it sent. It MUST be used for nothing else,
  MUST be open only to the project owner, and MUST delete its sent mail automatically within 31 days.

Rationale: names, wishlists and email addresses are personal data. An account lets people find
their events again on any device, and an email address is the least that makes this possible, so
the backend holds that and nothing more, for the shortest time.

### IV. Tested Core Logic (NON-NEGOTIABLE)

- The draw algorithm, validation rules, persistence (load/save/migrate), share-link
  encoding/decoding, server API handlers and the server store layer MUST be pure or injectable
  modules with automated unit tests written before or alongside the implementation. API tests
  MUST cover authorization (a signed-in account can read and change only what its role in the event
  allows) and sign-in (expired, reused, wrong and exhausted codes are refused).
- The draw tests MUST cover: minimum group size, self-exclusion, exclusion rules, impossible
  configurations, and a randomized property test over many runs.
- UI code MAY rely on manual verification, but every user story MUST have a written acceptance
  scenario that can be walked through by hand.

Rationale: the logic is small, critical and easy to get subtly wrong; tests are cheap here.

### V. Accessible & Responsive

- The app MUST be usable by keyboard alone and by screen readers (labelled controls, focus
  management for dialogs and reveals, live-region announcements for errors).
- Text and controls MUST meet WCAG 2.1 AA contrast against the festive palette.
- Animations MUST respect `prefers-reduced-motion`.
- Layouts MUST work from 360 px wide phones up to desktop; each participant uses their own
  phone, so every participant screen is phone-first.

Rationale: everyone in the group, of every age and ability, opens the app on whatever phone they
have.

### VI. Festive, Not Fragile

- The visual language uses the defined palette (deep evergreen, warm red, cream, gold) and
  smooth reveal motion, but decoration MUST NOT obstruct content, slow interaction, or carry
  meaning on colour alone.
- Every destructive action (remove participant after draw, reset draw, delete an event, delete an
  account) MUST ask for confirmation.
- Data written to localStorage or to the server store MUST be versioned; corrupt, unknown or
  unreachable data MUST fail safe to a clear recovery message instead of a blank or broken
  screen.

Rationale: delight is the point of the product, but never at the cost of losing the draw.

### VII. Simplicity

- Prefer the smallest stack that meets the spec; every dependency MUST be justified in the plan.
- No feature beyond the approved spec without a spec amendment (YAGNI).

Rationale: a one-evening tool should stay easy to run, read and change.

## Technical Constraints

- Delivery: a static single-page application plus a small serverless API, deployed together on
  Vercel. The whole app MUST run locally with one documented command.
- Styling: Tailwind CSS; behaviour: vanilla JavaScript or React, as chosen and justified in the
  plan.
- Persistence: shared event state lives in one server store chosen and justified in the plan.
  The device keeps only its own sign-in session and cached state; whatever it keeps in
  `localStorage` sits under a single namespaced, versioned key.
- Mail: sign-in codes are the only emails the app sends, through one mail account that belongs to
  the project owner. The sender MUST be replaceable by configuration.
- Browser support: current and previous major versions of Chrome, Edge, Firefox and Safari
  (desktop and mobile).
- Language: user-facing copy in English, kept in one place so it can be translated later.

## Development Workflow & Quality Gates

- Work follows Spec Kit: constitution → specify → clarify → plan → tasks → analyze → implement.
  Implementation MUST NOT start while the spec has open `[NEEDS CLARIFICATION]` markers or the
  analysis reports CRITICAL issues.
- A change is done when: it builds with no warnings, all unit tests pass, and its user story's
  acceptance scenarios have been walked through once with one piece of proof (screenshot or
  test output).
- Each plan MUST include a Constitution Check against Principles I–VII and justify any
  deviation in its Complexity Tracking table.

## Governance

- This constitution supersedes other practices for this project. Specs, plans and tasks MUST
  comply with it; reviewers check compliance before implementation starts.
- Amendments are made by editing this file with a Sync Impact Report, and require the project
  owner's approval.
- Versioning: MAJOR for removing or redefining a principle, MINOR for adding a principle or
  section or materially expanding guidance, PATCH for wording fixes.
- Runtime guidance for agents lives in `CLAUDE.md`.

**Version**: 3.0.0 | **Ratified**: 2026-12-08 | **Last Amended**: 2026-12-23
