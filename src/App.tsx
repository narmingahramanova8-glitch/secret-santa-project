import { useEffect, useMemo, useState, type ReactNode } from "react";
import garland from "./assets/storybook/garland-header.png";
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
      <div className="storybook mx-auto w-full max-w-[30rem] px-[13px] pt-[19px] sm:px-[18px]">
        <header className="px-1.5 pb-[15px] text-center">
          <img src={garland} alt="" width={290} height={97} className="art -mb-2" />
          <h1 className="font-display text-[2.625rem]/[1.12] font-semibold tracking-[-.045em] text-berry">
            {copy.appName}.
          </h1>
          <p className="mx-auto mt-[5px] max-w-[270px] font-display text-base/[1.35] wrap-anywhere text-ink-soft italic">
            {subtitle || copy.tagline}
          </p>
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
