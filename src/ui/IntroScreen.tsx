import { useEffect, useId, useRef, useState } from "react";
import posterUrl from "../assets/intro-poster.jpg";
import videoUrl from "../assets/intro.mp4";
import { copy } from "../copy";
import { hotspotStyle, INTRO_FRAME } from "./introGeometry";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Full-screen intro over the page (feature 002, contracts/intro-screen.md).
 * The "Start the game" pill drawn in the clip is the Start button: an invisible native button
 * sits exactly on it. The first frame shows at once; the clip fades in once it plays.
 */
export function IntroScreen({ onStart }: { onStart: () => void }) {
  const headingId = useId();
  const startRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [reducedMotion] = useState(prefersReducedMotion);
  const [playing, setPlaying] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  // The focus ring shows only after a key press, so touch users never see it (FR-010).
  const [keyboard, setKeyboard] = useState(false);
  // Neither the still nor the clip is on screen: show a real button instead (research R7).
  const fallback = posterFailed && !playing;

  useEffect(() => {
    startRef.current?.focus();
  }, [fallback]);

  useEffect(() => {
    const onKey = () => setKeyboard(true);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // React sets `muted` as a property only; set it before playing so mobile autoplay is allowed.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {
      // Autoplay blocked: the still stays and Start still works.
    });
  }, []);

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-intro-paper"
    >
      <h1 id={headingId} className="sr-only">
        {copy.appName}
      </h1>
      <div
        className="relative"
        style={{
          aspectRatio: `${INTRO_FRAME.width} / ${INTRO_FRAME.height}`,
          width: `min(100vw, calc(100dvh * ${INTRO_FRAME.width / INTRO_FRAME.height}))`,
        }}
      >
        {!posterFailed && (
          <img
            src={posterUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-contain"
            onError={() => setPosterFailed(true)}
          />
        )}
        {!reducedMotion && (
          <video
            ref={videoRef}
            src={videoUrl}
            muted
            playsInline
            loop
            autoPlay
            preload="auto"
            disablePictureInPicture
            aria-hidden="true"
            tabIndex={-1}
            className={`pointer-events-none absolute inset-0 h-full w-full object-contain transition-opacity duration-500 ${playing ? "opacity-100" : "opacity-0"}`}
            onPlaying={() => setPlaying(true)}
          />
        )}
        {fallback ? (
          <button
            ref={startRef}
            type="button"
            className="btn-primary absolute bottom-[8%] left-1/2 -translate-x-1/2 px-8"
            onClick={onStart}
          >
            {copy.introStart}
          </button>
        ) : (
          <button
            ref={startRef}
            type="button"
            className="intro-hotspot"
            data-keyboard={keyboard}
            style={hotspotStyle()}
            onClick={onStart}
          >
            <span className="sr-only">{copy.introStart}</span>
          </button>
        )}
      </div>
    </section>
  );
}
