import { useEffect, useRef } from "react";

/**
 * Dense falling snow on a canvas, modelled on the owner's reference clip: hundreds of small flakes in
 * three depths. Far flakes are tiny, faint and slow; near ones are larger, faster and drawn as short
 * streaks, as a camera would blur them. Flakes are white with a faint cool edge so they read on the
 * light paper as well as on the painting. It draws nothing under reduced motion and stops while the
 * tab is hidden.
 */

interface Layer {
  /** Flakes per 100 000 css px² of canvas, so a phone and a tablet look equally dense. */
  density: number;
  radius: [number, number];
  /** Fall speed in canvas heights per second. */
  speed: [number, number];
  alpha: [number, number];
  /** How much the flake stretches along its path (0 = round). */
  streak: number;
}

const LAYERS: Layer[] = [
  { density: 110, radius: [0.6, 0.9], speed: [0.05, 0.08], alpha: [0.45, 0.65], streak: 0 },
  { density: 60, radius: [0.8, 1.15], speed: [0.1, 0.15], alpha: [0.65, 0.85], streak: 0.6 },
  { density: 18, radius: [1.1, 1.6], speed: [0.18, 0.26], alpha: [0.8, 1], streak: 1.3 },
];

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  alpha: number;
  streak: number;
  sway: number;
  phase: number;
}

/**
 * One soft flake drawn once and stamped for every flake: a white core with a faint cool halo, so it
 * shows on the light paper. Stamping an image is far cheaper per frame than a canvas shadow.
 */
function makeSprite(): HTMLCanvasElement {
  const size = 32;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const g = sprite.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.42, "rgba(255, 255, 255, 0.95)");
    grad.addColorStop(0.62, "rgba(96, 112, 140, 0.3)");
    grad.addColorStop(1, "rgba(96, 112, 140, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  return sprite;
}

const between = ([min, max]: [number, number]) => min + Math.random() * (max - min);

function makeFlakes(width: number, height: number): Flake[] {
  const area = (width * height) / 100_000;
  return LAYERS.flatMap((layer) =>
    Array.from({ length: Math.round(layer.density * area) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: between(layer.radius),
      vy: between(layer.speed) * height,
      alpha: between(layer.alpha),
      streak: layer.streak,
      sway: 4 + Math.random() * 10,
      phase: Math.random() * Math.PI * 2,
    })),
  );
}

export function Snowfall({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const sprite = makeSprite();
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;
    // Wind drifts slowly so the whole fall leans a little, then straightens.
    let time = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = makeFlakes(width, height);
    };

    const draw = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      time += dt;
      const wind = Math.sin(time * 0.25) * 0.06 * height;

      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.vy * dt;
        const drift = wind * (f.vy / height) * 4 + Math.sin(time * 1.3 + f.phase) * f.sway;
        if (f.y - f.r * 6 > height) {
          f.y = -f.r * 6;
          f.x = Math.random() * width;
        }
        const x = (((f.x + drift) % width) + width) % width;
        // The sprite's core is ~42% of its box, so the box is about 2.4 radii wide.
        const w = f.r * 4.8;
        const h = w * (1 + f.streak);

        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sprite, x - w / 2, f.y - h / 2, w, h);
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };

    const start = () => {
      if (frame || document.hidden) return;
      last = 0;
      frame = requestAnimationFrame(draw);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
