import { useId, useState, type FormEvent } from "react";
import { copy } from "../../copy";
import type { ClientErrorCode, WishItem, WishItemInput } from "../../domain/api";
import { LIMITS } from "../../domain/types";
import { cleanWishItem, validateWishItem, type WishItemErrors } from "../../domain/validation";
import { ErrorNotice } from "./Feedback";

interface Props {
  items: WishItem[];
  /** Saves the whole list; resolves with an error code or null. */
  onSave: (items: WishItemInput[]) => Promise<ClientErrorCode | null>;
}

/** The participant's own wishlist (US4, FR-020): add, edit and remove ideas, then save. */
export function WishlistEditor({ items, onSave }: Props) {
  const [draft, setDraft] = useState<WishItemInput[] | null>(null);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [errors, setErrors] = useState<WishItemErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [saved, setSaved] = useState(false);
  const id = useId();
  const list = draft ?? items;
  const dirty = draft !== null;

  const add = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateWishItem({ title, url });
    if (!errs.title && !errs.url && list.length >= LIMITS.wishItems) errs.title = copy.errWishTooMany;
    setErrors(errs);
    if (errs.title || errs.url) return;
    setDraft([...list, cleanWishItem({ title, url })]);
    setTitle("");
    setUrl("");
    setSaved(false);
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    const err = await onSave(draft);
    setBusy(false);
    setError(err);
    if (!err) {
      setDraft(null);
      setSaved(true);
    }
  };

  return (
    <section aria-labelledby={`${id}-heading`} className="card p-[15px]">
      <h2 id={`${id}-heading`} className="section-title">
        {copy.myWishlist}
      </h2>
      <p className="mt-1 text-[0.8125rem] text-ink-soft">{copy.myWishlistNote}</p>

      {list.length === 0 ? (
        <p className="mt-3 text-ink-soft italic">{copy.wishlistEmpty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-edge border-y border-edge">
          {list.map((w, i) => (
            <li key={w.id ?? `new-${i}`} className="flex items-center gap-2 py-1.5">
              <span className="min-w-0 flex-1 break-words">
                <span className="font-semibold">{w.title}</span>
                {w.url && <span className="block truncate text-xs text-ink-soft">{w.url}</span>}
              </span>
              <button
                type="button"
                className="btn-stitched shrink-0 text-berry"
                aria-label={`${copy.remove} ${w.title}`}
                onClick={() => {
                  setDraft(list.filter((_, j) => j !== i));
                  setSaved(false);
                }}
              >
                {copy.remove}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} noValidate className="mt-3 grid gap-2">
        <div>
          <label htmlFor={`${id}-title`} className="field-label">
            {copy.wishTitle}
          </label>
          <input
            id={`${id}-title`}
            className="field"
            value={title}
            maxLength={LIMITS.wishTitle * 2}
            placeholder={copy.wishTitlePlaceholder}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? `${id}-title-err` : undefined}
            onChange={(e) => (setTitle(e.target.value), setErrors((x) => ({ ...x, title: undefined })))}
          />
          {errors.title && (
            <p id={`${id}-title-err`} className="error-text mt-1">
              {errors.title}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={`${id}-url`} className="field-label">
            {copy.wishUrl}
          </label>
          <input
            id={`${id}-url`}
            type="url"
            inputMode="url"
            className="field"
            value={url}
            maxLength={LIMITS.wishUrl}
            placeholder="https://"
            aria-invalid={errors.url ? true : undefined}
            aria-describedby={errors.url ? `${id}-url-err` : undefined}
            onChange={(e) => (setUrl(e.target.value), setErrors((x) => ({ ...x, url: undefined })))}
          />
          {errors.url && (
            <p id={`${id}-url-err`} className="error-text mt-1">
              {errors.url}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn-secondary">
            {copy.addWish}
          </button>
          <button type="button" className="btn-primary" disabled={!dirty || busy} onClick={save}>
            {copy.saveWishlist}
          </button>
        </div>
      </form>
      <p aria-live="polite" className="mt-2 text-[0.8125rem] font-semibold text-evergreen">
        {saved ? copy.saved : ""}
      </p>
      <ErrorNotice error={error} onRetry={save} />
    </section>
  );
}
