export type Id = string;

export interface EventDetails {
  name: string;
  /** Calendar date YYYY-MM-DD in the device's local time zone, or null. */
  exchangeDate: string | null;
  budget: string;
  exclusionsEnabled: boolean;
  createdAt: string;
}

export interface Participant {
  id: Id;
  name: string;
  email: string;
  wishlist: string;
}

export interface ExclusionRule {
  id: Id;
  a: Id;
  b: Id;
}

export interface Draw {
  /** giverId → recipientId */
  assignments: Record<Id, Id>;
  createdAt: string;
  viewed: Id[];
  /** Participant ids the organizer has shared with (FR-023a). */
  sent: Id[];
}

export interface AppState {
  event: EventDetails;
  participants: Participant[];
  exclusions: ExclusionRule[];
  draw: Draw | null;
}

export const LIMITS = {
  eventName: 60,
  budget: 20,
  name: 40,
  wishlist: 500,
  participantsMin: 3,
  participantsMax: 50,
  rulesMax: 200,
  wishTitle: 80,
  wishUrl: 500,
  wishItems: 20,
} as const;
