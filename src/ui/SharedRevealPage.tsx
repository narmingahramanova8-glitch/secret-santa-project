import { useEffect, useMemo, useRef, useState } from "react";
import fox from "../assets/storybook/scene-fox-envelope.png";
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
      <div className="card px-4 py-5 text-center">
        <img src={fox} alt="" width={144} height={144} className="art mb-3" />
        <h2 className="section-title">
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
    <div className="card px-4 py-5 text-center">
      <img src={fox} alt="" width={144} height={144} className="art mb-3" />
      <p className="overline">{p.e}</p>
      <h2 className="section-title mt-1 mb-3.5 text-[1.8125rem]">{copy.sharedWaiting(p.g)}</h2>
      <button ref={startRef} type="button" className="btn-primary w-full" onClick={() => setStage("confirm")}>
        {copy.confirmIdentityYes(p.g)}
      </button>
      <p className="mt-2.5 text-[0.8125rem] text-ink-soft">{copy.sharedOn(formatDate(p.t))}</p>
      <ConfirmDialog
        open={stage === "confirm"}
        title={copy.confirmIdentityTitle(p.g)}
        body={copy.confirmIdentityBody}
        confirmLabel={copy.confirmIdentityYes(p.g)}
        cancelLabel={copy.notMe}
        identity
        onCancel={() => setStage("intro")}
        onConfirm={() => setStage("revealed")}
      />
    </div>
  );
}
