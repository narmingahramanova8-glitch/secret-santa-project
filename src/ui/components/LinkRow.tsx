import { useId } from "react";
import { copy } from "../../copy";

/** A link shown read-only with Copy and, where the browser has it, the system share sheet. */
export function LinkRow({ label, link, note, onCopy, shareText }: { label: string; link: string; note?: string; onCopy: (text: string) => void; shareText?: string }) {
  const id = useId();
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input id={id} readOnly value={link} className="field font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-describedby={note ? `${id}-note` : undefined} />
      {note && (
        <p id={`${id}-note`} className="mt-1 text-[0.8125rem] text-ink-soft">
          {note}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" onClick={() => onCopy(shareText ?? link)}>
          {shareText ? copy.announceCopy : copy.copyLink}
        </button>
        {canShare && (
          <button
            type="button"
            className="btn-stitched"
            onClick={() => navigator.share(shareText ? { text: shareText } : { url: link }).catch(() => undefined)}
          >
            {copy.share}
          </button>
        )}
      </div>
    </div>
  );
}
