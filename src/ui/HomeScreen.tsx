import { useState } from "react";
import star from "../assets/storybook/star-gold.png";
import { copy } from "../copy";
import { formatDate } from "../domain/validation";
import { useDevice } from "../state/device";
import { navigate } from "../state/navigate";
import { forget } from "../storage/deviceEvents";
import type { DeviceEvent, StoredStateV2 } from "../storage/schema";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { CreateEventScreen, emptyDraft, type CreateDraft } from "./CreateEventScreen";

const roleOf = (e: DeviceEvent) =>
  e.organizerToken && e.participantToken ? copy.roleBoth : e.organizerToken ? copy.roleOrganizer : copy.roleParticipant;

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

/** "My events" on this device (FR-006, FR-007), or the create form when there are none. */
export function HomeScreen() {
  const { state, update } = useDevice();
  const [forgetting, setForgetting] = useState<DeviceEvent | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [importing, setImporting] = useState(false);
  const legacy = state.legacy;

  if (importing && legacy) {
    return <CreateEventScreen initial={draftFromLegacy(legacy)} onCreated={() => update((s) => ({ ...s, legacy: null }))} />;
  }
  if (state.events.length === 0 && !legacy) return <CreateEventScreen />;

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
        {state.events.length === 0 ? (
          <p className="text-ink-soft">—</p>
        ) : (
          <ul className="divide-y divide-edge border-t border-edge">
            {state.events.map((e) => (
              <li key={e.eventId} className="flex items-center gap-2 py-2">
                <a href={`#/e/${e.eventId}`} className="min-w-0 flex-1 smooth-corners [--corner:8px] hover:bg-notice">
                  <span className="block font-display text-lg font-semibold break-words text-evergreen">{e.name || copy.appName}</span>
                  <span className="block text-[0.8125rem] text-ink-soft">
                    {[roleOf(e), formatDate(e.exchangeDate)].filter(Boolean).join(" · ")}
                  </span>
                </a>
                <button type="button" className="btn-stitched shrink-0" aria-label={`${copy.forget} ${e.name}`} onClick={() => setForgetting(e)}>
                  {copy.forget}
                </button>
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
        open={forgetting !== null}
        title={copy.forgetTitle(forgetting?.name ?? "")}
        body={copy.forgetBody}
        confirmLabel={copy.forgetYes}
        tone="danger"
        onCancel={() => setForgetting(null)}
        onConfirm={() => {
          const id = forgetting!.eventId;
          setForgetting(null);
          update((s) => forget(s, id));
        }}
      />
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
