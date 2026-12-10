import { useCallback, useEffect, useRef, useState } from "react";
import { copy } from "../../copy";
import { copyText } from "../clipboard";

/** "Copied!" toast, announced politely. */
export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDone, 2200);
    return () => clearTimeout(t);
  }, [message, onDone]);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center">
      {message && (
        <div className="fade-in rounded-full bg-gold px-5 py-2 font-semibold text-pine shadow-lg">{message}</div>
      )}
    </div>
  );
}

/** Shown when the browser blocks the clipboard (FR-029). */
export function CopyFallbackDialog({ text, onClose }: { text: string | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (text !== null && !d.open) {
      d.showModal();
      areaRef.current?.select();
    }
    if (text === null && d.open) d.close();
  }, [text]);
  return (
    <dialog
      ref={ref}
      aria-labelledby="copy-fallback-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="card m-auto w-[min(92vw,32rem)] p-6"
    >
      <h2 id="copy-fallback-title" className="font-display text-2xl font-semibold text-evergreen">
        {copy.copyManualTitle}
      </h2>
      <p className="mt-2 text-ink-soft">{copy.copyManualBody}</p>
      <textarea
        ref={areaRef}
        readOnly
        value={text ?? ""}
        rows={6}
        aria-label={copy.copyManualTitle}
        className="field mt-4 font-mono text-sm"
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="mt-4 flex justify-end">
        <button type="button" className="btn-primary" onClick={onClose}>
          {copy.close}
        </button>
      </div>
    </dialog>
  );
}

/** Copy with toast on success and the manual fallback on failure. */
export function useCopy() {
  const [toast, setToast] = useState<string | null>(null);
  const [fallback, setFallback] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  const run = async (text: string) => {
    if (await copyText(text)) setToast(copy.copied);
    else setFallback(text);
  };
  const ui = (
    <>
      <Toast message={toast} onDone={clearToast} />
      <CopyFallbackDialog text={fallback} onClose={() => setFallback(null)} />
    </>
  );
  return { copy: run, ui };
}

export function StorageBanner() {
  return (
    <div role="status" className="bg-gold px-4 py-2 text-center text-sm font-semibold text-pine">
      {copy.storageUnavailable}
    </div>
  );
}
