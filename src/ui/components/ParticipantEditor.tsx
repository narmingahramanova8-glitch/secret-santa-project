import { useId, useState, type FormEvent } from "react";
import { copy } from "../../copy";
import { LIMITS } from "../../domain/types";
import type { ParticipantErrors, ParticipantInput } from "../../domain/validation";

interface Props {
  initial?: ParticipantInput;
  submitLabel: string;
  /** Returns errors, or null when saved. */
  onSubmit: (input: ParticipantInput) => ParticipantErrors | null;
  onCancel?: () => void;
  note?: string;
  compact?: boolean;
}

const EMPTY: ParticipantInput = { name: "", email: "", wishlist: "" };

/** Add or edit one person (FR-003, FR-003a). Errors are announced and tied to fields. */
export function ParticipantEditor({ initial = EMPTY, submitLabel, onSubmit, onCancel, note, compact }: Props) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<ParticipantErrors>({});
  const id = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = onSubmit(values);
    if (result) {
      setErrors(result);
      return;
    }
    setErrors({});
    if (!onCancel) setValues(EMPTY);
  };

  const set = (k: keyof ParticipantInput) => (v: string) => {
    setValues((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((s) => ({ ...s, [k]: undefined }));
  };

  const field = (k: keyof ParticipantInput, label: string, extra: { type?: string; placeholder?: string; max: number; area?: boolean }) => {
    const fid = `${id}-${k}`;
    const err = errors[k];
    const common = {
      id: fid,
      value: values[k],
      maxLength: extra.max,
      placeholder: extra.placeholder,
      "aria-invalid": err ? true : undefined,
      "aria-describedby": err ? `${fid}-err` : undefined,
      className: "field",
    };
    return (
      <div className={k === "wishlist" ? "sm:col-span-2" : undefined}>
        <label htmlFor={fid} className="field-label">
          {label}
        </label>
        {extra.area ? (
          <textarea {...common} rows={compact ? 2 : 2} onChange={(e) => set(k)(e.target.value)} />
        ) : (
          <input {...common} type={extra.type ?? "text"} autoComplete="off" onChange={(e) => set(k)(e.target.value)} />
        )}
        {err && (
          <p id={`${fid}-err`} className="error-text mt-1">
            {err}
          </p>
        )}
      </div>
    );
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
      {field("name", copy.name, { max: LIMITS.name * 2 })}
      {field("email", copy.email, { type: "email", placeholder: "name@example.com", max: 254 })}
      {field("wishlist", copy.wishlist, { placeholder: copy.wishlistPlaceholder, max: LIMITS.wishlist, area: true })}
      <div aria-live="polite" className="sr-only">
        {Object.values(errors).filter(Boolean).join(" ")}
      </div>
      {note && <p className="text-sm text-ink-soft sm:col-span-2">{note}</p>}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button type="submit" className="btn-primary">
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel}>
            {copy.cancel}
          </button>
        )}
      </div>
    </form>
  );
}
