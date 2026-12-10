import { useEffect, useMemo, useState, type ReactNode } from "react";
import { copy } from "./copy";
import type { AppState } from "./domain/types";
import { emptyState } from "./state/reducer";
import { useEventStore } from "./state/useEventStore";
import { browserStorage, clear, load, probe, type LoadResult } from "./storage/storage";
import { StorageBanner } from "./ui/components/Feedback";
import { RecoveryScreen } from "./ui/RecoveryScreen";
import { RevealScreen } from "./ui/RevealScreen";
import { SetupScreen } from "./ui/SetupScreen";

export function Shell({ children, banner, subtitle }: { children: ReactNode; banner?: ReactNode; subtitle?: string }) {
  return (
    <>
      {banner}
      <div className="mx-auto w-full max-w-3xl px-4 pt-8 pb-16 sm:px-6">
        <header className="mb-8 text-center">
          <p className="text-4xl" aria-hidden="true">
            🎄
          </p>
          <h1 className="font-display text-4xl font-semibold text-cream sm:text-5xl">
            {copy.appName}
            <span className="text-gold">.</span>
          </h1>
          <p className="mx-auto mt-2 max-w-md break-words text-cream/80">{subtitle || copy.tagline}</p>
        </header>
        <main>{children}</main>
      </div>
    </>
  );
}

/** Organizer app: load outcome → recovery, setup or reveal. */
export function App() {
  const storage = useMemo(browserStorage, []);
  const [boot, setBoot] = useState(() => ({ available: probe(storage), result: load(storage) as LoadResult, key: 0 }));

  if (boot.result.kind === "corrupt" || boot.result.kind === "future") {
    return (
      <Shell>
        <RecoveryScreen
          kind={boot.result.kind}
          raw={boot.result.raw}
          onStartFresh={() => {
            clear(storage);
            setBoot((b) => ({ available: b.available, result: { kind: "empty" }, key: b.key + 1 }));
          }}
        />
      </Shell>
    );
  }

  const initial = boot.result.kind === "ok" ? boot.result.state : emptyState(new Date().toISOString());
  return (
    <EventApp
      key={boot.key}
      storage={storage}
      initial={initial}
      unavailable={!boot.available || boot.result.kind === "unavailable"}
      onProblem={(result) => setBoot((b) => ({ ...b, result, key: b.key + 1 }))}
    />
  );
}

function EventApp({
  storage,
  initial,
  unavailable,
  onProblem,
}: {
  storage: Storage | undefined;
  initial: AppState;
  unavailable: boolean;
  onProblem: (r: LoadResult) => void;
}) {
  const { state, dispatch, saveFailed, syncTick, externalProblem } = useEventStore(storage, initial, unavailable);
  const [justDrew, setJustDrew] = useState(false);

  useEffect(() => {
    if (externalProblem) onProblem(externalProblem);
  }, [externalProblem, onProblem]);

  // Never put a recipient in the title (SC-004).
  useEffect(() => {
    document.title = state.event.name ? `${copy.appName}: ${state.event.name}` : copy.appName;
  }, [state.event.name]);

  useEffect(() => {
    if (!state.draw) setJustDrew(false);
  }, [state.draw]);

  return (
    <Shell banner={saveFailed ? <StorageBanner /> : undefined} subtitle={state.draw ? state.event.name : undefined}>
      {state.draw ? (
        <RevealScreen key={syncTick} state={state} dispatch={dispatch} justDrew={justDrew} />
      ) : (
        <SetupScreen key={syncTick} state={state} dispatch={dispatch} onDrawn={() => setJustDrew(true)} />
      )}
    </Shell>
  );
}
