import { useState } from "react";
import star from "../assets/storybook/star-gold.png";
import { copy } from "../copy";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { useCopy } from "./components/Feedback";

/** Unreadable or newer saved data: nothing is deleted without confirmation (FR-034). */
export function RecoveryScreen({ kind, raw, onStartFresh }: { kind: "corrupt" | "future"; raw: string; onStartFresh: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const { copy: copyToClipboard, ui } = useCopy();
  return (
    <div className="card px-4 py-5 text-center">
      <img src={star} alt="" width={25} height={25} className="art mb-3" />
      <h2 className="section-title text-[1.6875rem]">
        {kind === "future" ? copy.recoveryFutureTitle : copy.recoveryCorruptTitle}
      </h2>
      {kind === "future" && <p className="mt-2">{copy.recoveryFutureBody}</p>}
      <p className="mt-2 text-ink-soft">{copy.recoveryBody}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-secondary" onClick={() => copyToClipboard(raw)}>
          {copy.copySavedData}
        </button>
        <button type="button" className="btn-primary" onClick={() => setConfirming(true)}>
          {copy.startFresh}
        </button>
      </div>
      <ConfirmDialog
        open={confirming}
        title={copy.startFreshTitle}
        body={copy.startFreshBody}
        confirmLabel={copy.startFreshYes}
        tone="danger"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onStartFresh();
        }}
      />
      {ui}
    </div>
  );
}
