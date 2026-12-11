// Re-read an event while the page is visible (FR-071, research R9).
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientErrorCode } from "../domain/api";
import { shouldFetch } from "./pollSchedule";

export interface Polled<T> {
  data: T | null;
  error: ClientErrorCode | null;
  /** Fetch now, whatever the schedule says. */
  refresh: () => Promise<void>;
}

/**
 * Calls `fetcher` at once, every 15 s while the page is visible, and on focus or visibility.
 * Keeps the last good data when a later fetch fails; skips updates when nothing changed.
 */
export function usePolling<T>(fetcher: () => Promise<{ ok: true; value: T } | { ok: false; error: ClientErrorCode }>, key: string): Polled<T> {
  const [state, setState] = useState<{ data: T | null; error: ClientErrorCode | null; key: string }>({ data: null, error: null, key });
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const last = useRef({ at: 0, json: "" });

  const run = useCallback(async () => {
    last.current.at = Date.now();
    const res = await fetcherRef.current();
    if (res.ok) {
      const json = JSON.stringify(res.value);
      if (json === last.current.json) {
        setState((s) => (s.error === null ? s : { ...s, error: null }));
        return;
      }
      last.current.json = json;
      setState({ data: res.value, error: null, key });
    } else {
      setState((s) => ({ ...s, error: res.error }));
    }
  }, [key]);

  useEffect(() => {
    last.current = { at: 0, json: "" };
    setState({ data: null, error: null, key });
    void run();
    const visible = () => document.visibilityState === "visible";
    const maybe = (reason: "tick" | "visible" | "focus") => {
      if (shouldFetch({ visible: visible(), lastFetch: last.current.at, now: Date.now(), reason })) void run();
    };
    const timer = window.setInterval(() => maybe("tick"), 1000);
    const onVisible = () => maybe("visible");
    const onFocus = () => maybe("focus");
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
    };
  }, [key, run]);

  // A key change shows nothing stale from the previous event.
  return { data: state.key === key ? state.data : null, error: state.key === key ? state.error : null, refresh: run };
}
