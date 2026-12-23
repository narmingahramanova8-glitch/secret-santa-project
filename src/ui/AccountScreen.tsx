import { useState } from "react";
import { copy } from "../copy";
import type { ClientErrorCode } from "../domain/api";
import { api } from "../net/api";
import { useAccount } from "../state/account";
import { navigate } from "../state/navigate";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ErrorNotice } from "./components/Feedback";

/** The person's own address, signing out, and deleting the account (US5). */
export function AccountScreen() {
  const { account, reload, restart } = useAccount();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<{ error: ClientErrorCode; retry: () => void } | null>(null);

  if (account.status !== "signed-in") return null;
  const mine = account.events.filter((e) => e.organizer);
  const playing = account.events.some((e) => e.participant && !e.organizer);

  const start = () => {
    setBusy(true);
    setFailed(null);
  };
  const finish = (error: ClientErrorCode | null, retry: () => void) => {
    setBusy(false);
    // `signed-out`: the session had already ended, and the account state has noticed by itself.
    if (error && error !== "signed-out") return setFailed({ error, retry });
    navigate("#/", { replace: true });
    if (!error) void restart();
  };

  const signOut = async () => {
    start();
    const res = await api.call("signOut", {});
    finish(res.ok ? null : res.error, () => void signOut());
  };

  /** The confirmation must name every event that would go, so it opens only on a fresh list. */
  const ask = async () => {
    start();
    const status = await reload();
    setBusy(false);
    if (status === "failed") setFailed({ error: "offline", retry: () => void ask() });
    else setAsking(true);
  };

  const remove = async () => {
    start();
    const res = await api.call("deleteAccount", { confirm: true, events: mine.map((e) => e.eventId) });
    // An event was added on another device since: show the new list and ask again.
    if (!res.ok && res.error === "confirm-required") return ask();
    finish(res.ok ? null : res.error, () => void remove());
  };

  return (
    <div className="grid gap-3">
      <section aria-labelledby="account-heading" className="card p-[15px]">
        <h2 id="account-heading" className="section-title">
          {copy.account}
        </h2>
        <p className="mt-2 text-[0.8125rem] text-ink-soft">{copy.signedInAs}</p>
        <p className="font-semibold wrap-anywhere">{account.email}</p>
        <p className="mt-1 text-[0.8125rem] text-ink-soft">{copy.emailPrivate}</p>
        <button type="button" className="btn-secondary mt-3" disabled={busy} onClick={() => void signOut()}>
          {copy.signOut}
        </button>
        {failed && (
          <div className="mt-3">
            <ErrorNotice error={failed.error} onRetry={failed.retry} />
          </div>
        )}
      </section>

      <div className="flex justify-center">
        <button type="button" className="btn-link text-berry" disabled={busy} onClick={() => void ask()}>
          {copy.deleteAccount}
        </button>
      </div>

      <ConfirmDialog
        open={asking}
        title={copy.deleteAccountTitle}
        body={
          <div className="grid gap-2">
            {mine.length > 0 && (
              <div>
                <p>{copy.deleteAccountEvents(mine.length)}</p>
                <ul className="mt-1 max-h-40 list-disc overflow-y-auto pl-5 font-semibold text-ink">
                  {mine.map((e) => (
                    <li key={e.eventId} className="break-words">
                      {e.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {playing && <p>{copy.deleteAccountPlaying}</p>}
            <p>{copy.deleteAccountFinal}</p>
          </div>
        }
        confirmLabel={copy.deleteAccountYes}
        tone="danger"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          void remove();
        }}
      />
    </div>
  );
}
