import { useEffect, useState, type ReactNode } from "react";
import bells from "../assets/storybook/divider-bells.png";
import { copy } from "../copy";
import type { ClientErrorCode, EventDetailsDto, OrganizerView } from "../domain/api";
import { LIMITS } from "../domain/types";
import { validateBudget, validateEventName, validateParticipantName } from "../domain/validation";
import { api } from "../net/api";
import { announceMessage } from "../share/announce";
import { appBase, groupLink, inviteLink, newSecret } from "../share/links";
import { isLocalOnly } from "../share/locality";
import { navigate } from "../state/navigate";
import { usePolling } from "../state/usePolling";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ErrorNotice, useCopy } from "./components/Feedback";
import { ExclusionsEditor } from "./components/ExclusionsEditor";
import { LinkRow } from "./components/LinkRow";
import { NameEditor } from "./components/NameEditor";
import { EventDetailsForm } from "./EventDetailsForm";

interface Props {
  eventId: string;
  onDetails: (d: EventDetailsDto) => void;
  onLost: () => void;
  onGone: () => void;
}

interface Pending {
  title: string;
  body: ReactNode;
  yes: string;
  tone?: "default" | "danger";
  run: () => Promise<void>;
}

const listNames = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** The organizer's page: invite, follow who joined, draw, and manage (US1, US3, US5). */
export function OrganizeView({ eventId, onDetails, onLost, onGone }: Props) {
  const poll = usePolling<OrganizerView>(() => api.call("getOrganizer", { eventId }), eventId);
  const { copy: copyText, ui } = useCopy();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [blocked, setBlocked] = useState<string[] | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [newLink, setNewLink] = useState<{ name: string; link: string } | null>(null);
  const [details, setDetails] = useState<Pick<EventDetailsDto, "name" | "exchangeDate" | "budget"> | null>(null);
  const view = poll.data;

  useEffect(() => {
    if (poll.error === "forbidden") onLost();
    else if (poll.error === "not-found") onGone();
  }, [poll.error, onLost, onGone]);
  useEffect(() => {
    if (view) onDetails(view.details);
  }, [view, onDetails]);

  if (!view) {
    return poll.error ? <ErrorNotice error={poll.error} onRetry={poll.refresh} /> : <p className="text-center text-ink-soft">{copy.loading}</p>;
  }

  const base = appBase(window.location);
  const group = groupLink(base, eventId);
  const nameOf = (id: string) => view.participants.find((p) => p.id === id)?.name ?? "?";
  const drawn = view.status === "drawn";

  /**
   * Send a change. A change that alters the draw comes back `confirm-required`: ask, then resend with
   * `confirm: true` (FR-040). `impossible` names the people who block the draw and applies nothing.
   */
  async function send<R>(
    call: (confirm: boolean) => Promise<{ ok: true; value: R } | { ok: false; error: ClientErrorCode; detail?: unknown }>,
    ask?: Omit<Pending, "run">,
    confirm = false,
  ): Promise<R | null> {
    setBusy(true);
    setError(null);
    setBlocked(null);
    const res = await call(confirm);
    setBusy(false);
    if (res.ok) {
      void poll.refresh();
      return res.value;
    }
    if (res.error === "confirm-required" && ask) {
      setPending({ ...ask, run: async () => void (await send(call, undefined, true)) });
      return null;
    }
    if (res.error === "impossible") {
      const ids = (res.detail as { blocked?: string[] } | undefined)?.blocked ?? [];
      setBlocked(ids.map(nameOf));
    } else if (res.error === "forbidden") onLost();
    else if (res.error === "not-found") onGone();
    else setError(res.error);
    return null;
  }

  const redrawAsk = { title: copy.changeAfterDrawTitle, body: copy.changeAfterDrawBody, yes: copy.changeAfterDrawYes, tone: "danger" as const };
  const auth = { eventId };
  const someoneWaits = view.participants.some((p) => p.waiting);

  const draw = () => send(() => api.call("draw", auth));

  const detailsValue = details ?? view.details;
  const detailsDirty =
    details !== null && (details.name !== view.details.name || details.exchangeDate !== view.details.exchangeDate || details.budget !== view.details.budget);
  const detailsError = details ? (validateEventName(details.name) ?? validateBudget(details.budget)) : undefined;

  const seenCount = view.participants.filter((p) => p.seen).length;
  const drawHint =
    view.participants.length < LIMITS.participantsMin
      ? copy.drawNeedMore(view.participants.length)
      : view.freeCount > 0
        ? copy.drawNamesFree(view.freeCount)
        : "";

  return (
    <div className="grid gap-3">
      <section aria-labelledby="share-heading" className="card grid gap-3 p-[15px]">
        <div>
          <h2 id="share-heading" className="section-title">
            {copy.shareHeading}
          </h2>
          <p className="mt-1 text-[0.8125rem] text-ink-soft">{copy.shareIntro}</p>
        </div>
        {isLocalOnly(window.location) && <p className="notice">{copy.localOnly}</p>}
        <LinkRow label={copy.groupLink} link={group} onCopy={copyText} />
      </section>

      <section aria-label={drawn ? copy.drawnHeading : copy.draw} className="flex flex-col items-center gap-1.5 pt-1 text-center">
        <img src={bells} alt="" width={135} height={27} className="art" />
        {drawn ? (
          <div className="card w-full p-[15px]">
            <h2 className="section-title">{copy.drawnHeading}</h2>
            <p className="mt-1 text-[0.8125rem] text-ink-soft">{copy.drawnBody}</p>
            <p className="mt-2 font-semibold text-evergreen">{copy.seenCount(seenCount, view.participants.length)}</p>
            <div className="mt-3 border-t border-dashed border-edge pt-3 text-left">
              <LinkRow label={copy.announceHeading} link={group} shareText={announceMessage(view.details.name, group)} onCopy={copyText} />
            </div>
          </div>
        ) : (
          <>
            <button type="button" className="btn-primary min-h-[49px] min-w-[170px] text-base" disabled={!view.canDraw || busy} aria-describedby="draw-hint" onClick={draw}>
              {copy.draw}
            </button>
            <p id="draw-hint" className="text-[0.8125rem] text-ink-soft">
              {drawHint}
            </p>
          </>
        )}
        {blocked && (
          <div role="alert" className="card card-alert w-full p-4 text-left">
            <p className="font-semibold text-berry">{copy.drawImpossible}</p>
            <p className="mt-1">{blocked.length === 1 ? copy.drawImpossibleOne(blocked[0]!) : copy.drawImpossibleWho(listNames(blocked))}</p>
            <p className="mt-1 text-ink-soft">{copy.drawImpossibleHint}</p>
          </div>
        )}
        <ErrorNotice error={error} />
      </section>

      <section aria-labelledby="people-heading" className="card p-[15px]">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 id="people-heading" className="section-title">
            {copy.participantsHeading}
          </h2>
          <span className="shrink-0 text-[0.8125rem] font-semibold text-ink-soft">{copy.participantCount(view.participants.length)}</span>
        </div>
        <ul className="divide-y divide-edge border-y border-edge">
          {view.participants.map((p) => (
            <li key={p.id} className="py-1.5">
              {renaming === p.id ? (
                <NameEditor
                  initial={p.name}
                  submitLabel={copy.save}
                  onCancel={() => setRenaming(null)}
                  onSubmit={async (name) => {
                    const problem = validateParticipantName(name, view.participants, p.id);
                    if (problem) return problem;
                    const ok = await send(() => api.call("renameParticipant", { ...auth, participantId: p.id, name }));
                    if (ok) setRenaming(null);
                    return null;
                  }}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="min-w-0 flex-1 basis-32">
                    <p className="font-semibold break-words">{p.name}</p>
                    <p className="text-xs text-ink-soft">
                      {[
                        p.joined ? `✓ ${copy.joined}` : p.waiting ? `✉️ ${copy.waitingForInvite}` : copy.free,
                        p.hasWishlist ? `🎁 ${copy.hasWishlist}` : "",
                        drawn && !p.waiting ? (p.seen ? `👀 ${copy.seen}` : copy.notSeen) : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <button type="button" className="btn-stitched shrink-0" disabled={busy} aria-label={`${copy.rename} ${p.name}`} onClick={() => setRenaming(p.id)}>
                    {copy.rename}
                  </button>
                  {(p.joined || p.waiting) && (
                    <button
                      type="button"
                      className="btn-stitched shrink-0"
                      disabled={busy}
                      aria-label={`${p.waiting ? copy.newInvite : copy.resetClaim} ${p.name}`}
                      onClick={() =>
                        setPending({
                          title: p.waiting ? copy.newInviteTitle(p.name) : copy.resetClaimTitle(p.name),
                          body: p.waiting ? copy.newInviteBody : drawn ? copy.resetClaimBodyAfter : copy.resetClaimBodyBefore,
                          yes: p.waiting ? copy.newInvite : copy.resetClaimYes,
                          tone: p.waiting ? "default" : "danger",
                          run: async () => {
                            // After the draw the name waits for this invite and is never free (FR-032).
                            const inviteToken = drawn ? newSecret() : undefined;
                            const ok = await send(() => api.call("resetClaim", { ...auth, participantId: p.id, inviteToken }));
                            if (ok && inviteToken) setNewLink({ name: p.name, link: inviteLink(base, eventId, inviteToken) });
                          },
                        })
                      }
                    >
                      {p.waiting ? copy.newInvite : copy.resetClaim}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-stitched shrink-0 text-berry"
                    disabled={busy}
                    aria-label={`${copy.remove} ${p.name}`}
                    onClick={() =>
                      setPending({
                        title: copy.removeTitle(p.name),
                        body: drawn ? `${copy.removeBody} ${copy.changeAfterDrawBody}` : copy.removeBody,
                        yes: copy.removeYes,
                        tone: "danger",
                        run: async () => void (await send(() => api.call("removeParticipant", { ...auth, participantId: p.id, confirm: true }))),
                      })
                    }
                  >
                    {copy.remove}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-3">
          <NameEditor
            submitLabel={copy.addParticipant}
            disabled={busy}
            onSubmit={async (name) => {
              const problem = validateParticipantName(name, view.participants);
              if (problem) return problem;
              await send((confirm) => api.call("addParticipant", { ...auth, name, confirm }), {
                title: copy.addAfterDrawTitle,
                body: someoneWaits ? `${copy.addAfterDrawBody} ${copy.addAfterDrawWaiting}` : copy.addAfterDrawBody,
                yes: copy.addParticipant,
                tone: "danger",
              });
              return null;
            }}
          />
        </div>
      </section>

      <ExclusionsEditor
        participants={view.participants}
        rules={view.exclusions}
        enabled={view.details.exclusionsEnabled}
        disabled={busy}
        onChange={({ enabled, rules }) =>
          void send(
            (confirm) => api.call("setExclusions", { ...auth, exclusionsEnabled: enabled, exclusions: rules.map(({ a, b }) => ({ a, b })), confirm }),
            redrawAsk,
          )
        }
      />

      <section aria-labelledby="details-heading" className="card p-[15px]">
        <h2 id="details-heading" className="section-title mb-3">
          {copy.detailsHeading}
        </h2>
        <EventDetailsForm value={detailsValue} onChange={(patch) => setDetails({ ...detailsValue, ...patch })} />
        <button
          type="button"
          className="btn-secondary mt-3"
          disabled={!detailsDirty || !!detailsError || busy}
          onClick={async () => {
            const ok = await send(() =>
              api.call("updateDetails", {
                ...auth,
                details: { ...view.details, name: detailsValue.name.trim(), exchangeDate: detailsValue.exchangeDate, budget: detailsValue.budget.trim() },
              }),
            );
            if (ok) setDetails(null);
          }}
        >
          {copy.saveDetails}
        </button>
      </section>

      <div className="flex justify-center">
        <button
          type="button"
          className="btn-link text-berry"
          onClick={() =>
            setPending({
              title: copy.deleteTitle,
              body: copy.deleteBody,
              yes: copy.deleteYes,
              tone: "danger",
              run: async () => {
                const ok = await send(() => api.call("deleteEvent", { ...auth, confirm: true }));
                if (ok) navigate("#/");
              },
            })
          }
        >
          {copy.deleteEvent}
        </button>
      </div>

      <ConfirmDialog
        open={pending !== null}
        title={pending?.title ?? ""}
        body={pending?.body}
        confirmLabel={pending?.yes ?? ""}
        tone={pending?.tone}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const p = pending;
          setPending(null);
          void p?.run();
        }}
      />
      <ConfirmDialog
        open={newLink !== null}
        title={copy.inviteLinkTitle(newLink?.name ?? "")}
        body={newLink && <LinkRow label={copy.inviteLinkBody} link={newLink.link} onCopy={copyText} />}
        confirmLabel={copy.close}
        single
        onCancel={() => setNewLink(null)}
        onConfirm={() => setNewLink(null)}
      />
      {poll.error && <ErrorNotice error={poll.error} onRetry={poll.refresh} />}
      {ui}
    </div>
  );
}
