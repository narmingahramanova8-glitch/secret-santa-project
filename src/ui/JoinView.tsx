import { useEffect, useState } from "react";
import { copy } from "../copy";
import type { ClientErrorCode, EventDetailsDto } from "../domain/api";
import { formatDate } from "../domain/validation";
import { api } from "../net/api";
import { usePolling } from "../state/usePolling";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ErrorNotice } from "./components/Feedback";

interface Props {
  eventId: string;
  notice?: string | null;
  onDetails: (d: EventDetailsDto) => void;
  /** This account has a name here now. */
  onJoined: () => void;
  onGone: () => void;
}

/** Pick your own name from the group link (US3, FR-030). */
export function JoinView({ eventId, notice, onDetails, onJoined, onGone }: Props) {
  const poll = usePolling(() => api.call("getEvent", { eventId }), eventId);
  const [picking, setPicking] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<{ code?: ClientErrorCode; detail?: unknown; message?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const view = poll.data?.signedIn ? poll.data : null;

  useEffect(() => {
    if (poll.error === "not-found") onGone();
  }, [poll.error, onGone]);
  useEffect(() => {
    if (view) onDetails(view.details);
    if (view?.participant) onJoined(); // also when the name was picked on another device
  }, [view, onDetails, onJoined]);

  const claim = async (p: { id: string; name: string }) => {
    setBusy(true);
    const res = await api.call("claim", { eventId, participantId: p.id });
    setBusy(false);
    if (res.ok) return onJoined();
    if (res.error === "taken") {
      setError({ message: copy.joinTaken });
      void poll.refresh();
    } else setError({ code: res.error, detail: res.detail });
  };

  if (!view) {
    return poll.error ? <ErrorNotice error={poll.error} onRetry={poll.refresh} /> : <p className="text-center text-ink-soft">{copy.loading}</p>;
  }

  const { details } = view;
  return (
    <div className="grid gap-3">
      {notice && <ErrorNotice message={notice} />}
      <section className="card p-[15px] text-center">
        <p className="eyebrow">{[formatDate(details.exchangeDate), details.budget].filter(Boolean).join(" · ")}</p>
        <h2 className="mt-1 font-display text-[1.6875rem] font-semibold break-words text-evergreen">{details.name}</h2>
      </section>

      {view.status === "drawn" ? (
        <section className="card p-[15px] text-center">
          <h3 className="section-title">{copy.joinDrawnTitle}</h3>
          <p className="mt-1 text-[0.8125rem] text-ink-soft">{copy.joinDrawnBody}</p>
        </section>
      ) : (
        <section aria-labelledby="join-heading" className="card p-[15px]">
          <h3 id="join-heading" className="section-title">
            {copy.joinHeading}
          </h3>
          <p className="mt-1 text-[0.8125rem] text-ink-soft">{copy.joinIntro}</p>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {view.participants.map((p) => (
              <li key={p.id}>
                {p.joined ? (
                  <div className="flex min-h-11 items-center justify-between gap-1 rounded-full border border-dashed border-edge px-3 text-ink-soft">
                    <span className="break-words">{p.name}</span>
                    <span className="text-xs">✓ {copy.joined}</span>
                  </div>
                ) : (
                  <button type="button" className="btn-secondary w-full" disabled={busy} onClick={() => (setError(null), setPicking(p))}>
                    {p.name}
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-2">
            <ErrorNotice error={error?.code} detail={error?.detail} message={error?.message} onRetry={error?.code && picking ? () => claim(picking) : undefined} />
          </div>
        </section>
      )}

      <ConfirmDialog
        open={picking !== null && error === null && !busy}
        identity
        title={copy.confirmIdentityTitle(picking?.name ?? "")}
        body={copy.confirmIdentityBody}
        confirmLabel={copy.confirmIdentityYes(picking?.name ?? "")}
        cancelLabel={copy.notMe}
        onCancel={() => setPicking(null)}
        onConfirm={() => {
          if (picking) void claim(picking);
        }}
      />
    </div>
  );
}
