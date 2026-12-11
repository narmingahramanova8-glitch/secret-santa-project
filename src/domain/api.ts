// Shapes shared by the browser and the server for POST /api/rpc (specs/004-online-draw/contracts/rpc-api.md).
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
  | "server-error";

/** What the browser can see: the server's codes plus "the request never arrived". */
export type ClientErrorCode = ErrorCode | "offline";

export interface PublicView {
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

/** Request params per action (besides `action`). */
export interface ActionParams {
  getEvent: { eventId: string };
  claim: { eventId: string; participantId: Id; token: string };
  getMe: { eventId: string; token: string };
  saveWishlist: { eventId: string; token: string; items: WishItemInput[] };
  revealMatch: { eventId: string; token: string };
  createEvent: {
    eventId: string;
    organizerToken: string;
    details: EventDetailsDto;
    names: string[];
    /** Indexes into `names`. */
    exclusions: { a: number; b: number }[];
  };
  getOrganizer: { eventId: string; organizerToken: string };
  updateDetails: { eventId: string; organizerToken: string; details: EventDetailsDto };
  addParticipant: { eventId: string; organizerToken: string; name: string; confirm?: boolean };
  renameParticipant: { eventId: string; organizerToken: string; participantId: Id; name: string };
  removeParticipant: { eventId: string; organizerToken: string; participantId: Id; confirm?: boolean };
  setExclusions: {
    eventId: string;
    organizerToken: string;
    exclusionsEnabled: boolean;
    exclusions: { a: Id; b: Id }[];
    confirm?: boolean;
  };
  resetClaim: { eventId: string; organizerToken: string; participantId: Id; newToken?: string };
  draw: { eventId: string; organizerToken: string };
  deleteEvent: { eventId: string; organizerToken: string; confirm: true };
}

/** Success results per action (besides `ok: true`). */
export interface ActionResults {
  getEvent: PublicView;
  claim: { participantId: Id };
  getMe: MeView;
  saveWishlist: { wishlist: WishItem[] };
  revealMatch: MatchView;
  createEvent: { rev: number };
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
