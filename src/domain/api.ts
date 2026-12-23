// Shapes shared by the browser and the server for POST /api/rpc (specs/005-user-accounts/contracts/rpc-api.md).
import type { Id } from "./types.js";

export interface WishItem {
  id: Id;
  title: string;
  url: string | null;
}

/** A wishlist item as typed by its owner; the server assigns missing ids. */
export interface WishItemInput {
  id?: Id;
  title: string;
  url?: string | null;
}

export interface EventDetailsDto {
  name: string;
  /** YYYY-MM-DD or null. */
  exchangeDate: string | null;
  budget: string;
  exclusionsEnabled: boolean;
}

export interface RuleDto {
  id: Id;
  a: Id;
  b: Id;
}

export type EventStatus = "joining" | "drawn";

/** Server error codes (contract). */
export type ErrorCode =
  | "invalid"
  | "not-found"
  | "forbidden"
  | "taken"
  | "not-allowed"
  | "confirm-required"
  | "impossible"
  | "busy"
  | "rate-limited"
  | "server-error"
  | "signed-out"
  | "code-wrong"
  | "code-expired"
  | "mail-unavailable";

/** What the browser can see: the server's codes plus "the request never arrived". */
export type ClientErrorCode = ErrorCode | "offline";

/** What a visitor without an account sees behind a group link (005 FR-024). */
export interface EventCard {
  signedIn: false;
  name: string;
  exchangeDate: string | null;
}

/** What any signed-in visitor sees. `joined` is true for every name once the names are drawn. */
export interface PublicView {
  signedIn: true;
  organizer: boolean;
  participant: boolean;
  rev: number;
  status: EventStatus;
  details: EventDetailsDto;
  participants: { id: Id; name: string; joined: boolean }[];
}

export interface MeView {
  rev: number;
  status: EventStatus;
  round: number | null;
  details: EventDetailsDto;
  me: { id: Id; name: string; wishlist: WishItem[]; seen: boolean };
}

export interface MatchView {
  round: number;
  recipient: { name: string; wishlist: WishItem[] };
}

export interface OrganizerParticipantView {
  id: Id;
  name: string;
  joined: boolean;
  /** Drawn, but nobody holds the name: it needs an invite link (005 FR-034). */
  waiting: boolean;
  hasWishlist: boolean;
  seen: boolean;
}

export interface OrganizerView {
  rev: number;
  status: EventStatus;
  round: number | null;
  details: EventDetailsDto;
  exclusions: RuleDto[];
  participants: OrganizerParticipantView[];
  /** Joining, 3–50 people and every name claimed. Feasibility is reported by the draw itself. */
  canDraw: boolean;
  freeCount: number;
}

/** One line in "My events". */
export interface MyEvent {
  eventId: string;
  name: string;
  exchangeDate: string | null;
  organizer: boolean;
  participant: boolean;
}

/**
 * Request params per action, besides `action` and `account`. The caller is known from the session cookie;
 * `account` is the address the page is open for, and the server answers `signed-out` when it is not theirs.
 */
export interface ActionParams {
  requestCode: { email: string };
  verifyCode: { email: string; code: string };
  getAccount: Record<string, never>;
  signOut: Record<string, never>;
  /** `events`: ids of the organized events the person was told will be deleted. */
  deleteAccount: { confirm: true; events: string[] };

  getEvent: { eventId: string };
  createEvent: {
    eventId: string;
    details: EventDetailsDto;
    names: string[];
    /** Indexes into `names`. */
    exclusions: { a: number; b: number }[];
  };
  claim: { eventId: string; participantId: Id };
  /** Move a feature 004 role to this account: exactly one of the two tokens. */
  adopt: { eventId: string; organizerToken: string } | { eventId: string; token: string };
  getInvite: { eventId: string; inviteToken: string };
  acceptInvite: { eventId: string; inviteToken: string };

  getMe: { eventId: string };
  saveWishlist: { eventId: string; items: WishItemInput[] };
  revealMatch: { eventId: string };

  getOrganizer: { eventId: string };
  updateDetails: { eventId: string; details: EventDetailsDto };
  addParticipant: { eventId: string; name: string; confirm?: boolean };
  renameParticipant: { eventId: string; participantId: Id; name: string };
  removeParticipant: { eventId: string; participantId: Id; confirm?: boolean };
  setExclusions: { eventId: string; exclusionsEnabled: boolean; exclusions: { a: Id; b: Id }[]; confirm?: boolean };
  /** `inviteToken` is required once the names are drawn. */
  resetClaim: { eventId: string; participantId: Id; inviteToken?: string };
  draw: { eventId: string };
  deleteEvent: { eventId: string; confirm: true };
}

/** Success results per action (besides `ok: true`). */
export interface ActionResults {
  /** Seconds until another code can be asked for. */
  requestCode: { resendIn: number };
  verifyCode: { email: string };
  getAccount: { email: string; events: MyEvent[] };
  signOut: Record<string, never>;
  deleteAccount: Record<string, never>;

  getEvent: EventCard | PublicView;
  createEvent: { rev: number };
  claim: { participantId: Id };
  adopt: Record<string, never>;
  getInvite: { name: string; eventName: string };
  acceptInvite: { participantId: Id };

  getMe: MeView;
  saveWishlist: { wishlist: WishItem[] };
  revealMatch: MatchView;

  getOrganizer: OrganizerView;
  updateDetails: { rev: number };
  addParticipant: { rev: number; participantId: Id };
  renameParticipant: { rev: number };
  removeParticipant: { rev: number };
  setExclusions: { rev: number };
  resetClaim: { rev: number };
  draw: { rev: number; round: number };
  deleteEvent: Record<string, never>;
}

export type Action = keyof ActionParams;

export interface ErrorBody {
  ok: false;
  error: ErrorCode;
  detail?: unknown;
}
