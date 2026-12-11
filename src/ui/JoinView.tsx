import { useEffect, useRef, useState } from "react";
import { copy } from "../copy";
import type { ClientErrorCode, EventDetailsDto, PublicView } from "../domain/api";
import { formatDate } from "../domain/validation";
import { api } from "../net/api";
import { newSecret } from "../share/links";
import { useDevice } from "../state/device";
import { nowIso } from "../state/navigate";
import { usePolling } from "../state/usePolling";
import { rememberClaim } from "../storage/deviceEvents";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ErrorNotice } from "./components/Feedback";

interface Props {
  eventId: string;
  notice?: string | null;
  onDetails: (d: EventDetailsDto) => void;
  onGone: () => void;
}

/** Pick your own name from the group link (US2, FR-011–FR-013). */
export function JoinView({ eventId, notice, onDetails, onGone }: Props) {
  const { update } = useDevice();
  const poll = usePolling<PublicView>(() => api.call("getEvent", { eventId }), eventId);
  const [picking, setPicking] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<{ code?: ClientErrorCode; message?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // One token per name, kept across Retry so a claim that reached the server succeeds again (FR-070).
  const tokens = useRef(new Map<string, string>());
  const view = poll.data;

  useEffect(() => {
    if (poll.error === "not-found") onGone();
  }, [poll.error, onGone]);
  useEffect(() => {
    if (view) onDetails(view.details);
  }, [view, onDetails]);

  const claim = async (p: { id: string; name: string }) => {
    const token = tokens.current.get(p.id) ?? newSecret();
    tokens.current.set(p.id, token);
    setBusy(true);
    const res = await api.call("claim", { eventId, participantId: p.id, token });
    setBusy(false);
    if (res.ok) {
      const d = view!.details;
      update((s) => rememberClaim(s, eventId, p.id, token, { name: d.name, exchangeDate: d.exchangeDate }, nowIso()));
      return;
    }
    if (res.error === "taken") {
      tokens.current.delete(p.id);
      setError({ message: copy.joinTaken });
      void poll.refresh();
    } else setError({ code: res.error });
  };

  if (!view) {
    return poll.error ? <ErrorNotice error={poll.error} onRetry={poll.refresh} /> : <p className="text-center text-ink-soft">{copy.loading}</p>;
  }

  const { details } = view;
  return (
    <div className="grid gap-3">
      {notice && <ErrorNotice message={notice} />}
      <section className="card p-[15px] text-center">
        <p className="overline">{[formatDate(details.exchangeDate), details.budget].filter(Boolean).join(" · ")}</p>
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
            <ErrorNotice error={error?.code} message={error?.message} onRetry={error?.code && picking ? () => claim(picking) : undefined} />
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
