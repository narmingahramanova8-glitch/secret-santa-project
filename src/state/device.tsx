// What this device remembers (contracts/device-storage.md), shared by every screen.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { DeviceState } from "../storage/schema";
import { load, save, subscribeToOtherTabs } from "../storage/storage";

interface DeviceApi {
  state: DeviceState;
  /** Apply a pure update and save it. */
  update: (fn: (s: DeviceState) => DeviceState) => void;
  saveFailed: boolean;
}

const DeviceContext = createContext<DeviceApi | null>(null);

export function DeviceProvider({ storage, initial, children }: { storage: Storage | undefined; initial: DeviceState; children: ReactNode }) {
  const [state, setState] = useState(initial);
  const [saveFailed, setSaveFailed] = useState(false);

  const update = useCallback(
    (fn: (s: DeviceState) => DeviceState) => {
      setState((s) => {
        const next = fn(s);
        if (next !== s) setSaveFailed(!save(storage, next));
        return next;
      });
    },
    [storage],
  );

  // Another tab remembered or forgot an event: pick it up (FR-007, two tabs).
  useEffect(
    () =>
      subscribeToOtherTabs(() => {
        const r = load(storage);
        if (r.kind === "ok") setState(r.state);
      }),
    [storage],
  );

  const api = useMemo(() => ({ state, update, saveFailed }), [state, update, saveFailed]);
  return <DeviceContext.Provider value={api}>{children}</DeviceContext.Provider>;
}

export function useDevice(): DeviceApi {
  const api = useContext(DeviceContext);
  if (!api) throw new Error("useDevice outside DeviceProvider");
  return api;
}
