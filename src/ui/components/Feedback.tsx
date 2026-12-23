import { useCallback, useEffect, useRef, useState } from "react";
import { copy } from "../../copy";
import type { ClientErrorCode } from "../../domain/api";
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
        <div className="fade-in rounded-full bg-notice px-5 py-2 font-semibold text-evergreen shadow-lg">{message}</div>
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
      className="panel max-w-[30rem]"
    >
      <h2 id="copy-fallback-title" className="section-title">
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
    <div role="status" className="border border-edge bg-notice px-2.5 py-2 text-center text-[0.8125rem] font-semibold text-evergreen">
      {copy.storageUnavailable}
    </div>
  );
}

/** Plain-language text for a failed call (FR-070). */
export function errorText(error: ClientErrorCode, detail?: unknown): string {
  if ((detail as { reason?: string } | undefined)?.reason === "too-many-events") return copy.errTooManyEvents;
  switch (error) {
    case "offline":
      return copy.errOffline;
    case "busy":
      return copy.errBusy;
    case "rate-limited":
      return copy.errRateLimited;
    case "invalid":
      return copy.errInvalid;
    case "not-allowed":
    case "forbidden":
    case "taken":
    case "confirm-required":
    case "impossible":
    case "not-found":
      return copy.errNotAllowed;
    default:
      return copy.errServer;
  }
}

/** A failed call (`error`) or a ready-made message, with an optional Retry. */
export function ErrorNotice({ error, detail, message, onRetry }: { error?: ClientErrorCode | null; detail?: unknown; message?: string | null; onRetry?: () => void }) {
  const text = message ?? (error ? errorText(error, detail) : null);
  if (!text) return null;
  return (
    <div role="alert" className="notice flex flex-wrap items-center justify-between gap-2">
      <span>{text}</span>
      {onRetry && (
        <button type="button" className="btn-stitched" onClick={onRetry}>
          {copy.retry}
        </button>
      )}
    </div>
  );
}
