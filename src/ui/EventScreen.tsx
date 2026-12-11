import { useCallback, useEffect, useState } from "react";
import { copy } from "../copy";
import type { EventDetailsDto } from "../domain/api";
import { useDevice } from "../state/device";
import { navigate } from "../state/navigate";
import { dropClaim, dropOrganizer, findEvent, forget, refreshCache } from "../storage/deviceEvents";
import { GoneScreen } from "./GoneScreen";
import { JoinView } from "./JoinView";
import { MyMatchView } from "./MyMatchView";
import { OrganizeView } from "./OrganizeView";

type Tab = "organize" | "match";

/** One event, by what this device holds for it: organizer, participant, both, or nothing yet (FR-008). */
export function EventScreen({ eventId }: { eventId: string }) {
  const { state, update } = useDevice();
  const entry = findEvent(state, eventId);
  const [tab, setTab] = useState<Tab>("organize");
  const [gone, setGone] = useState(false);
  const [claimLost, setClaimLost] = useState(false);

  const onDetails = useCallback(
    (d: EventDetailsDto) => {
      // Never a recipient in the title (constitution I).
      document.title = d.name ? `${copy.appName}: ${d.name}` : copy.appName;
      update((s) => refreshCache(s, eventId, { name: d.name, exchangeDate: d.exchangeDate }));
    },
    [eventId, update],
  );
  const onGone = useCallback(() => setGone(true), []);
  const onClaimLost = useCallback(() => {
    update((s) => dropClaim(s, eventId));
    setClaimLost(true);
  }, [eventId, update]);
  const onOrganizerLost = useCallback(() => update((s) => dropOrganizer(s, eventId)), [eventId, update]);

  useEffect(() => () => void (document.title = copy.appName), []);

  if (gone) {
    return (
      <GoneScreen
        kind="gone"
        onForget={
          entry
            ? () => {
                update((s) => forget(s, eventId));
                navigate("#/");
              }
            : undefined
        }
      />
    );
  }

  const participantPane = entry?.participantToken ? (
    <MyMatchView key={entry.participantToken} eventId={eventId} token={entry.participantToken} onDetails={onDetails} onLost={onClaimLost} onGone={onGone} />
  ) : (
    <JoinView eventId={eventId} notice={claimLost ? copy.claimLost : null} onDetails={onDetails} onGone={onGone} />
  );

  if (!entry?.organizerToken) return participantPane;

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
        {tab === "organize" ? (
          <OrganizeView key={entry.organizerToken} eventId={eventId} token={entry.organizerToken} onDetails={onDetails} onLost={onOrganizerLost} onGone={onGone} />
        ) : (
          participantPane
        )}
      </div>
    </div>
  );
}
