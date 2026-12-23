// Pure updates to what this device remembers (specs/005-user-accounts/contracts/device-storage.md):
// roles left by feature 004 until they move to an account, and the sign-in code step.
import type { ClientErrorCode } from "../domain/api";
import type { DeviceState, PendingSignIn } from "./schema";

export type OldRole = "organizer" | "participant";

/** Every role this device still holds with a token of its own. */
export const leftoverRoles = (state: DeviceState): { eventId: string; role: OldRole; token: string }[] =>
  state.events.flatMap((e) => [
    ...(e.organizerToken ? [{ eventId: e.eventId, role: "organizer" as const, token: e.organizerToken }] : []),
    ...(e.participantToken ? [{ eventId: e.eventId, role: "participant" as const, token: e.participantToken }] : []),
  ]);

/** Remove one role; the entry goes when it holds nothing else. */
export function dropRole(state: DeviceState, eventId: string, role: OldRole): DeviceState {
  const gone = role === "organizer" ? { organizerToken: null } : { participantToken: null, participantId: null };
  const events = state.events
    .map((e) => (e.eventId === eventId ? { ...e, ...gone } : e))
    .filter((e) => e.organizerToken !== null || e.participantToken !== null);
  return { ...state, events };
}

/**
 * After offering a role to the server: it moved (null), or its token is worthless. In every other case it
 * is kept. `not-allowed` means only that this account cannot take it, for example because it already has a
 * name in the event: the token may belong to someone else who uses this device.
 */
export const roleIsSettled = (error: ClientErrorCode | null): boolean =>
  error === null || error === "forbidden" || error === "not-found" || error === "invalid";

const CODE_MS = 10 * 60_000;
const RESEND_S = 60;

/** A code is on its way to `email`; the next one can be asked for in `resendIn` seconds. */
export const startSignIn = (state: DeviceState, email: string, resendIn: number, nowMs: number): DeviceState => ({
  ...state,
  signIn: { email, requestedAt: new Date(nowMs - (RESEND_S - resendIn) * 1000).toISOString() },
});

export const endSignIn = (state: DeviceState): DeviceState => (state.signIn === null ? state : { ...state, signIn: null });

/** The address waiting for its code, while a code can still work. */
export function pendingSignIn(state: DeviceState, nowMs: number): PendingSignIn | null {
  return state.signIn && nowMs - Date.parse(state.signIn.requestedAt) <= CODE_MS ? state.signIn : null;
}

export function secondsUntilResend(signIn: PendingSignIn, nowMs: number): number {
  const left = Math.ceil((Date.parse(signIn.requestedAt) + RESEND_S * 1000 - nowMs) / 1000);
  return Math.min(RESEND_S, Math.max(0, left));
}
