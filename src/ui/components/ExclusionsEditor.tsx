import { useId, useState } from "react";
import { copy } from "../../copy";
import { validateRule } from "../../domain/validation";

export interface EditableRule {
  id: string;
  a: string;
  b: string;
}

interface Props {
  participants: { id: string; name: string }[];
  rules: EditableRule[];
  enabled: boolean;
  onChange: (next: { enabled: boolean; rules: EditableRule[] }) => void;
  disabled?: boolean;
}

/** Two-way "must not draw" rules (001 FR-010). Holds no app state: the caller saves each change. */
export function ExclusionsEditor({ participants, rules, enabled, onChange, disabled }: Props) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [error, setError] = useState<string | undefined>();
  const id = useId();
  const nameOf = (pid: string) => participants.find((p) => p.id === pid)?.name ?? "?";

  const addRule = () => {
    const err = validateRule(a, b, rules);
    setError(err);
    if (err) return;
    onChange({ enabled, rules: [...rules, { id: `${a}|${b}`, a, b }] });
    setA("");
    setB("");
  };

  const picker = (value: string, set: (v: string) => void, label: string, suffix: string) => (
    <div className="min-w-0 flex-1">
      <label htmlFor={`${id}-${suffix}`} className="field-label">
        {label}
      </label>
      <div className="select-wrap">
        <select id={`${id}-${suffix}`} className="field" value={value} onChange={(e) => (set(e.target.value), setError(undefined))}>
          <option value="">{copy.chooseSomeone}</option>
          {participants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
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
          checked={enabled}
          disabled={disabled}
          onChange={(e) => onChange({ enabled: e.target.checked, rules })}
        />
        <span>
          <span className="font-semibold">{copy.exclusionsToggle}</span>
          <span className="mt-0.5 block text-[0.8125rem] text-ink-soft">{copy.exclusionsHelp}</span>
        </span>
      </label>

      {!enabled && rules.length > 0 && <p className="mt-3 text-sm text-ink-soft">{copy.exclusionsOffNote(rules.length)}</p>}

      {enabled && (
        <div className="mt-4">
          <div className="grid grid-cols-2 gap-2">
            {picker(a, setA, copy.rulePersonA, "a")}
            {picker(b, setB, copy.rulePersonB, "b")}
          </div>
          <button type="button" className="btn-secondary mt-2" onClick={addRule} disabled={disabled || participants.length < 2}>
            {copy.addRule}
          </button>
          <p aria-live="polite" className="error-text mt-2 min-h-5">
            {error ?? ""}
          </p>
          {rules.length === 0 ? (
            <p className="text-ink-soft">{copy.noRules}</p>
          ) : (
            <ul className="mt-1 flex flex-wrap gap-2">
              {rules.map((r) => (
                <li key={r.id} className="flex items-center gap-2 rounded-full bg-cream-dark py-1 pr-1 pl-3 text-sm font-semibold">
                  <span className="break-all">
                    {nameOf(r.a)} <span className="text-berry">✕</span> {nameOf(r.b)}
                  </span>
                  <button
                    type="button"
                    className="btn-stitched shrink-0"
                    disabled={disabled}
                    aria-label={copy.removeRule(nameOf(r.a), nameOf(r.b))}
                    onClick={() => onChange({ enabled, rules: rules.filter((x) => x.id !== r.id) })}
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
