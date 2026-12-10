import { useId } from "react";
import { copy } from "../copy";
import { LIMITS, type EventDetails } from "../domain/types";
import { isPastDate, validateEventName } from "../domain/validation";
import type { Action } from "../state/reducer";

/** Event name, date and budget (FR-001, FR-002). Used in setup and in Manage event. */
export function EventDetailsForm({ event, dispatch }: { event: EventDetails; dispatch: (a: Action) => void }) {
  const id = useId();
  const nameError = event.name !== "" ? validateEventName(event.name) : undefined;
  const past = isPastDate(event.exchangeDate);

  return (
    <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
      <div>
        <label htmlFor={`${id}-name`} className="field-label">
          {copy.eventName}
        </label>
        <input
          id={`${id}-name`}
          className="field"
          value={event.name}
          maxLength={LIMITS.eventName}
          placeholder={copy.eventNamePlaceholder}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? `${id}-name-err` : undefined}
          onChange={(e) => dispatch({ type: "setEventDetails", name: e.target.value })}
        />
        {nameError && (
          <p id={`${id}-name-err`} className="error-text mt-1">
            {nameError}
          </p>
        )}
      </div>
      <div>
        <label htmlFor={`${id}-date`} className="field-label">
          {copy.exchangeDate}
        </label>
        <input
          id={`${id}-date`}
          type="date"
          className="field"
          value={event.exchangeDate ?? ""}
          aria-describedby={past ? `${id}-date-warn` : undefined}
          onChange={(e) => dispatch({ type: "setEventDetails", exchangeDate: e.target.value || null })}
        />
      </div>
      <div>
        <label htmlFor={`${id}-budget`} className="field-label">
          {copy.budget}
        </label>
        <input
          id={`${id}-budget`}
          className="field"
          value={event.budget}
          maxLength={LIMITS.budget}
          placeholder={copy.budgetPlaceholder}
          onChange={(e) => dispatch({ type: "setEventDetails", budget: e.target.value })}
        />
      </div>
      {past && (
        <p id={`${id}-date-warn`} role="status" className="text-sm font-medium text-ink-soft sm:col-span-3">
          ⚠️ {copy.pastDateWarning}
        </p>
      )}
    </div>
  );
}
