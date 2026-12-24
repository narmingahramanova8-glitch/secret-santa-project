# Feature Specification: Mixed Draw and Row Menu

**Feature Branch**: `006-mixed-draw-row-menu`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "In the organizer's Who's playing section, put the rename, reset and remove
options in a kebab menu. Also, I tested with 4 people: I drew Xəyal and Xəyal drew me, and the other two
the same, so it wasn't mixed, it was mutual."

## Why

001 allowed mutual pairs (A→B and B→A, FR-015a) and picked every valid draw equally often. In a group of
4 that made everyone's draw mutual one time in three (3 of the 9 valid draws), which looks like the names
were never mixed and lets both people guess their Santa.

## Requirements

- **FR-001** (replaces 001 FR-015a): Two people MUST NOT draw each other when the draw can find a way
  around it. When the exclusion rules leave no other way, the draw still happens, with as few mutual pairs
  as it can find. A mutual pair is never a reason to refuse a draw (001 FR-015 stands).
- **FR-002**: Among the draws without mutual pairs, the pick MUST stay random (001 FR-016) and equally
  likely wherever shuffling finds one.
- **FR-003**: Each name in "Who's playing?" MUST have one three-dot button that opens a menu with Rename,
  Reset (or New invite link, while an invite is waiting) and Remove. Reset is offered only for a name that
  is taken. Reset, New invite link and Remove keep their confirmations.
- **FR-004**: The menu MUST work by touch and by keyboard: arrows, Home and End move, Escape closes and
  returns focus to the button, a tap elsewhere closes it.

Events that were already drawn keep their draw.

## Acceptance scenarios

1. **Given** 4 people and no rules, **When** the organizer draws, **Then** nobody draws the person who
   drew them.
2. **Given** 4 people where one may only draw one other, **When** the organizer draws, **Then** the draw
   succeeds and those two draw each other.
3. **Given** a joined name, **When** the organizer opens its menu, **Then** it lists Rename, Reset and
   Remove; for a free name it lists Rename and Remove.
