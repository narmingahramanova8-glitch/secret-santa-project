import { useEffect, useState } from "react";
import { copy } from "../copy";
import type { ClientErrorCode } from "../domain/api";
import { api } from "../net/api";
import { navigate } from "../state/navigate";
import { ErrorNotice } from "./components/Feedback";
import { GoneScreen } from "./GoneScreen";

/**
 * A personal or organizer link from before accounts: its role moves to the signed-in account, then the
 * plain group address replaces it, so the secret leaves the address bar and history (US6, FR-051).
 */
export function OldLinkScreen({ kind, eventId, token }: { kind: "personal" | "organizer"; eventId: string; token: string }) {
  const [failed, setFailed] = useState<{ error: ClientErrorCode; detail?: unknown } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void (async () => {
      const res = await api.call("adopt", kind === "organizer" ? { eventId, organizerToken: token } : { eventId, token });
      if (!live) return;
      if (res.ok) navigate(`#/e/${eventId}`, { replace: true });
      else setFailed(res);
    })();
    return () => {
      live = false;
    };
  }, [kind, eventId, token, attempt]);

  if (!failed) return <p className="text-center text-ink-soft">{copy.loading}</p>;
  if (failed.error === "not-found") return <GoneScreen kind="gone" />;
  if (failed.error === "forbidden") return <GoneScreen kind={kind === "personal" ? "lost-personal" : "lost-organizer"} eventId={eventId} />;
  if ((failed.detail as { reason?: string } | undefined)?.reason === "has-name") return <GoneScreen kind="has-name" eventId={eventId} />;
  return <ErrorNotice error={failed.error} detail={failed.detail} onRetry={() => (setFailed(null), setAttempt((n) => n + 1))} />;
}
