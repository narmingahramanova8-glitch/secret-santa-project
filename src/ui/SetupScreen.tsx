import { useId, useState } from "react";
import bells from "../assets/storybook/divider-bells.png";
import hedgehog from "../assets/storybook/scene-hedgehog-list.png";
import holly from "../assets/storybook/sprig-holly.png";
import { copy } from "../copy";
import { draw } from "../domain/draw";
import { newId } from "../domain/ids";
import { LIMITS, type AppState } from "../domain/types";
import { validateEventName, validateParticipant, validateRule, type ParticipantInput } from "../domain/validation";
import { activeRules, type Action } from "../state/reducer";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ParticipantEditor } from "./components/ParticipantEditor";
import { EventDetailsForm } from "./EventDetailsForm";

interface Props {
  state: AppState;
  dispatch: (a: Action) => void;
  onDrawn: () => void;
}

const listNames = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

export function SetupScreen({ state, dispatch, onDrawn }: Props) {
  const { event, participants } = state;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [drawError, setDrawError] = useState<string[] | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name ?? "?";

  const addParticipant = (input: ParticipantInput) => {
    const errors = validateParticipant(input, participants);
    if (Object.keys(errors).length) return errors;
    dispatch({ type: "addParticipant", id: newId(), input });
    setDrawError(null);
    return null;
  };

  const editParticipant = (id: string) => (input: ParticipantInput) => {
    const errors = validateParticipant(input, participants, id);
    if (Object.keys(errors).length) return errors;
    dispatch({ type: "editParticipant", id, input });
    setEditingId(null);
    return null;
  };

  const eventNameError = validateEventName(event.name);
  const tooFew = participants.length < LIMITS.participantsMin;
  const drawBlocker = tooFew ? copy.drawNeedMore(participants.length) : eventNameError;

  const runDraw = () => {
    const result = draw({ participantIds: participants.map((p) => p.id), exclusions: activeRules(state) });
    if (result.ok) {
      setDrawError(null);
      dispatch({ type: "applyDraw", assignments: result.assignments, createdAt: new Date().toISOString() });
      onDrawn();
    } else if (result.reason === "impossible") {
      setDrawError(result.blocked.map(nameOf));
    }
  };

  return (
    <div className="grid gap-3">
      <section aria-labelledby="event-heading" className="card p-[15px]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="event-heading" className="section-title">{copy.eventHeading}</h2>
          <img src={holly} alt="" width={39} height={26} className="art mx-0 shrink-0" />
        </div>
        <EventDetailsForm event={event} dispatch={dispatch} />
      </section>

      <section aria-labelledby="people-heading" className="card p-[15px]">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 id="people-heading" className="section-title">
            {copy.participantsHeading}
          </h2>
          <span className="shrink-0 text-[0.8125rem] font-semibold text-ink-soft">{copy.participantCount(participants.length)}</span>
        </div>
        <ParticipantEditor submitLabel={copy.addParticipant} onSubmit={addParticipant} />

        {participants.length === 0 ? (
          <div className="mt-3 grid grid-cols-[84px_minmax(0,1fr)] items-center gap-3 border-t border-dashed border-edge pt-2.5">
            <img src={hedgehog} alt="" width={84} height={84} className="art" />
            <p className="text-[0.8125rem] text-ink-soft">{copy.noParticipants}</p>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-edge border-t border-edge">
            {participants.map((p) => (
              <li key={p.id} className="py-1">
                {editingId === p.id ? (
                  <ParticipantEditor
                    initial={{ name: p.name, email: p.email, wishlist: p.wishlist }}
                    submitLabel={copy.save}
                    onSubmit={editParticipant(p.id)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <div className="flex items-center gap-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold break-words">{p.name}</p>
                      {(p.email || p.wishlist) && (
                        <p className="text-sm break-words text-ink-soft">
                          {[p.email, p.wishlist].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                    <button type="button" className="btn-stitched shrink-0" onClick={() => setEditingId(p.id)} aria-label={`${copy.edit} ${p.name}`}>
                      {copy.edit}
                    </button>
                    <button
                      type="button"
                      className="btn-stitched shrink-0 text-berry"
                      onClick={() => {
                        dispatch({ type: "removeParticipant", id: p.id });
                        setDrawError(null);
                      }}
                      aria-label={`${copy.remove} ${p.name}`}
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

      <ExclusionsSection state={state} dispatch={dispatch} onChange={() => setDrawError(null)} />

      <section aria-label={copy.draw} className="flex flex-col items-center gap-1.5 pt-2 text-center">
        {!tooFew && <img src={bells} alt="" width={135} height={27} className="art" />}
        <button type="button" className="btn-primary min-h-[49px] min-w-[170px] text-base" disabled={!!drawBlocker} aria-describedby="draw-hint" onClick={runDraw}>
          {copy.draw}
        </button>
        <p id="draw-hint" className="text-[0.8125rem] text-ink-soft">
          {drawBlocker ?? ""}
        </p>
        {drawError && (
          <div role="alert" className="card max-w-lg border-2 border-berry p-4 text-left">
            <p className="font-semibold text-berry">{copy.drawImpossible}</p>
            <p className="mt-1">
              {drawError.length === 1 ? copy.drawImpossibleOne(drawError[0]!) : copy.drawImpossibleWho(listNames(drawError))}
            </p>
            <p className="mt-1 text-ink-soft">{copy.drawImpossibleHint}</p>
          </div>
        )}
        {(participants.length > 0 || event.name) && (
          <button type="button" className="btn-link" onClick={() => setConfirmNew(true)}>
            {copy.newEvent}
          </button>
        )}
      </section>

      <ConfirmDialog
        open={confirmNew}
        title={copy.newEventTitle}
        body={copy.newEventBody}
        confirmLabel={copy.newEventYes}
        tone="danger"
        onCancel={() => setConfirmNew(false)}
        onConfirm={() => {
          setConfirmNew(false);
          setDrawError(null);
          dispatch({ type: "startNewEvent", createdAt: new Date().toISOString() });
        }}
      />
    </div>
  );
}

function ExclusionsSection({ state, dispatch, onChange }: { state: AppState; dispatch: (a: Action) => void; onChange: () => void }) {
  const { participants, exclusions, event } = state;
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [error, setError] = useState<string | undefined>();
  const id = useId();
  const nameOf = (pid: string) => participants.find((p) => p.id === pid)?.name ?? "?";

  const addRule = () => {
    const err = validateRule(a, b, exclusions);
    setError(err);
    if (err) return;
    dispatch({ type: "addRule", id: newId(), a, b });
    setA("");
    setB("");
    onChange();
  };

  const picker = (value: string, set: (v: string) => void, label: string, suffix: string) => (
    <div className="min-w-0 flex-1">
      <label htmlFor={`${id}-${suffix}`} className="field-label">
        {label}
      </label>
      <select id={`${id}-${suffix}`} className="field" value={value} onChange={(e) => (set(e.target.value), setError(undefined))}>
        <option value="">{copy.chooseSomeone}</option>
        {participants.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <section aria-labelledby={`${id}-heading`} className="card p-[15px]">
      <h2 id={`${id}-heading`} className="section-title">
        {copy.exclusionsHeading}
      </h2>
      <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-2 text-[0.8125rem]">
        <input
          type="checkbox"
          role="switch"
          className="mt-0.5 size-5 shrink-0 accent-evergreen"
          checked={event.exclusionsEnabled}
          onChange={(e) => {
            dispatch({ type: "setExclusionsEnabled", enabled: e.target.checked });
            onChange();
          }}
        />
        <span>
          <span className="font-semibold">{copy.exclusionsToggle}</span>
          <span className="mt-0.5 block text-[0.8125rem] text-ink-soft">{copy.exclusionsHelp}</span>
        </span>
      </label>

      {!event.exclusionsEnabled && exclusions.length > 0 && <p className="mt-3 text-sm text-ink-soft">{copy.exclusionsOffNote(exclusions.length)}</p>}

      {event.exclusionsEnabled && (
        <div className="mt-4">
          <div className="grid grid-cols-2 gap-2">
            {picker(a, setA, copy.rulePersonA, "a")}
            {picker(b, setB, copy.rulePersonB, "b")}
          </div>
          <button type="button" className="btn-secondary mt-2" onClick={addRule} disabled={participants.length < 2}>
            {copy.addRule}
          </button>
          <p aria-live="polite" className="error-text mt-2 min-h-5">
            {error ?? ""}
          </p>
          {exclusions.length === 0 ? (
            <p className="text-ink-soft">{copy.noRules}</p>
          ) : (
            <ul className="mt-1 flex flex-wrap gap-2">
              {exclusions.map((r) => (
                <li key={r.id} className="flex items-center gap-2 rounded-full bg-cream-dark py-1 pr-1 pl-3 text-sm font-semibold">
                  <span className="break-all">
                    {nameOf(r.a)} <span className="text-berry">✕</span> {nameOf(r.b)}
                  </span>
                  <button
                    type="button"
                    className="btn-stitched shrink-0"
                    aria-label={`${copy.remove} rule ${nameOf(r.a)} and ${nameOf(r.b)}`}
                    onClick={() => {
                      dispatch({ type: "removeRule", id: r.id });
                      onChange();
                    }}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
