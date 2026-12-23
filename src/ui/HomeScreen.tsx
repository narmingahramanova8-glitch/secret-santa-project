import { useEffect, useState } from "react";
import star from "../assets/storybook/star-gold.png";
import { copy } from "../copy";
import type { MyEvent } from "../domain/api";
import { formatDate } from "../domain/validation";
import { useAccount } from "../state/account";
import { useDevice } from "../state/device";
import { navigate } from "../state/navigate";
import type { StoredStateV2 } from "../storage/schema";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { CreateEventScreen, emptyDraft, type CreateDraft } from "./CreateEventScreen";

const roleOf = (e: MyEvent) => (e.organizer && e.participant ? copy.roleBoth : e.organizer ? copy.roleOrganizer : copy.roleParticipant);

/** The old device-only event as a draft: details, names and rules only (FR-061). */
function draftFromLegacy(legacy: StoredStateV2): CreateDraft {
  return {
    ...emptyDraft(),
    name: legacy.event.name,
    exchangeDate: legacy.event.exchangeDate,
    budget: legacy.event.budget,
    exclusionsEnabled: legacy.event.exclusionsEnabled,
    people: legacy.participants.map((p) => ({ id: p.id, name: p.name })),
    rules: legacy.exclusions.map((r) => ({ id: r.id, a: r.a, b: r.b })),
  };
}

/** "My events" of this account, on any device, or the create form when there are none (005 FR-021). */
export function HomeScreen() {
  const { state, update } = useDevice();
  const { account, reload } = useAccount();
  const [fresh, setFresh] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [importing, setImporting] = useState(false);
  const legacy = state.legacy;
  const events = account.status === "signed-in" ? account.events : [];

  // Coming back here, the list may be older than what was just done; look again.
  useEffect(() => {
    let live = true;
    void reload().then(() => live && setFresh(true));
    return () => {
      live = false;
    };
  }, [reload]);

  if (importing && legacy) {
    return <CreateEventScreen initial={draftFromLegacy(legacy)} onCreated={() => update((s) => ({ ...s, legacy: null }))} />;
  }
  if (events.length === 0 && !fresh) return <p className="text-center text-ink-soft">{copy.loading}</p>;
  if (events.length === 0 && !legacy) return <CreateEventScreen />;

  return (
    <div className="grid gap-3">
      {legacy && (
        <section aria-labelledby="legacy-heading" className="card p-[15px]">
          <h2 id="legacy-heading" className="section-title">
            {copy.legacyHeading}
          </h2>
          <p className="mt-2 text-[0.8125rem] text-ink-soft">{copy.legacyBody(legacy.event.name)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={() => setImporting(true)}>
              {copy.legacyImport}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setDiscarding(true)}>
              {copy.legacyDiscard}
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="my-events-heading" className="card p-[15px]">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 id="my-events-heading" className="section-title">
            {copy.myEvents}
          </h2>
          <img src={star} alt="" width={25} height={25} className="art mx-0 shrink-0" />
        </div>
        {events.length === 0 ? (
          <p className="text-ink-soft">—</p>
        ) : (
          <ul className="divide-y divide-edge border-t border-edge">
            {events.map((e) => (
              <li key={e.eventId} className="py-2">
                <a href={`#/e/${e.eventId}`} className="block smooth-corners [--corner:8px] hover:bg-notice">
                  <span className="block font-display text-lg font-semibold break-words text-evergreen">{e.name || copy.appName}</span>
                  <span className="block text-[0.8125rem] text-ink-soft">
                    {[roleOf(e), formatDate(e.exchangeDate)].filter(Boolean).join(" · ")}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex justify-center pt-1">
        <button type="button" className="btn-primary min-h-[49px] min-w-[170px] text-base" onClick={() => navigate("#/new")}>
          {copy.newEvent}
        </button>
      </div>

      <ConfirmDialog
        open={discarding}
        title={copy.legacyDiscardTitle}
        body={copy.legacyDiscardBody}
        confirmLabel={copy.legacyDiscardYes}
        tone="danger"
        onCancel={() => setDiscarding(false)}
        onConfirm={() => {
          setDiscarding(false);
          update((s) => ({ ...s, legacy: null }));
        }}
      />
    </div>
  );
}
