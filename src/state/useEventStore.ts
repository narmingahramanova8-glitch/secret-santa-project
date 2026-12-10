import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { AppState } from "../domain/types";
import { load, save, subscribeToOtherTabs, type LoadResult } from "../storage/storage";
import { emptyState, reducer, type Action } from "./reducer";

/**
 * Reducer + persistence. Saves after every change, reloads when another tab saves,
 * and reports when the browser refuses to save (FR-030, FR-034, storage-schema Cross-tab).
 */
export function useEventStore(storage: Storage | undefined, initial: AppState, initiallyUnavailable: boolean) {
  const [state, rawDispatch] = useReducer(reducer, initial);
  const [saveFailed, setSaveFailed] = useState(initiallyUnavailable);
  /** Bumped when another tab replaces the state, so screens can close open reveals. */
  const [syncTick, setSyncTick] = useState(0);
  const [externalProblem, setExternalProblem] = useState<LoadResult | null>(null);
  const lastSaved = useRef<AppState>(initial);

  useEffect(() => {
    if (state === lastSaved.current) return;
    lastSaved.current = state;
    setSaveFailed(!save(storage, state));
  }, [state, storage]);

  useEffect(
    () =>
      subscribeToOtherTabs(() => {
        const result = load(storage);
        if (result.kind === "ok" || result.kind === "empty") {
          const next = result.kind === "ok" ? result.state : emptyState(new Date().toISOString());
          lastSaved.current = next; // already on disk; don't write it back
          rawDispatch({ type: "replace", state: next });
          setSyncTick((t) => t + 1);
        } else if (result.kind === "corrupt" || result.kind === "future") {
          setExternalProblem(result);
        }
      }),
    [storage],
  );

  const dispatch = useCallback((a: Action) => rawDispatch(a), []);
  return { state, dispatch, saveFailed, syncTick, externalProblem };
}
