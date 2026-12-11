import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { App } from "./App";
import { copy } from "./copy";
import { parseRoute } from "./share/links";
import { IntroScreen } from "./ui/IntroScreen";

/** Hash routing on load and on every hashchange (contracts/links.md), with the intro over every page. */
function Root() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  // Intro (feature 002): open on every page load, and on "Watch the intro again". Nothing is stored.
  const [intro, setIntro] = useState({ open: true, replay: false });
  const replayRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!intro.open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [intro.open]);

  useEffect(() => {
    if (!intro.open && intro.replay) replayRef.current?.focus();
  }, [intro]);

  const page = <App route={parseRoute(hash)} />;

  return (
    <>
      {/* The page stays mounted under the intro, so a replay loses nothing (research R5). */}
      <div inert={intro.open}>
        {page}
        <footer className="-mt-8 px-4 pb-10 text-center">
          <button
            ref={replayRef}
            type="button"
            className="text-sm text-cream/70 underline underline-offset-4 hover:text-cream"
            onClick={() => setIntro({ open: true, replay: true })}
          >
            {copy.introReplay}
          </button>
        </footer>
      </div>
      {intro.open && (
        <IntroScreen
          onStart={() => setIntro((i) => ({ open: false, replay: i.replay }))}
        />
      )}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
