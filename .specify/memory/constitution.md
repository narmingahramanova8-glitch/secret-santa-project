<!--
Sync Impact Report
- Version change: 1.0.0 → 1.0.1 (PATCH: Principle III wording clarified for mailto: links)
- Prior: (template) → 1.0.0
- Principles defined: I. Surprise Is Sacred; II. Correct Draw or No Draw; III. Client-Only & Private;
  IV. Tested Core Logic; V. Accessible & Responsive; VI. Festive, Not Fragile; VII. Simplicity
- Added sections: Technical Constraints; Development Workflow & Quality Gates
- Removed sections: none
- Deferred TODOs: none
-->

# Secret Santa Generator Constitution

## Core Principles

### I. Surprise Is Sacred

- No screen shown by default MAY display another person's assignment. Pairings are hidden
  unless one participant has explicitly asked to see their own.
- A reveal MUST require a deliberate confirmation step and MUST be dismissible in one action
  that leaves nothing on screen.
- Shared text or links meant for one participant MUST carry only that participant's own
  assignment, never the full pairing list.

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

### III. Client-Only & Private

- The app MUST run entirely in the browser with no backend, account, analytics, or third-party
  tracking.
- Participant data MUST stay on the device (localStorage) except when a user explicitly copies
  or shares it.
- Personal data MUST NOT be placed in the query string of an http(s) URL; any shareable payload
  MUST live in the URL fragment (after `#`) so it is not sent to a server. A `mailto:` link is
  handed to the user's own mail app, not a server, and MAY carry a prefilled message.

Rationale: names, emails and wishlists are personal data; the simplest way to protect them is
never to collect them.

### IV. Tested Core Logic (NON-NEGOTIABLE)

- The draw algorithm, validation rules, persistence (load/save/migrate) and share-link
  encoding/decoding MUST be pure modules with automated unit tests written before or alongside
  the implementation.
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
- Layouts MUST work from 360 px wide phones up to desktop; pass-and-play is phone-first.

Rationale: pass-and-play means everyone in the room, of every age and ability, uses one device.

### VI. Festive, Not Fragile

- The visual language uses the defined palette (deep evergreen, warm red, cream, gold) and
  smooth reveal motion, but decoration MUST NOT obstruct content, slow interaction, or carry
  meaning on colour alone.
- Every destructive action (remove participant after draw, reset draw, start a new event) MUST
  ask for confirmation.
- Data written to localStorage MUST be versioned; corrupt or unknown data MUST fail safe to a
  clear recovery message instead of a blank or broken screen.

Rationale: delight is the point of the product, but never at the cost of losing the draw.

### VII. Simplicity

- Prefer the smallest stack that meets the spec; every dependency MUST be justified in the plan.
- No feature beyond the approved spec without a spec amendment (YAGNI).

Rationale: a one-evening tool should stay easy to run, read and change.

## Technical Constraints

- Delivery: a static single-page application that runs locally with one documented command and
  can be served from any static host.
- Styling: Tailwind CSS; behaviour: vanilla JavaScript or React, as chosen and justified in the
  plan.
- Persistence: `localStorage` only, under a single namespaced, versioned key.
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

**Version**: 1.0.1 | **Ratified**: 2026-12-08 | **Last Amended**: 2026-12-08
