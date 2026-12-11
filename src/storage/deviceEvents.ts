// Pure updates to what this device remembers (contracts/device-storage.md).
import { MAX_DEVICE_EVENTS, type DeviceEvent, type DeviceState } from "./schema";

interface Info {
  name: string;
  exchangeDate: string | null;
}

function upsert(state: DeviceState, eventId: string, info: Info, now: string, patch: Partial<DeviceEvent>): DeviceState {
  const existing = state.events.find((e) => e.eventId === eventId);
  const next: DeviceEvent = existing
    ? { ...existing, ...info, ...patch }
    : {
        eventId,
        ...info,
        organizerToken: null,
        participantToken: null,
        participantId: null,
        addedAt: now,
        ...patch,
      };
  const rest = state.events.filter((e) => e.eventId !== eventId);
  return { ...state, events: [next, ...rest].slice(0, MAX_DEVICE_EVENTS) };
}

export const rememberOrganizer = (state: DeviceState, eventId: string, token: string, info: Info, now: string) =>
  upsert(state, eventId, info, now, { organizerToken: token });

export const rememberClaim = (state: DeviceState, eventId: string, participantId: string, token: string, info: Info, now: string) =>
  upsert(state, eventId, info, now, { participantToken: token, participantId });

/** Remove this device's claim; the entry goes when it holds nothing else. */
export function dropClaim(state: DeviceState, eventId: string): DeviceState {
  const events = state.events
    .map((e) => (e.eventId === eventId ? { ...e, participantToken: null, participantId: null } : e))
    .filter((e) => e.organizerToken !== null || e.participantToken !== null);
  return { ...state, events };
}

export function dropOrganizer(state: DeviceState, eventId: string): DeviceState {
  const events = state.events
    .map((e) => (e.eventId === eventId ? { ...e, organizerToken: null } : e))
    .filter((e) => e.organizerToken !== null || e.participantToken !== null);
  return { ...state, events };
}

export const forget = (state: DeviceState, eventId: string): DeviceState => ({
  ...state,
  events: state.events.filter((e) => e.eventId !== eventId),
});

/** Keep the cached name and date in step with the server; same object when nothing changed. */
export function refreshCache(state: DeviceState, eventId: string, info: Info): DeviceState {
  const e = state.events.find((x) => x.eventId === eventId);
  if (!e || (e.name === info.name && e.exchangeDate === info.exchangeDate)) return state;
  return { ...state, events: state.events.map((x) => (x.eventId === eventId ? { ...x, ...info } : x)) };
}

export const findEvent = (state: DeviceState, eventId: string) => state.events.find((e) => e.eventId === eventId) ?? null;
