import { useState } from "react";
import { copy } from "../copy";
import { validateParticipant, type ParticipantInput } from "../domain/validation";
import type { AppState } from "../domain/types";
import type { Action } from "../state/reducer";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ParticipantEditor } from "./components/ParticipantEditor";
import { EventDetailsForm } from "./EventDetailsForm";

interface Props {
  state: AppState;
  dispatch: (a: Action) => void;
  onDone: () => void;
}

/** After the draw: edit details and people, see locked lists, reset or start over (FR-031 – FR-033). */
export function ManageEventPanel({ state, dispatch, onDone }: Props) {
  const { event, participants, exclusions } = state;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"reset" | "new" | null>(null);
  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name ?? "?";

  const save = (id: string) => (input: ParticipantInput) => {
    const errors = validateParticipant(input, participants, id);
    if (Object.keys(errors).length) return errors;
    dispatch({ type: "editParticipant", id, input });
    setEditingId(null);
    return null;
  };

  return (
    <div className="grid gap-6">
      <section aria-labelledby="manage-heading" className="card p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="manage-heading" className="font-display text-3xl font-semibold text-evergreen">
            {copy.manageHeading}
          </h2>
          <button type="button" className="btn-primary" onClick={onDone}>
            {copy.done}
          </button>
        </div>
        <EventDetailsForm event={event} dispatch={dispatch} />
      </section>

      <section aria-labelledby="manage-people" className="card p-5 sm:p-6">
        <h3 id="manage-people" className="font-display text-2xl font-semibold text-evergreen">
          {copy.participantsHeading}
        </h3>
        <p className="mt-1 rounded-lg bg-cream-dark p-3 text-sm">🔒 {copy.lockedNote}</p>
        <ul className="mt-3 divide-y divide-cream-dark">
          {participants.map((p) => (
            <li key={p.id} className="py-3">
              {editingId === p.id ? (
                <ParticipantEditor
                  initial={{ name: p.name, email: p.email, wishlist: p.wishlist }}
                  submitLabel={copy.save}
                  note={copy.nameChangedNote}
                  onSubmit={save(p.id)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold break-words">{p.name}</p>
                    {(p.email || p.wishlist) && (
                      <p className="text-sm break-words text-ink-soft">{[p.email, p.wishlist].filter(Boolean).join(" · ")}</p>
                    )}
                  </div>
                  <button type="button" className="btn-secondary btn-small" aria-label={`${copy.edit} ${p.name}`} onClick={() => setEditingId(p.id)}>
                    {copy.edit}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {event.exclusionsEnabled && exclusions.length > 0 && (
          <>
            <h4 className="mt-4 font-semibold">{copy.rulesReadOnly}</h4>
            <ul className="mt-2 flex flex-wrap gap-2">
              {exclusions.map((r) => (
                <li key={r.id} className="rounded-full bg-cream-dark px-3 py-1 text-sm font-semibold">
                  {nameOf(r.a)} <span className="text-berry">✕</span> {nameOf(r.b)}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" className="btn-ghost-light" onClick={() => setConfirm("reset")}>
          ↺ {copy.resetDraw}
        </button>
        <button type="button" className="btn-ghost-light" onClick={() => setConfirm("new")}>
          {copy.newEvent}
        </button>
      </div>

      <ConfirmDialog
        open={confirm === "reset"}
        title={copy.resetDrawTitle}
        body={copy.resetDrawBody}
        confirmLabel={copy.resetDrawYes}
        tone="danger"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          dispatch({ type: "resetDraw" });
        }}
      />
      <ConfirmDialog
        open={confirm === "new"}
        title={copy.newEventTitle}
        body={copy.newEventBody}
        confirmLabel={copy.newEventYes}
        tone="danger"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          dispatch({ type: "startNewEvent", createdAt: new Date().toISOString() });
        }}
      />
    </div>
  );
}
