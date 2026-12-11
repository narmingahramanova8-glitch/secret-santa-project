import { useId, useState, type FormEvent } from "react";
import { copy } from "../../copy";
import { LIMITS } from "../../domain/types";

interface Props {
  initial?: string;
  submitLabel: string;
  /** Returns a problem to show, or null when accepted. May be async (a server call). */
  onSubmit: (name: string) => string | null | Promise<string | null>;
  onCancel?: () => void;
  disabled?: boolean;
}

/** Add or rename one person: a single labelled field with its error tied to it. */
export function NameEditor({ initial = "", submitLabel, onSubmit, onCancel, disabled }: Props) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const problem = await onSubmit(value);
    setBusy(false);
    setError(problem);
    if (!problem && !onCancel) setValue("");
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-2">
      <div className="min-w-0 flex-1 basis-40">
        <label htmlFor={`${id}-name`} className="field-label">
          {copy.name}
        </label>
        <input
          id={`${id}-name`}
          className="field"
          value={value}
          autoComplete="off"
          maxLength={LIMITS.name * 2}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
        />
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={busy || disabled}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel}>
            {copy.cancel}
          </button>
        )}
      </div>
      <p id={`${id}-err`} aria-live="polite" className="error-text basis-full">
        {error ?? ""}
      </p>
    </form>
  );
}
