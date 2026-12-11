import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { App, Shell } from "./App";
import { copy } from "./copy";
import { readShareHash } from "./share/shareLink";
import { IntroScreen } from "./ui/IntroScreen";
import { SharedRevealPage } from "./ui/SharedRevealPage";

/** Hash routing on load and on every hashchange (FR-026e), with the intro over either page. */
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

  const shared = readShareHash(hash);
  const page =
    shared !== null ? (
      <Shell>
        <SharedRevealPage encoded={shared} />
      </Shell>
    ) : (
      <App />
    );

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
