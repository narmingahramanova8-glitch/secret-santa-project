import fox from "../assets/storybook/scene-fox-envelope.png";
import { copy } from "../copy";
import { navigate } from "../state/navigate";

export type GoneKind = "gone" | "broken" | "old" | "lost-personal" | "lost-organizer" | "lost-invite" | "has-name";

const TEXT: Record<GoneKind, [string, string]> = {
  gone: [copy.goneTitle, copy.goneBody],
  broken: [copy.brokenTitle, copy.brokenBody],
  old: [copy.oldTitle, copy.oldBody],
  "lost-personal": [copy.lostPersonalTitle, copy.lostPersonalBody],
  "lost-organizer": [copy.lostOrganizerTitle, copy.lostOrganizerBody],
  "lost-invite": [copy.lostInviteTitle, copy.lostInviteBody],
  "has-name": [copy.hasNameTitle, copy.hasNameBody],
};

/** A link that leads nowhere. `eventId` is given while the event itself is still there. */
export function GoneScreen({ kind, eventId }: { kind: GoneKind; eventId?: string }) {
  const [title, body] = TEXT[kind];
  return (
    <div className="card px-4 py-5 text-center">
      <img src={fox} alt="" width={150} height={150} className="art mb-2" />
      <h2 className="section-title text-[1.6875rem]">{title}</h2>
      <p className="mt-2 text-ink-soft">{body}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-secondary" onClick={() => navigate("#/")}>
          {copy.goHome}
        </button>
        {eventId ? (
          <button type="button" className="btn-primary" onClick={() => navigate(`#/e/${eventId}`, { replace: true })}>
            {copy.openEvent}
          </button>
        ) : (
          <button type="button" className="btn-primary" onClick={() => navigate("#/new")}>
            {copy.startNewEvent}
          </button>
        )}
      </div>
    </div>
  );
}
