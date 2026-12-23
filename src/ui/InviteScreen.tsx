import { useCallback, useEffect, useState } from "react";
import bow from "../assets/storybook/bow-red.png";
import { copy } from "../copy";
import type { ActionResults, ClientErrorCode } from "../domain/api";
import { api } from "../net/api";
import { navigate } from "../state/navigate";
import { ErrorNotice } from "./components/Feedback";
import { GoneScreen } from "./GoneScreen";

/** A one-time invite to a name after the draw: "Are you [Name]?", then their page (US4, FR-033). */
export function InviteScreen({ eventId, token }: { eventId: string; token: string }) {
  const [invite, setInvite] = useState<ActionResults["getInvite"] | null>(null);
  const [failed, setFailed] = useState<{ error: ClientErrorCode; detail?: unknown; step: "open" | "accept" } | null>(null);
  const [busy, setBusy] = useState(false);

  const open = useCallback(async () => {
    setFailed(null);
    const res = await api.call("getInvite", { eventId, inviteToken: token });
    if (res.ok) setInvite(res.value);
    else setFailed({ error: res.error, detail: res.detail, step: "open" });
  }, [eventId, token]);
  useEffect(() => void open(), [open]);

  // The link leaves the address bar and the history once it is used (contracts/links.md).
  const toEvent = () => navigate(`#/e/${eventId}`, { replace: true });

  const accept = async () => {
    setBusy(true);
    setFailed(null);
    const res = await api.call("acceptInvite", { eventId, inviteToken: token });
    setBusy(false);
    if (res.ok) toEvent();
    else setFailed({ error: res.error, detail: res.detail, step: "accept" });
  };

  const hasName = (failed?.detail as { reason?: string } | undefined)?.reason === "has-name";
  if (failed?.error === "not-found") return <GoneScreen kind="gone" />;
  if (failed?.error === "forbidden") return <GoneScreen kind="lost-invite" eventId={eventId} />;
  if (failed && hasName) return <GoneScreen kind="has-name" eventId={eventId} />;
  if (!invite) {
    return failed ? <ErrorNotice error={failed.error} detail={failed.detail} onRetry={open} /> : <p className="text-center text-ink-soft">{copy.loading}</p>;
  }

  return (
    <section aria-labelledby="invite-heading" className="card px-4 py-5 text-center">
      <img src={bow} alt="" width={68} height={68} className="art mb-1" />
      <p className="eyebrow wrap-anywhere">{invite.eventName}</p>
      <h2 id="invite-heading" className="section-title mt-1 text-[1.6875rem] break-words">
        {copy.confirmIdentityTitle(invite.name)}
      </h2>
      <p className="mt-2 text-ink-soft">{copy.inviteBody}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-secondary" disabled={busy} onClick={toEvent}>
          {copy.notMe}
        </button>
        <button type="button" className="btn-primary" disabled={busy} onClick={accept}>
          {copy.confirmIdentityYes(invite.name)}
        </button>
      </div>
      {failed && (
        <div className="mt-3 text-left">
          <ErrorNotice error={failed.error} detail={failed.detail} onRetry={accept} />
        </div>
      )}
    </section>
  );
}
