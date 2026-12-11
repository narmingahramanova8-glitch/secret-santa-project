import { useEffect, useId, useRef, type ReactNode } from "react";
import bow from "../../assets/storybook/bow-red.png";
import { copy } from "../../copy";

interface Props {
  open: boolean;
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  identity?: boolean;
  /** Only the confirm button (an acknowledgement). */
  single?: boolean;
  tone?: "default" | "danger";
  onConfirm: () => void;
  onCancel: () => void;
}

/** Native modal dialog: focus trap, Escape = cancel, focus returns to the opener. */
export function ConfirmDialog({ open, title, body, confirmLabel, cancelLabel, identity, single, tone = "default", onConfirm, onCancel }: Props) {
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
      className="panel"
    >
      {identity && <img src={bow} alt="" width={52} height={52} className="art mb-2" />}
      <h2 id={titleId} className="section-title">
        {title}
      </h2>
      {body && (
        <div id={bodyId} className="mt-2 text-ink-soft">
          {body}
        </div>
      )}
      <div className="mt-3.5 flex flex-wrap justify-end gap-2">
        {!single && (
          <button type="button" className="btn-secondary" onClick={onCancel}>
            {cancelLabel ?? copy.cancel}
          </button>
        )}
        <button
          type="button"
          autoFocus
          className="btn-primary"
          data-tone={tone}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
