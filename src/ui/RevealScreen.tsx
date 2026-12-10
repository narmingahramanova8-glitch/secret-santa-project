import { useEffect, useRef, useState } from "react";
import { copy } from "../copy";
import type { AppState, Participant } from "../domain/types";
import { formatDate, todayLocal } from "../domain/validation";
import { isLocalOnly } from "../share/locality";
import { buildMailto, buildMessage, isLongLink } from "../share/message";
import { appBase, buildShareLink, makeSharePayload } from "../share/shareLink";
import type { Action } from "../state/reducer";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { useCopy } from "./components/Feedback";
import { RevealCard } from "./components/RevealCard";
import { ManageEventPanel } from "./ManageEventPanel";

interface Props {
  state: AppState;
  dispatch: (a: Action) => void;
  justDrew: boolean;
}

type View = { kind: "list" } | { kind: "revealed"; id: string } | { kind: "manage" };

/** Pass-and-play: names only until someone confirms who they are (FR-018 – FR-024). */
export function RevealScreen({ state, dispatch, justDrew }: Props) {
  const [view, setView] = useState<View>({ kind: "list" });
  const [confirming, setConfirming] = useState<Participant | null>(null);
  const [sharing, setSharing] = useState<Participant | null>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef(false);
  const { draw, participants, event } = state;

  useEffect(() => {
    if (view.kind === "list" && returnFocus.current) {
      returnFocus.current = false;
      listHeading.current?.focus();
    }
  }, [view]);

  if (!draw) return null;

  const backToList = () => {
    returnFocus.current = true;
    setView({ kind: "list" });
  };

  if (view.kind === "manage") {
    return <ManageEventPanel state={state} dispatch={dispatch} onDone={backToList} />;
  }

  if (view.kind === "revealed") {
    const giver = participants.find((p) => p.id === view.id);
    const recipient = participants.find((p) => p.id === draw.assignments[view.id]);
    if (!giver || !recipient) return null;
    return (
      <RevealCard
        giver={giver.name}
        recipient={recipient.name}
        budget={event.budget}
        exchangeDate={event.exchangeDate}
        wishlist={recipient.wishlist}
        hideLabel={copy.hideAndNext}
        onHide={backToList}
      />
    );
  }

  return (
    <div className="grid gap-6">
      {justDrew && (
        <p role="status" className="fade-in rounded-xl bg-gold px-4 py-3 text-center font-semibold text-pine">
          🎉 {copy.drawSuccess}
        </p>
      )}
      <section aria-labelledby="reveal-list-heading" className="card p-5 sm:p-6">
        <h2 ref={listHeading} tabIndex={-1} id="reveal-list-heading" className="font-display text-3xl font-semibold text-evergreen">
          {copy.revealHeading}
        </h2>
        <p className="mt-1 text-ink-soft">{copy.revealIntro}</p>
        {(event.budget || event.exchangeDate) && (
          <p className="mt-2 text-sm font-semibold text-ink-soft">
            {[event.budget && `${copy.budgetLabel}: ${event.budget}`, event.exchangeDate && formatDate(event.exchangeDate)].filter(Boolean).join(" · ")}
          </p>
        )}
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {participants.map((p) => {
            const seen = draw.viewed.includes(p.id);
            const sent = draw.sent.includes(p.id);
            return (
              <li key={p.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border-2 border-evergreen bg-white px-4 py-2 text-left font-semibold text-evergreen transition-colors hover:bg-evergreen hover:text-cream"
                  onClick={() => setConfirming(p)}
                >
                  <span className="min-w-0 break-words">{p.name}</span>
                  {(seen || sent) && (
                    <span className="flex shrink-0 flex-wrap justify-end gap-1">
                      {seen && (
                        <span className="rounded-full bg-cream-dark px-2 py-0.5 text-xs text-ink">✓ {copy.viewed}</span>
                      )}
                      {sent && (
                        <span className="rounded-full bg-cream-dark px-2 py-0.5 text-xs text-ink">✉ {copy.sent}</span>
                      )}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className="btn-secondary btn-small min-h-14 rounded-xl"
                  aria-label={`${copy.share} ${p.name}'s result`}
                  onClick={() => setSharing(p)}
                >
                  {copy.share}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="flex justify-center">
        <button type="button" className="btn-ghost-light" onClick={() => setView({ kind: "manage" })}>
          ⚙️ {copy.manageEvent}
        </button>
      </div>

      <ConfirmDialog
        open={confirming !== null}
        title={copy.confirmIdentityTitle(confirming?.name ?? "")}
        body={copy.confirmIdentityBody}
        confirmLabel={copy.confirmIdentityYes(confirming?.name ?? "")}
        cancelLabel={copy.notMe}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (!confirming) return;
          dispatch({ type: "markViewed", id: confirming.id });
          setView({ kind: "revealed", id: confirming.id });
          setConfirming(null);
        }}
      />
      <ShareDialog
        state={state}
        participant={sharing}
        onShared={(id) => dispatch({ type: "markSent", id })}
        onClose={() => setSharing(null)}
      />
    </div>
  );
}

/**
 * Link-first sharing (FR-026 – FR-026c). Nothing here displays the result.
 * Copy link, Email and a confirmed Copy message mark the person as sent (FR-023a).
 */
function ShareDialog({
  state,
  participant,
  onShared,
  onClose,
}: {
  state: AppState;
  participant: Participant | null;
  onShared: (id: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [confirmMessage, setConfirmMessage] = useState(false);
  const { copy: copyToClipboard, ui } = useCopy();
  const local = isLocalOnly(window.location);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (participant && !d.open) d.showModal();
    if (!participant && d.open) d.close();
  }, [participant]);

  const payload = participant ? makeSharePayload(state, participant.id, todayLocal()) : null;
  const link = payload ? buildShareLink(appBase(window.location), payload) : "";

  return (
    <>
      <dialog
        ref={ref}
        aria-labelledby="share-title"
        onCancel={(e) => {
          e.preventDefault();
          onClose();
        }}
        className="card m-auto w-[min(92vw,30rem)] p-6"
      >
        {participant && payload && (
          <>
            <h2 id="share-title" className="font-display text-2xl font-semibold text-evergreen">
              {copy.shareHeading(participant.name)}
            </h2>
            <p className="mt-1 text-ink-soft">{copy.shareIntro}</p>
            {local && (
              <p role="note" className="mt-3 rounded-lg bg-cream-dark p-3 text-sm font-medium">
                ℹ️ {copy.localOnly}
              </p>
            )}
            <div className="mt-4 grid gap-3">
              <ShareRow label={copy.copyLink} help={copy.copyLinkHelp}>
                <button
                  type="button"
                  className="btn-primary btn-small"
                  disabled={local}
                  onClick={() => {
                    // Mark before copying so the manual-copy fallback counts too.
                    onShared(participant.id);
                    void copyToClipboard(link);
                  }}
                >
                  🔗 {copy.copyLink}
                </button>
              </ShareRow>
              {participant.email && (
                <ShareRow label={copy.emailAction} help={isLongLink(link) && !local ? `${copy.emailHelp} ${copy.emailLongLink}` : copy.emailHelp}>
                  {local ? (
                    <button type="button" className="btn-primary btn-small" disabled>
                      ✉️ {copy.emailAction}
                    </button>
                  ) : (
                    <a
                      className="btn-primary btn-small"
                      href={buildMailto(participant.email, payload, link)}
                      onClick={() => onShared(participant.id)}
                    >
                      ✉️ {copy.emailAction}
                    </a>
                  )}
                </ShareRow>
              )}
              <ShareRow label={copy.copyMessage} help={copy.copyMessageHelp}>
                <button type="button" className="btn-secondary btn-small" onClick={() => setConfirmMessage(true)}>
                  📝 {copy.copyMessage}
                </button>
              </ShareRow>
            </div>
            <div className="mt-6 flex justify-end">
              <button type="button" className="btn-secondary" onClick={onClose}>
                {copy.close}
              </button>
            </div>
          </>
        )}
      </dialog>
      <ConfirmDialog
        open={confirmMessage}
        title={copy.confirmCopyMessageTitle(participant?.name ?? "")}
        body={copy.confirmCopyMessageBody}
        confirmLabel={copy.confirmCopyMessageYes}
        onCancel={() => setConfirmMessage(false)}
        onConfirm={() => {
          setConfirmMessage(false);
          if (!participant || !payload) return;
          onShared(participant.id);
          void copyToClipboard(buildMessage(payload, local ? null : link));
        }}
      />
      {ui}
    </>
  );
}

function ShareRow({ label, help, children }: { label: string; help: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-cream-dark p-3">
      <div className="min-w-0">
        <p className="font-semibold">{label}</p>
        <p className="text-sm text-ink-soft">{help}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
