import { useEffect, useMemo, useRef, useState } from "react";
import { copy } from "../copy";
import { formatDate } from "../domain/validation";
import { decodePayload } from "../share/shareLink";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { RevealCard } from "./components/RevealCard";

/**
 * Stand-alone reveal for one remote participant (FR-026a, FR-026d).
 * Reads only the link; never touches the organizer's saved event.
 */
export function SharedRevealPage({ encoded }: { encoded: string }) {
  const result = useMemo(() => decodePayload(encoded), [encoded]);
  const [stage, setStage] = useState<"intro" | "confirm" | "revealed">("intro");
  const startRef = useRef<HTMLButtonElement>(null);
  const backToIntro = useRef(false);

  useEffect(() => setStage("intro"), [encoded]);
  useEffect(() => {
    if (stage === "intro" && backToIntro.current) {
      backToIntro.current = false;
      startRef.current?.focus();
    }
  }, [stage]);

  useEffect(() => {
    document.title = result.ok ? `${copy.appName}: ${result.payload.e}` : copy.appName;
  }, [result]);

  const organizerLink = `${window.location.pathname}#`;

  if (!result.ok) {
    return (
      <div className="card mx-auto max-w-md p-6 text-center">
        <p className="text-5xl" aria-hidden="true">
          🧩
        </p>
        <h2 className="font-display mt-2 text-2xl font-semibold text-evergreen">
          {result.error === "newer" ? copy.sharedNewer : copy.sharedBroken}
        </h2>
        <a className="btn-secondary mt-5" href={organizerLink}>
          {copy.openOrganizerApp}
        </a>
      </div>
    );
  }

  const p = result.payload;

  if (stage === "revealed") {
    return (
      <RevealCard
        giver={p.g}
        recipient={p.r}
        budget={p.b}
        exchangeDate={p.d}
        wishlist={p.w}
        hideLabel={copy.hide}
        onHide={() => {
          backToIntro.current = true;
          setStage("intro");
        }}
      />
    );
  }

  return (
    <div className="card mx-auto max-w-md p-6 text-center">
      <p className="text-6xl" aria-hidden="true">
        🎁
      </p>
      <p className="mt-3 text-sm font-semibold tracking-wide text-ink-soft uppercase">{p.e}</p>
      <h2 className="font-display mt-1 text-3xl font-semibold text-evergreen">{copy.sharedWaiting(p.g)}</h2>
      <button ref={startRef} type="button" className="btn-primary mt-6 w-full" onClick={() => setStage("confirm")}>
        {copy.confirmIdentityYes(p.g)}
      </button>
      <p className="mt-4 text-sm text-ink-soft">{copy.sharedOn(formatDate(p.t))}</p>
      <ConfirmDialog
        open={stage === "confirm"}
        title={copy.confirmIdentityTitle(p.g)}
        body={copy.confirmIdentityBody}
        confirmLabel={copy.confirmIdentityYes(p.g)}
        cancelLabel={copy.notMe}
        onCancel={() => setStage("intro")}
        onConfirm={() => setStage("revealed")}
      />
    </div>
  );
}
