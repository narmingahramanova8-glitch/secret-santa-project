import { useMemo, useState, type ReactNode } from "react";
import garland from "./assets/storybook/garland-header.png";
import { copy } from "./copy";
import type { Route } from "./share/links";
import { AccountProvider, useAccount } from "./state/account";
import { DeviceProvider, useDevice } from "./state/device";
import type { DeviceState } from "./storage/schema";
import { browserStorage, clear, load, probe, type LoadResult } from "./storage/storage";
import { AccountScreen } from "./ui/AccountScreen";
import { ErrorNotice, StorageBanner } from "./ui/components/Feedback";
import { CreateEventScreen } from "./ui/CreateEventScreen";
import { EventScreen } from "./ui/EventScreen";
import { GoneScreen } from "./ui/GoneScreen";
import { HomeScreen } from "./ui/HomeScreen";
import { InviteScreen } from "./ui/InviteScreen";
import { OldLinkScreen } from "./ui/OldLinkScreen";
import { RecoveryScreen } from "./ui/RecoveryScreen";
import { EventSignIn, SignInScreen } from "./ui/SignInScreen";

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

  const initial: DeviceState = boot.result.kind === "ok" ? boot.result.state : { events: [], legacy: null, signIn: null };
  return (
    <DeviceProvider key={boot.key} storage={storage} initial={initial}>
      <AccountProvider>
        <Routed route={route} unavailable={!boot.available || boot.result.kind === "unavailable"} />
      </AccountProvider>
    </DeviceProvider>
  );
}

/**
 * Every page but the dead ends needs an account. Signed out, the way in takes the page's place and the
 * address stays, so signing in simply shows the page that was asked for (FR-001, FR-004).
 */
function Page({ route }: { route: Route }) {
  const { account, reload } = useAccount();
  if (route.kind === "old" || route.kind === "broken") return <GoneScreen kind={route.kind} />;
  if (account.status === "loading") return <p className="text-center text-ink-soft">{copy.loading}</p>;
  if (account.status === "failed") return <ErrorNotice error={account.error} onRetry={() => void reload()} />;
  if (account.status === "signed-out") {
    return "eventId" in route ? <EventSignIn key={route.eventId} eventId={route.eventId} /> : <SignInScreen />;
  }
  switch (route.kind) {
    case "home":
      return <HomeScreen />;
    case "new":
      return <CreateEventScreen key="new" />;
    case "account":
      return <AccountScreen />;
    case "group":
      return <EventScreen key={route.eventId} eventId={route.eventId} />;
    case "invite":
      return <InviteScreen key={route.token} eventId={route.eventId} token={route.token} />;
    case "personal":
    case "organizer":
      return <OldLinkScreen key={`${route.kind}/${route.token}`} kind={route.kind} eventId={route.eventId} token={route.token} />;
  }
}

function Routed({ route, unavailable }: { route: Route; unavailable: boolean }) {
  const { saveFailed } = useDevice();
  const { account } = useAccount();
  const signedIn = account.status === "signed-in";
  const home = route.kind !== "home" && (signedIn || route.kind === "old" || route.kind === "broken");
  const own = signedIn && route.kind !== "account";
  return (
    <Shell banner={unavailable || saveFailed ? <StorageBanner /> : undefined}>
      {(home || own) && (
        <nav aria-label={copy.appName} className="-mt-2 mb-2 flex flex-wrap justify-center gap-x-6">
          {home && (
            <a href="#/" className="btn-link text-sm">
              ← {copy.myEvents}
            </a>
          )}
          {own && (
            <a href="#/account" className="btn-link text-sm">
              {copy.account}
            </a>
          )}
        </nav>
      )}
      {/* Another account starts every page afresh, so nothing of the last one can stay on it. */}
      <Page key={signedIn ? account.email : ""} route={route} />
    </Shell>
  );
}
