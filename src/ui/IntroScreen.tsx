import { useEffect, useId, useRef, useState } from "react";
import still from "../assets/intro-scene/still.webp";
import title from "../assets/intro-scene/title.webp";
import { copy } from "../copy";
import { startScene } from "./intro/scene";
import { Snowfall } from "./Snowfall";

const prefersStill = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The animated intro (features 002 and 007). The title and the button are ordinary page elements that work
 * from the first moment; the scene behind them is decoration, and a still picture of it stands in under
 * reduced motion or when it can't be drawn.
 */
export function IntroScreen({ onStart }: { onStart: () => void }) {
  const headingId = useId();
  const startRef = useRef<HTMLButtonElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [keyboard, setKeyboard] = useState(false);
  const [isStill, setIsStill] = useState(prefersStill);

  useEffect(() => {
    startRef.current?.focus();
    const onKey = () => setKeyboard(true);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (isStill || !sceneRef.current || !frameRef.current) return;
    return startScene(sceneRef.current, frameRef.current, () => setIsStill(true));
  }, [isStill]);

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      className="storybook fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-intro-paper"
    >
      <h1 id={headingId} className="sr-only">{copy.appName}</h1>
      {isStill ? <img className="intro-still" src={still} alt="" width={1440} height={1440} /> : <div ref={sceneRef} className="intro-scene" aria-hidden="true" />}
      <Snowfall className="intro-snow" />
      <div ref={frameRef} className="intro-frame">
        <img className="intro-title" src={title} alt={copy.introTitle} width={1100} height={550} />
        <p className="intro-tagline">{copy.introTagline}</p>
        <button ref={startRef} type="button" className="intro-start" data-keyboard={keyboard} onClick={onStart}>
          {copy.introStart}
          <span aria-hidden="true"> ›</span>
        </button>
      </div>
    </section>
  );
}
