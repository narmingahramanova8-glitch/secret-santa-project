// The privacy boundary (constitution I, FR-032): each view shows only what its caller may see.
import type { EventCard, MatchView, MeView, OrganizerView, PublicView } from "../src/domain/api.js";
import { LIMITS } from "../src/domain/types.js";
import { isHeld, type EventDoc, type ServerParticipant } from "./eventDoc.js";

const round = (doc: EventDoc) => doc.draw?.round ?? null;

/** Behind a group link, before signing in: enough to know it is the right event (FR-024). */
export const publicCard = (doc: EventDoc): EventCard => ({ signedIn: false, name: doc.details.name, exchangeDate: doc.details.exchangeDate });

export function publicView(doc: EventDoc, accountId: string): PublicView {
  return {
    signedIn: true,
    organizer: doc.ownerId === accountId,
    participant: doc.participants.some((p) => p.accountId === accountId),
    rev: doc.rev,
    status: doc.status,
    details: doc.details,
    participants: doc.participants.map((p) => ({ id: p.id, name: p.name, joined: isHeld(p) || doc.status === "drawn" })),
  };
}

export function meView(doc: EventDoc, me: ServerParticipant): MeView {
  return {
    rev: doc.rev,
    status: doc.status,
    round: round(doc),
    details: doc.details,
    me: { id: me.id, name: me.name, wishlist: me.wishlist, seen: me.seenAt !== null },
  };
}

/** The caller's own recipient, and nobody else's (contracts/rpc-api.md invariant 1). */
export function matchView(doc: EventDoc, me: ServerParticipant): MatchView | null {
  if (!doc.draw) return null;
  const recipient = doc.participants.find((p) => p.id === doc.draw!.assignments[me.id]);
  if (!recipient) return null;
  return { round: doc.draw.round, recipient: { name: recipient.name, wishlist: recipient.wishlist } };
}

export function canDraw(doc: EventDoc): boolean {
  const n = doc.participants.length;
  return doc.status === "joining" && n >= LIMITS.participantsMin && n <= LIMITS.participantsMax && doc.participants.every(isHeld);
}

export function organizerView(doc: EventDoc): OrganizerView {
  return {
    rev: doc.rev,
    status: doc.status,
    round: round(doc),
    details: doc.details,
    exclusions: doc.exclusions,
    participants: doc.participants.map((p) => ({
      id: p.id,
      name: p.name,
      joined: isHeld(p),
      waiting: !isHeld(p) && doc.status === "drawn",
      hasWishlist: p.wishlist.length > 0,
      seen: p.seenAt !== null,
    })),
    canDraw: canDraw(doc),
    freeCount: doc.status === "joining" ? doc.participants.filter((p) => !isHeld(p)).length : 0,
  };
}
