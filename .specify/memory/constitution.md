<!--
Sync Impact Report
- Version change: 1.0.1 → 2.0.0 (MAJOR: Principle III redefined to allow a minimal backend;
  pass-and-play removed from Principle V)
- Modified principles:
  - I. Surprise Is Sacred: adds the rule that no caller, organizer included, can fetch the full
    pairing list from the server
  - III. Client-Only & Private → III. Private by Design, Minimal Backend
  - IV. Tested Core Logic: server API handlers and the store layer join the tested core
  - V. Accessible & Responsive: "pass-and-play is phone-first" → each person on their own phone
  - VI. Festive, Not Fragile: versioning and fail-safe now cover server-stored data too
- Added sections: none
- Removed sections: none
- Changed sections: Technical Constraints (static SPA plus serverless API on Vercel; storage split
  between the server store and the device's localStorage; data retention)
- Deferred TODOs: none
- Approved by the project owner on 2026-12-11 (feature 004: online join, one shared link, minimal
  backend, pass-and-play removed)
-->

# Secret Santa Generator Constitution

## Core Principles

### I. Surprise Is Sacred

- No screen shown by default MAY display another person's assignment. Pairings are hidden
  unless one participant has explicitly asked to see their own.
- A reveal MUST require a deliberate confirmation step and MUST be dismissible in one action
  that leaves nothing on screen.
- Shared text or links meant for one participant MUST carry only that participant's own
  assignment, never the full pairing list. A link shared with the whole group MUST carry no
  assignment at all.
- The server MUST give a device only the assignment of the participant that device has claimed,
  plus that recipient's wishlist. No endpoint MAY return the full pairing list to anyone, the
  organizer included.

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

- A minimal serverless backend MAY exist only to hold an event's shared state: its details,
  participants, name claims, wishlists, exclusions and assignments. It MUST NOT hold anything
  else.
- There MUST be no user accounts, passwords, analytics, advertising or third-party tracking.
  A device proves who it is with an unguessable token issued when it claims a name.
- Event data MUST be deleted automatically after the event (the retention period is set in the
  plan) and MUST be deletable earlier by the organizer.
- Personal data MUST NOT be placed in the query string of an http(s) URL or in server logs.
  Event and claim identifiers in links MUST be unguessable. A `mailto:` link is handed to the
  user's own mail app, not a server, and MAY carry a prefilled message.
- Data MUST travel only over HTTPS to the app's own backend; no other service may receive it.

Rationale: names and wishlists are personal data. Each person joining from their own phone needs
shared state, so the backend holds the least it can, for the shortest time, with no identity
beyond a per-event token.

### IV. Tested Core Logic (NON-NEGOTIABLE)

- The draw algorithm, validation rules, persistence (load/save/migrate), share-link
  encoding/decoding, server API handlers and the server store layer MUST be pure or injectable
  modules with automated unit tests written before or alongside the implementation. API tests
  MUST cover authorization: a token can read and change only what its participant may.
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
- Every destructive action (remove participant after draw, reset draw, start a new event) MUST
  ask for confirmation.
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
  The device keeps only its own claim tokens and cached state in `localStorage`, under a single
  namespaced, versioned key.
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

**Version**: 2.0.0 | **Ratified**: 2026-12-08 | **Last Amended**: 2026-12-11
