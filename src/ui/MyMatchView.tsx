import { useEffect, useRef, useState } from "react";
import bow from "../assets/storybook/bow-red.png";
import { copy } from "../copy";
import type { ClientErrorCode, EventDetailsDto, MatchView, MeView } from "../domain/api";
import { api } from "../net/api";
import { appBase, personalLink } from "../share/links";
import { usePolling } from "../state/usePolling";
import { ErrorNotice, useCopy } from "./components/Feedback";
import { LinkRow } from "./components/LinkRow";
import { RevealCard } from "./components/RevealCard";
import { WishlistEditor } from "./components/WishlistEditor";

interface Props {
  eventId: string;
  token: string;
  onDetails: (d: EventDetailsDto) => void;
  /** The token was refused: the organizer reset this name. */
  onLost: () => void;
  onGone: () => void;
}

/** A participant's own page: wait, reveal their match, keep their wishlist (US2–US4). */
export function MyMatchView({ eventId, token, onDetails, onLost, onGone }: Props) {
  const poll = usePolling<MeView>(() => api.call("getMe", { eventId, token }), `${eventId}/${token}`);
  const [match, setMatch] = useState<MatchView | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState<ClientErrorCode | null>(null);
  const [changed, setChanged] = useState(false);
  const [announce, setAnnounce] = useState("");
  const lastRound = useRef<number | null | undefined>(undefined);
  const { copy: copyText, ui } = useCopy();
  const me = poll.data;

  useEffect(() => {
    if (poll.error === "forbidden") onLost();
    else if (poll.error === "not-found") onGone();
  }, [poll.error, onLost, onGone]);

  useEffect(() => {
    if (me) onDetails(me.details);
  }, [me, onDetails]);

  // A new draw closes an open reveal (FR-041); a first draw is announced politely.
  useEffect(() => {
    if (!me) return;
    const prev = lastRound.current;
    lastRound.current = me.round;
    if (prev === undefined) return;
    if (prev === null && me.round !== null) setAnnounce(copy.drawnAnnouncement);
    if (match && me.round !== match.round) {
      setMatch(null);
      setChanged(true);
    }
    if (prev !== null && me.round !== prev && me.round !== null) setChanged(true);
  }, [me, match]);

  const reveal = async () => {
    setRevealing(true);
    const res = await api.call("revealMatch", { eventId, token });
    setRevealing(false);
    if (res.ok) {
      setMatch(res.value);
      setChanged(false);
      setRevealError(null);
    } else if (res.error === "forbidden") onLost();
    else setRevealError(res.error);
  };

  if (!me) {
    return poll.error ? <ErrorNotice error={poll.error} onRetry={poll.refresh} /> : <p className="text-center text-ink-soft">{copy.loading}</p>;
  }

  const link = personalLink(appBase(window.location), eventId, token);

  return (
    <div className="grid gap-3">
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
      <h2 className="text-center font-display text-[1.6875rem] font-semibold text-evergreen">{copy.hello(me.me.name)}</h2>

      {match ? (
        <RevealCard
          giver={me.me.name}
          recipient={match.recipient.name}
          budget={me.details.budget}
          exchangeDate={me.details.exchangeDate}
          wishlist={match.recipient.wishlist}
          hideLabel={copy.hide}
          onHide={() => setMatch(null)}
        />
      ) : me.status === "drawn" ? (
        <section className="card flex flex-col items-center gap-2 p-[15px] text-center">
          <img src={bow} alt="" width={68} height={68} className="art" />
          <p className="font-display text-lg text-evergreen italic">{changed ? copy.drawChanged : copy.revealReady}</p>
          <button type="button" className="btn-primary min-h-[49px] min-w-[170px] text-base" disabled={revealing} onClick={reveal}>
            {me.me.seen && !changed ? copy.revealAgain : copy.revealMatch}
          </button>
          <ErrorNotice error={revealError} onRetry={reveal} />
        </section>
      ) : (
        <section className="card p-[15px] text-center">
          <h3 className="section-title">{copy.waitingHeading}</h3>
          <p className="mt-1 text-[0.8125rem] text-ink-soft">{copy.waitingBody}</p>
        </section>
      )}

      <WishlistEditor
        items={me.me.wishlist}
        onSave={async (items) => {
          const res = await api.call("saveWishlist", { eventId, token, items });
          if (res.ok) {
            await poll.refresh();
            return null;
          }
          return res.error;
        }}
      />

      <section className="card p-[15px]">
        <LinkRow label={copy.personalLinkHeading} link={link} note={copy.personalLinkNote} onCopy={copyText} />
      </section>
      {poll.error && <ErrorNotice error={poll.error} onRetry={poll.refresh} />}
      {ui}
    </div>
  );
}
