import { isValidAssignment } from "../domain/draw";
import type { AppState, Id } from "../domain/types";
import {
  cleanParticipant,
  validateBudget,
  validateEventName,
  validateParticipant,
  validateRule,
  type ParticipantInput,
} from "../domain/validation";

export type Action =
  | { type: "setEventDetails"; name?: string; exchangeDate?: string | null; budget?: string }
  | { type: "addParticipant"; id: Id; input: ParticipantInput }
  | { type: "editParticipant"; id: Id; input: ParticipantInput }
  | { type: "removeParticipant"; id: Id }
  | { type: "setExclusionsEnabled"; enabled: boolean }
  | { type: "addRule"; id: Id; a: Id; b: Id }
  | { type: "removeRule"; id: Id }
  | { type: "applyDraw"; assignments: Record<Id, Id>; createdAt: string }
  | { type: "markViewed"; id: Id }
  | { type: "markSent"; id: Id }
  | { type: "resetDraw" }
  | { type: "startNewEvent"; createdAt: string }
  | { type: "replace"; state: AppState };

export function emptyState(createdAt: string): AppState {
  return {
    event: { name: "", exchangeDate: null, budget: "", exclusionsEnabled: false, createdAt },
    participants: [],
    exclusions: [],
    draw: null,
  };
}

export const isDrawn = (s: AppState) => s.draw !== null;

export function activeRules(s: AppState) {
  return s.event.exclusionsEnabled ? s.exclusions : [];
}

/**
 * Pure reducer. Invalid or locked actions return the state unchanged; the UI validates
 * first and shows the reason (FR-031 lock, FR-003–FR-010 validation).
 */
export function reducer(state: AppState, action: Action): AppState {
  const drawn = isDrawn(state);
  switch (action.type) {
    case "setEventDetails": {
      const event = { ...state.event };
      if (action.name !== undefined) {
        // Empty names are allowed while typing; the draw button checks validity.
        if (action.name.trim() && validateEventName(action.name)) return state;
        event.name = action.name;
      }
      if (action.exchangeDate !== undefined) event.exchangeDate = action.exchangeDate || null;
      if (action.budget !== undefined) {
        if (validateBudget(action.budget)) return state;
        event.budget = action.budget;
      }
      return { ...state, event };
    }
    case "addParticipant": {
      if (drawn) return state;
      if (Object.keys(validateParticipant(action.input, state.participants)).length) return state;
      return { ...state, participants: [...state.participants, { id: action.id, ...cleanParticipant(action.input) }] };
    }
    case "editParticipant": {
      if (!state.participants.some((p) => p.id === action.id)) return state;
      if (Object.keys(validateParticipant(action.input, state.participants, action.id)).length) return state;
      const clean = cleanParticipant(action.input);
      return {
        ...state,
        participants: state.participants.map((p) => (p.id === action.id ? { ...p, ...clean } : p)),
      };
    }
    case "removeParticipant": {
      if (drawn) return state;
      return {
        ...state,
        participants: state.participants.filter((p) => p.id !== action.id),
        exclusions: state.exclusions.filter((r) => r.a !== action.id && r.b !== action.id),
      };
    }
    case "setExclusionsEnabled":
      if (drawn) return state;
      return { ...state, event: { ...state.event, exclusionsEnabled: action.enabled } };
    case "addRule": {
      if (drawn) return state;
      const ids = new Set(state.participants.map((p) => p.id));
      if (!ids.has(action.a) || !ids.has(action.b)) return state;
      if (validateRule(action.a, action.b, state.exclusions)) return state;
      return { ...state, exclusions: [...state.exclusions, { id: action.id, a: action.a, b: action.b }] };
    }
    case "removeRule":
      if (drawn) return state;
      return { ...state, exclusions: state.exclusions.filter((r) => r.id !== action.id) };
    case "applyDraw": {
      if (drawn) return state;
      const ids = state.participants.map((p) => p.id);
      if (!isValidAssignment(ids, action.assignments, activeRules(state))) return state;
      return { ...state, draw: { assignments: action.assignments, createdAt: action.createdAt, viewed: [], sent: [] } };
    }
    case "markViewed": {
      if (!state.draw || state.draw.viewed.includes(action.id)) return state;
      if (!state.participants.some((p) => p.id === action.id)) return state;
      return { ...state, draw: { ...state.draw, viewed: [...state.draw.viewed, action.id] } };
    }
    case "markSent": {
      // Only sharing marks; edits never touch sent markers (FR-023a).
      if (!state.draw || state.draw.sent.includes(action.id)) return state;
      if (!state.participants.some((p) => p.id === action.id)) return state;
      return { ...state, draw: { ...state.draw, sent: [...state.draw.sent, action.id] } };
    }
    case "resetDraw":
      return drawn ? { ...state, draw: null } : state;
    case "startNewEvent":
      return emptyState(action.createdAt);
    case "replace":
      return action.state;
  }
}
