import fox from "../assets/storybook/scene-fox-envelope.png";
import { copy } from "../copy";
import { navigate } from "../state/navigate";

export type GoneKind = "gone" | "broken" | "old" | "lost-personal" | "lost-organizer";

const TEXT: Record<GoneKind, [string, string]> = {
  gone: [copy.goneTitle, copy.goneBody],
  broken: [copy.brokenTitle, copy.brokenBody],
  old: [copy.oldTitle, copy.oldBody],
  "lost-personal": [copy.lostPersonalTitle, copy.lostPersonalBody],
  "lost-organizer": [copy.lostOrganizerTitle, copy.lostOrganizerBody],
};

/** A link that leads nowhere: deleted or expired event, broken or old link, or a reset claim. */
export function GoneScreen({ kind, onForget }: { kind: GoneKind; onForget?: () => void }) {
  const [title, body] = TEXT[kind];
  return (
    <div className="card px-4 py-5 text-center">
      <img src={fox} alt="" width={150} height={150} className="art mb-2" />
      <h2 className="section-title text-[1.6875rem]">{title}</h2>
      <p className="mt-2 text-ink-soft">{body}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {onForget && (
          <button type="button" className="btn-secondary" onClick={onForget}>
            {copy.forget}
          </button>
        )}
        <button type="button" className="btn-secondary" onClick={() => navigate("#/")}>
          {copy.goHome}
        </button>
        <button type="button" className="btn-primary" onClick={() => navigate("#/new")}>
          {copy.startNewEvent}
        </button>
      </div>
    </div>
  );
}
