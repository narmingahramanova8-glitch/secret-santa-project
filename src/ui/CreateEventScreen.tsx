import { useRef, useState } from "react";
import hedgehog from "../assets/storybook/scene-hedgehog-list.png";
import holly from "../assets/storybook/sprig-holly.png";
import { copy } from "../copy";
import type { ClientErrorCode } from "../domain/api";
import { newId } from "../domain/ids";
import { LIMITS } from "../domain/types";
import { normalizeName, validateBudget, validateEventName, validateParticipantName } from "../domain/validation";
import { api } from "../net/api";
import { newSecret } from "../share/links";
import { useDevice } from "../state/device";
import { navigate, nowIso } from "../state/navigate";
import { rememberOrganizer } from "../storage/deviceEvents";
import { ErrorNotice } from "./components/Feedback";
import { ExclusionsEditor, type EditableRule } from "./components/ExclusionsEditor";
import { NameEditor } from "./components/NameEditor";
import { EventDetailsForm } from "./EventDetailsForm";

export interface CreateDraft {
  name: string;
  exchangeDate: string | null;
  budget: string;
  exclusionsEnabled: boolean;
  people: { id: string; name: string }[];
  rules: EditableRule[];
}

export const emptyDraft = (): CreateDraft => ({ name: "", exchangeDate: null, budget: "", exclusionsEnabled: false, people: [], rules: [] });

/** Organizer creates the event online (US1, FR-001, FR-002). */
export function CreateEventScreen({ initial, onCreated }: { initial?: CreateDraft; onCreated?: () => void }) {
  const { update } = useDevice();
  const [draft, setDraft] = useState<CreateDraft>(initial ?? emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ClientErrorCode | null>(null);
  // Kept across Retry so a create that reached the server is not made twice (FR-070).
  const secrets = useRef<{ eventId: string; organizerToken: string } | null>(null);

  const set = (patch: Partial<CreateDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError(null);
  };

  const people = draft.people;
  const tooFew = people.length < LIMITS.participantsMin;
  const blocker = validateEventName(draft.name) ?? validateBudget(draft.budget) ?? (tooFew ? copy.createNeedMore(people.length) : undefined);

  const create = async () => {
    setTried(true);
    if (blocker) return;
    secrets.current ??= { eventId: newSecret(), organizerToken: newSecret() };
    const { eventId, organizerToken } = secrets.current;
    const index = new Map(people.map((p, i) => [p.id, i]));
    setBusy(true);
    const res = await api.call("createEvent", {
      eventId,
      organizerToken,
      details: { name: draft.name.trim(), exchangeDate: draft.exchangeDate, budget: draft.budget.trim(), exclusionsEnabled: draft.exclusionsEnabled },
      names: people.map((p) => p.name),
      exclusions: draft.rules.map((r) => ({ a: index.get(r.a)!, b: index.get(r.b)! })),
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    update((s) => rememberOrganizer(s, eventId, organizerToken, { name: draft.name.trim(), exchangeDate: draft.exchangeDate }, nowIso()));
    onCreated?.();
    navigate(`#/e/${eventId}`);
  };

  return (
    <div className="grid gap-3">
      <section aria-labelledby="event-heading" className="card p-[15px]">
        <div className="mb-1 flex items-center justify-between gap-2">
          <h2 id="event-heading" className="section-title">
            {copy.createHeading}
          </h2>
          <img src={holly} alt="" width={39} height={26} className="art mx-0 shrink-0" />
        </div>
        <p className="mb-3 text-[0.8125rem] text-ink-soft">{copy.createIntro}</p>
        <EventDetailsForm value={draft} onChange={set} showErrors={tried} />
      </section>

      <section aria-labelledby="people-heading" className="card p-[15px]">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 id="people-heading" className="section-title">
            {copy.participantsHeading}
          </h2>
          <span className="shrink-0 text-[0.8125rem] font-semibold text-ink-soft">{copy.participantCount(people.length)}</span>
        </div>
        <NameEditor
          submitLabel={copy.addParticipant}
          onSubmit={(name) => {
            const problem = validateParticipantName(name, people);
            if (problem) return problem;
            set({ people: [...people, { id: newId(), name: normalizeName(name) }] });
            return null;
          }}
        />
        {people.length === 0 ? (
          <div className="mt-1 grid grid-cols-[84px_minmax(0,1fr)] items-center gap-3 border-t border-dashed border-edge pt-2.5">
            <img src={hedgehog} alt="" width={84} height={84} className="art" />
            <p className="text-[0.8125rem] text-ink-soft">{copy.noParticipants}</p>
          </div>
        ) : (
          <ul className="mt-1 divide-y divide-edge border-t border-edge">
            {people.map((p) => (
              <li key={p.id} className="py-1">
                {editingId === p.id ? (
                  <NameEditor
                    initial={p.name}
                    submitLabel={copy.save}
                    onCancel={() => setEditingId(null)}
                    onSubmit={(name) => {
                      const problem = validateParticipantName(name, people, p.id);
                      if (problem) return problem;
                      set({ people: people.map((x) => (x.id === p.id ? { ...x, name: normalizeName(name) } : x)) });
                      setEditingId(null);
                      return null;
                    }}
                  />
                ) : (
                  <div className="flex items-center gap-1.5">
                    <p className="min-w-0 flex-1 font-semibold break-words">{p.name}</p>
                    <button type="button" className="btn-stitched shrink-0" onClick={() => setEditingId(p.id)} aria-label={`${copy.edit} ${p.name}`}>
                      {copy.edit}
                    </button>
                    <button
                      type="button"
                      className="btn-stitched shrink-0 text-berry"
                      aria-label={`${copy.remove} ${p.name}`}
                      onClick={() => set({ people: people.filter((x) => x.id !== p.id), rules: draft.rules.filter((r) => r.a !== p.id && r.b !== p.id) })}
                    >
                      {copy.remove}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ExclusionsEditor participants={people} rules={draft.rules} enabled={draft.exclusionsEnabled} onChange={({ enabled, rules }) => set({ exclusionsEnabled: enabled, rules })} />

      <section aria-label={copy.createEvent} className="flex flex-col items-center gap-1.5 pt-2 text-center">
        <button type="button" className="btn-primary min-h-[49px] min-w-[170px] text-base" disabled={busy} aria-describedby="create-hint" onClick={create}>
          {busy ? copy.creating : copy.createEvent}
        </button>
        <p id="create-hint" aria-live="polite" className={tried && blocker ? "error-text" : "text-[0.8125rem] text-ink-soft"}>
          {tried ? (blocker ?? "") : ""}
        </p>
        <ErrorNotice error={error} onRetry={create} />
      </section>
    </div>
  );
}
