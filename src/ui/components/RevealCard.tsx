import { useEffect, useRef } from "react";
import { copy } from "../../copy";
import { formatDate } from "../../domain/validation";

interface Props {
  giver: string;
  recipient: string;
  budget: string;
  exchangeDate: string | null;
  wishlist: string;
  hideLabel: string;
  onHide: () => void;
}

/** Gift card that flips to show one person's match (FR-020). Fades under reduced motion. */
export function RevealCard({ giver, recipient, budget, exchangeDate, wishlist, hideLabel, onHide }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <section aria-labelledby="reveal-heading" className="flip-scene mx-auto w-full max-w-md">
      <div className="flip-card">
        <div className="flip-face flip-front card flex flex-col items-center justify-center gap-3 bg-berry text-cream" aria-hidden="true">
          <span className="text-6xl">🎁</span>
          <span className="font-display text-xl">{copy.giftWrapped}</span>
        </div>

        <div className="flip-face flip-back card overflow-hidden">
          <div className="bg-evergreen px-6 pt-6 pb-8 text-center text-cream">
            <p className="text-sm tracking-wide text-gold-light uppercase">{giver}</p>
            <p className="mt-1">{copy.youAreSantaFor}</p>
            <h2 ref={headingRef} id="reveal-heading" tabIndex={-1} className="font-display mt-2 text-4xl font-semibold break-words text-gold sm:text-5xl">
              {recipient}
            </h2>
          </div>
          <dl className="grid gap-4 px-6 py-5">
            {budget && (
              <div>
                <dt className="text-xs font-semibold tracking-wide text-ink-soft uppercase">{copy.budgetLabel}</dt>
                <dd className="text-lg font-semibold">{budget}</dd>
              </div>
            )}
            {exchangeDate && (
              <div>
                <dt className="text-xs font-semibold tracking-wide text-ink-soft uppercase">{copy.dateLabel}</dt>
                <dd className="text-lg font-semibold">{formatDate(exchangeDate)}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-soft uppercase">{copy.wishlistLabel(recipient)}</dt>
              <dd className="break-words whitespace-pre-wrap">{wishlist || <span className="text-ink-soft italic">{copy.noWishlist}</span>}</dd>
            </div>
          </dl>
          <div className="flex flex-col items-center gap-2 border-t border-cream-dark px-6 py-5">
            <p className="text-sm text-ink-soft">🤫 {copy.keepSecret}</p>
            <button type="button" className="btn-primary w-full" onClick={onHide}>
              {hideLabel}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
