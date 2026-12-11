// When an open page re-reads its event (FR-071, research R9).

export const POLL_MS = 15_000;
/** A focus or visibility change right after a fetch does not fetch again. */
const MIN_GAP_MS = 2_000;

export function shouldFetch({
  visible,
  lastFetch,
  now,
  reason,
}: {
  visible: boolean;
  lastFetch: number;
  now: number;
  reason: "tick" | "visible" | "focus";
}): boolean {
  if (!visible) return false;
  if (reason === "tick") return now - lastFetch >= POLL_MS;
  return now - lastFetch >= MIN_GAP_MS;
}
