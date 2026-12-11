import { useEffect, useState } from "react";
import { copy } from "../copy";
import type { ClientErrorCode } from "../domain/api";
import { api } from "../net/api";
import { useDevice } from "../state/device";
import { navigate, nowIso } from "../state/navigate";
import { rememberClaim, rememberOrganizer } from "../storage/deviceEvents";
import { ErrorNotice } from "./components/Feedback";
import { GoneScreen } from "./GoneScreen";

/**
 * A personal or organizer link: check the token, remember it on this device, then move to the
 * plain group address so the secret leaves the address bar and history (contracts/links.md).
 */
export function TokenIntake({ kind, eventId, token }: { kind: "personal" | "organizer"; eventId: string; token: string }) {
  const { update } = useDevice();
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      const done = () => navigate(`#/e/${eventId}`, { replace: true });
      if (kind === "personal") {
        const res = await api.call("getMe", { eventId, token });
        if (!live) return;
        if (!res.ok) return setError(res.error);
        const { me, details } = res.value;
        update((s) => rememberClaim(s, eventId, me.id, token, { name: details.name, exchangeDate: details.exchangeDate }, nowIso()));
        done();
      } else {
        const res = await api.call("getOrganizer", { eventId, organizerToken: token });
        if (!live) return;
        if (!res.ok) return setError(res.error);
        const { details } = res.value;
        update((s) => rememberOrganizer(s, eventId, token, { name: details.name, exchangeDate: details.exchangeDate }, nowIso()));
        done();
      }
    })();
    return () => {
      live = false;
    };
  }, [kind, eventId, token, update, attempt]);

  if (error === "not-found") return <GoneScreen kind="gone" />;
  if (error === "forbidden") return <GoneScreen kind={kind === "personal" ? "lost-personal" : "lost-organizer"} />;
  if (error) return <ErrorNotice error={error} onRetry={() => (setError(null), setAttempt((n) => n + 1))} />;
  return <p className="text-center text-ink-soft">{copy.loading}</p>;
}
