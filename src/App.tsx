import { useMemo, useState, type ReactNode } from "react";
import garland from "./assets/storybook/garland-header.png";
import { copy } from "./copy";
import type { Route } from "./share/links";
import { DeviceProvider, useDevice } from "./state/device";
import type { DeviceState } from "./storage/schema";
import { browserStorage, clear, load, probe, type LoadResult } from "./storage/storage";
import { StorageBanner } from "./ui/components/Feedback";
import { CreateEventScreen } from "./ui/CreateEventScreen";
import { EventScreen } from "./ui/EventScreen";
import { GoneScreen } from "./ui/GoneScreen";
import { HomeScreen } from "./ui/HomeScreen";
import { RecoveryScreen } from "./ui/RecoveryScreen";
import { TokenIntake } from "./ui/TokenIntake";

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

/** Boot: read this device's memory (recovery when unreadable), then route by the hash. */
export function App({ route }: { route: Route }) {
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

  const initial: DeviceState = boot.result.kind === "ok" ? boot.result.state : { events: [], legacy: null };
  return (
    <DeviceProvider key={boot.key} storage={storage} initial={initial}>
      <Routed route={route} unavailable={!boot.available || boot.result.kind === "unavailable"} />
    </DeviceProvider>
  );
}

function Routed({ route, unavailable }: { route: Route; unavailable: boolean }) {
  const { saveFailed } = useDevice();
  let page: ReactNode;
  switch (route.kind) {
    case "home":
      page = <HomeScreen />;
      break;
    case "new":
      page = <CreateEventScreen key="new" />;
      break;
    case "group":
      page = <EventScreen key={route.eventId} eventId={route.eventId} />;
      break;
    case "personal":
    case "organizer":
      page = <TokenIntake key={`${route.kind}/${route.eventId}/${route.token}`} kind={route.kind} eventId={route.eventId} token={route.token} />;
      break;
    case "old":
      page = <GoneScreen kind="old" />;
      break;
    case "broken":
      page = <GoneScreen kind="broken" />;
      break;
  }
  return (
    <Shell banner={unavailable || saveFailed ? <StorageBanner /> : undefined}>
      {route.kind !== "home" && (
        <nav className="-mt-2 mb-2 text-center">
          <a href="#/" className="btn-link text-sm">
            ← {copy.myEvents}
          </a>
        </nav>
      )}
      {page}
    </Shell>
  );
}
