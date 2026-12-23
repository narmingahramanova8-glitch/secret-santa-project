import { useCallback, useEffect, useState } from "react";
import { copy } from "../copy";
import type { ClientErrorCode, EventDetailsDto } from "../domain/api";
import { api } from "../net/api";
import { useAccount } from "../state/account";
import { ErrorNotice } from "./components/Feedback";
import { GoneScreen } from "./GoneScreen";
import { JoinView } from "./JoinView";
import { MyMatchView } from "./MyMatchView";
import { OrganizeView } from "./OrganizeView";

type Tab = "organize" | "match";

/** One event, by this account's roles in it: organizer, participant, both, or nothing yet (US2, US3). */
export function EventScreen({ eventId }: { eventId: string }) {
  const { restart } = useAccount();
  const [roles, setRoles] = useState<{ organizer: boolean; participant: boolean } | null>(null);
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [tab, setTab] = useState<Tab>("organize");
  const [claimLost, setClaimLost] = useState(false);

  /** Ask which roles this account has. After that the views below notice every change themselves. */
  const readRoles = useCallback(async () => {
    setError(null);
    const res = await api.call("getEvent", { eventId });
    if (!res.ok) setError(res.error);
    else if (res.value.signedIn) setRoles({ organizer: res.value.organizer, participant: res.value.participant });
    else void restart();
  }, [eventId, restart]);
  useEffect(() => void readRoles(), [readRoles]);

  const onDetails = useCallback((d: EventDetailsDto) => {
    // Never a recipient in the title (constitution I).
    document.title = d.name ? `${copy.appName}: ${d.name}` : copy.appName;
  }, []);
  useEffect(() => () => void (document.title = copy.appName), []);

  const onGone = useCallback(() => setError("not-found"), []);
  const setRole = (role: Partial<{ organizer: boolean; participant: boolean }>) => setRoles((r) => (r ? { ...r, ...role } : r));
  const onLost = useCallback(() => setRole({ organizer: false }), []);
  const onClaimLost = useCallback(() => {
    setClaimLost(true);
    setRole({ participant: false });
  }, []);
  const onJoined = useCallback(() => {
    setClaimLost(false);
    setRole({ participant: true });
  }, []);

  if (error === "not-found") return <GoneScreen kind="gone" />;
  if (!roles) return error ? <ErrorNotice error={error} onRetry={readRoles} /> : <p className="text-center text-ink-soft">{copy.loading}</p>;

  const participantPane = roles.participant ? (
    <MyMatchView eventId={eventId} onDetails={onDetails} onLost={onClaimLost} onGone={onGone} />
  ) : (
    <JoinView eventId={eventId} notice={claimLost ? copy.claimLost : null} onDetails={onDetails} onJoined={onJoined} onGone={onGone} />
  );

  if (!roles.organizer) return participantPane;

  const tabs: [Tab, string][] = [
    ["organize", copy.tabOrganize],
    ["match", copy.tabMyMatch],
  ];
  return (
    <div className="grid gap-3">
      <div role="tablist" aria-label={copy.appName} className="mx-auto flex gap-1 rounded-full border border-edge bg-cream p-1">
        {tabs.map(([t, label]) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            className={`btn min-w-28 ${tab === t ? "bg-evergreen text-cream" : ""}`}
            onClick={() => setTab(t)}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "organize" ? <OrganizeView eventId={eventId} onDetails={onDetails} onLost={onLost} onGone={onGone} /> : participantPane}
      </div>
    </div>
  );
}
