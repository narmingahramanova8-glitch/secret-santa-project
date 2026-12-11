import { useEffect, useRef } from "react";
import bow from "../../assets/storybook/bow-red.png";
import bunny from "../../assets/storybook/scene-bunny-gift.png";
import { copy } from "../../copy";
import type { WishItem } from "../../domain/api";
import { formatDate } from "../../domain/validation";

interface Props {
  giver: string;
  recipient: string;
  budget: string;
  exchangeDate: string | null;
  wishlist: WishItem[];
  hideLabel: string;
  onHide: () => void;
}

/** Gift card that flips to show this device's own match (FR-033). Fades under reduced motion. */
export function RevealCard({ giver, recipient, budget, exchangeDate, wishlist, hideLabel, onHide }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <section aria-labelledby="reveal-heading" className="flip-scene w-full">
      <div className="flip-card">
        <div className="flip-face flip-front card flex flex-col items-center justify-center gap-3 bg-gift-paper text-berry" aria-hidden="true">
          <img src={bow} alt="" width={68} height={68} className="art" />
          <span className="font-display text-xl">{copy.giftWrapped}</span>
        </div>

        <div className="flip-face flip-back card overflow-hidden">
          <div className="border-b border-dashed border-gold bg-gift-paper px-3 pt-3 pb-4 text-center">
            <img src={bunny} alt="" width={140} height={140} className="art mb-0.5" />
            <p className="overline">{giver}</p>
            <p className="mt-1 font-display text-lg/[1.35] italic">{copy.youAreSantaFor}</p>
            <h2 ref={headingRef} id="reveal-heading" tabIndex={-1} className="mt-1 font-display text-[clamp(2.5rem,12vw,3.3125rem)]/none font-semibold wrap-anywhere text-berry italic">
              {recipient}
            </h2>
          </div>
          <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-3 p-[15px] wrap-anywhere">
            {budget && (
              <div>
                <dt className="text-xs font-bold text-ink-soft">{copy.budgetLabel}</dt>
                <dd className="mt-0.5">{budget}</dd>
              </div>
            )}
            {exchangeDate && (
              <div>
                <dt className="text-xs font-bold text-ink-soft">{copy.dateLabel}</dt>
                <dd className="mt-0.5">{formatDate(exchangeDate)}</dd>
              </div>
            )}
            <div className="col-span-2 border-edge pt-2.5 not-first:border-t first:pt-0">
              <dt className="text-xs font-bold text-ink-soft">{copy.wishlistLabel(recipient)}</dt>
              <dd className="mt-0.5">
                {wishlist.length === 0 ? (
                  <span className="text-ink-soft italic">{copy.noWishlist}</span>
                ) : (
                  <ul className="grid list-disc gap-1 pl-5">
                    {wishlist.map((w) => (
                      <li key={w.id}>
                        {w.url ? (
                          <a href={w.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-evergreen underline underline-offset-2 hover:text-berry">
                            {w.title}
                          </a>
                        ) : (
                          w.title
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
          </dl>
          <div className="flex flex-col items-center gap-2 border-t border-edge px-[15px] pt-2.5 pb-[15px]">
            <p className="font-display text-base text-evergreen italic">{copy.keepSecret}</p>
            <button type="button" className="btn-primary w-full" onClick={onHide}>
              {hideLabel}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
