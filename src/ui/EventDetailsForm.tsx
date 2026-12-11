import { useId } from "react";
import { copy } from "../copy";
import type { EventDetailsDto } from "../domain/api";
import { LIMITS } from "../domain/types";
import { isPastDate, validateEventName } from "../domain/validation";

type Details = Pick<EventDetailsDto, "name" | "exchangeDate" | "budget">;

/** Event name, date and budget (001 FR-001, FR-002). Used when creating and when organizing. */
export function EventDetailsForm({ value, onChange, showErrors = false }: { value: Details; onChange: (patch: Partial<Details>) => void; showErrors?: boolean }) {
  const id = useId();
  const nameError = value.name !== "" || showErrors ? validateEventName(value.name) : undefined;
  const past = isPastDate(value.exchangeDate);

  return (
    <div className="grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-2">
      <div className="col-span-2">
        <label htmlFor={`${id}-name`} className="field-label">
          {copy.eventName}
        </label>
        <input
          id={`${id}-name`}
          className="field"
          value={value.name}
          maxLength={LIMITS.eventName}
          placeholder={copy.eventNamePlaceholder}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? `${id}-name-err` : undefined}
          onChange={(e) => onChange({ name: e.target.value })}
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
          value={value.exchangeDate ?? ""}
          aria-describedby={past ? `${id}-date-warn` : undefined}
          onChange={(e) => onChange({ exchangeDate: e.target.value || null })}
        />
      </div>
      <div>
        <label htmlFor={`${id}-budget`} className="field-label">
          {copy.budget}
        </label>
        <input
          id={`${id}-budget`}
          className="field"
          value={value.budget}
          maxLength={LIMITS.budget}
          placeholder={copy.budgetPlaceholder}
          onChange={(e) => onChange({ budget: e.target.value })}
        />
      </div>
      {past && (
        <p id={`${id}-date-warn`} role="status" className="col-span-2 text-sm font-medium text-ink-soft">
          ⚠️ {copy.pastDateWarning}
        </p>
      )}
    </div>
  );
}
