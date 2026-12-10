import { useEffect, useId, useRef, type ReactNode } from "react";
import { copy } from "../../copy";

interface Props {
  open: boolean;
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  onConfirm: () => void;
  onCancel: () => void;
}

/** Native modal dialog: focus trap, Escape = cancel, focus returns to the opener. */
export function ConfirmDialog({ open, title, body, confirmLabel, cancelLabel, tone = "default", onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={body ? bodyId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="card m-auto w-[min(92vw,28rem)] p-6 text-ink"
    >
      <h2 id={titleId} className="font-display text-2xl font-semibold text-evergreen">
        {title}
      </h2>
      {body && (
        <div id={bodyId} className="mt-2 text-ink-soft">
          {body}
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          {cancelLabel ?? copy.cancel}
        </button>
        <button
          type="button"
          autoFocus
          className={tone === "danger" ? "btn bg-berry-dark text-cream hover:bg-berry" : "btn-primary"}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
