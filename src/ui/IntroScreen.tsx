import { useEffect, useId, useRef, useState } from "react";
import poster from "../assets/intro-poster.jpg";
import { copy } from "../copy";
import { hotspotStyle, INTRO_FRAME } from "./introGeometry";
import { Snowfall } from "./Snowfall";

const sparkles = [
  { left: 84.1, top: 38.4, size: 8 }, // Treetop star
  { left: 49.6, top: 6.7, size: 5 }, // Star under the top bow
  { left: 35.5, top: 7.4, size: 3 },
  { left: 66.5, top: 7.9, size: 3 },
  { left: 22.8, top: 10.7, size: 3.5 },
  { left: 76.3, top: 14, size: 3.5 },
  { left: 6.3, top: 24.7, size: 4 },
  { left: 93.7, top: 25, size: 3.5 },
  { left: 90, top: 28.4, size: 3.5 },
  { left: 12.8, top: 29.8, size: 3 },
  { left: 66.3, top: 55.4, size: 2.5 }, // Tree lights
  { left: 74, top: 57, size: 2.5 },
  { left: 81.5, top: 57.8, size: 2.5 },
  { left: 69.4, top: 65.2, size: 3 },
];

export function IntroScreen({ onStart }: { onStart: () => void }) {
  const headingId = useId();
  const startRef = useRef<HTMLButtonElement>(null);
  const [keyboard, setKeyboard] = useState(false);

  useEffect(() => {
    startRef.current?.focus();
    const onKey = () => setKeyboard(true);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-intro-paper"
    >
      <h1 id={headingId} className="sr-only">{copy.appName}</h1>
      <p className="sr-only">{copy.introTitle} {copy.introTagline}</p>
      <div className="intro-frame storybook">
        <div className="intro-scene">
          <img className="intro-poster" src={poster} alt="" width={INTRO_FRAME.width} height={INTRO_FRAME.height} />
        </div>
        <div className="intro-sparkles" aria-hidden="true">
          {sparkles.map(({ left, top, size }, index) => (
            <span
              key={left}
              style={{
                left: `${left}%`,
                top: `${top}%`,
                width: `${size}cqw`,
                animationDuration: `${5 + (index % 4) * 0.8}s`,
                animationDelay: `${0.6 + ((index * 7) % 13) * 0.3}s`,
              }}
            />
          ))}
        </div>
        <Snowfall className="intro-snow" />
        {/* The "Start the game" pill painted in the artwork is the button: this one sits exactly on it. */}
        <div className="intro-action" style={hotspotStyle()}>
          <button
            ref={startRef}
            type="button"
            className="intro-start"
            data-keyboard={keyboard}
            onClick={onStart}
          >
            <span className="intro-button-glow" aria-hidden="true" />
            <span className="sr-only">{copy.introStart}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
