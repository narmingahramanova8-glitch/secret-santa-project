// Writes the smoothed-corner images that Safari and Firefox use (they lack CSS corner-shape).
// Each image is a 9-slice: four Figma-smoothed corners around a 2px middle, filled with the
// surface colour and edged with an inner stroke. styles.css slices it at `footprint` px.
// Run: node scripts/squircle-corners.mjs   (after changing a colour, radius or smoothing)
import { writeFileSync, mkdirSync } from "node:fs";

// Colours must match the @theme tokens in src/styles.css.
const SURFACES = {
  card: { radius: 16, smoothing: 0.8, fill: "#fbf5e9", stroke: "#d6b993", strokeWidth: 1 },
  "card-gift": { radius: 16, smoothing: 0.8, fill: "#f8e4c9", stroke: "#d6b993", strokeWidth: 1 },
  "card-alert": { radius: 16, smoothing: 0.8, fill: "#fbf5e9", stroke: "#a32c20", strokeWidth: 2 },
  // 48px tall: the 21.6px corner fits in half the height, so the full 80% holds.
  field: { radius: 12, smoothing: 0.8, fill: "#fffaf0", stroke: "#937c67", strokeWidth: 1 },
  // About 37px tall: capped at 18px, so 80% becomes 50%.
  notice: { radius: 12, smoothing: 0.5, fill: "#f3e2bd", stroke: "#d6b993", strokeWidth: 1 },
};

const rad = (deg) => (deg * Math.PI) / 180;
const n = (v) => +v.toFixed(3);

/** Figma's corner smoothing path (same construction as the figma-squircle package). */
function squirclePath(size, radius, smoothing) {
  const p = (1 + smoothing) * radius;
  const arcMeasure = 90 * (1 - smoothing);
  const arcLen = Math.sin(rad(arcMeasure / 2)) * radius * Math.SQRT2;
  const alpha = (90 - arcMeasure) / 2;
  const p3ToP4 = radius * Math.tan(rad(alpha / 2));
  const beta = 45 * smoothing;
  const c = p3ToP4 * Math.cos(rad(beta));
  const d = c * Math.tan(rad(beta));
  const b = (p - arcLen - c - d) / 3;
  const a = 2 * b;
  const [A, B, C, D, R, L, S] = [a, b, c, d, radius, arcLen, size].map(n);
  const AB = n(a + b), BC = n(b + c), ABC = n(a + b + c), P = n(p);
  return [
    `M${n(S - P)} 0`,
    `c${A} 0 ${AB} 0 ${ABC} ${D}`, `a${R} ${R} 0 0 1 ${L} ${L}`, `c${D} ${C} ${D} ${BC} ${D} ${ABC}`,
    `L${S} ${n(S - P)}`,
    `c0 ${A} 0 ${AB} ${-D} ${ABC}`, `a${R} ${R} 0 0 1 ${-L} ${L}`, `c${-C} ${D} ${-BC} ${D} ${-ABC} ${D}`,
    `L${P} ${S}`,
    `c${-A} 0 ${-AB} 0 ${-ABC} ${-D}`, `a${R} ${R} 0 0 1 ${-L} ${-L}`, `c${-D} ${-C} ${-D} ${-BC} ${-D} ${-ABC}`,
    `L0 ${P}`,
    `c0 ${-A} 0 ${-AB} ${D} ${-ABC}`, `a${R} ${R} 0 0 1 ${L} ${-L}`, `c${C} ${-D} ${BC} ${-D} ${ABC} ${-D}`,
    "Z",
  ].join("");
}

const out = new URL("../src/assets/corners/", import.meta.url);
mkdirSync(out, { recursive: true });
for (const [name, s] of Object.entries(SURFACES)) {
  const footprint = (1 + s.smoothing) * s.radius;
  const size = n(footprint * 2 + 2);
  const d = squirclePath(size, s.radius, s.smoothing);
  // A doubled stroke clipped to the shape leaves an inner edge exactly strokeWidth wide.
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<clipPath id="c"><path d="${d}"/></clipPath>` +
    `<path d="${d}" fill="${s.fill}" stroke="${s.stroke}" stroke-width="${s.strokeWidth * 2}" clip-path="url(#c)"/>` +
    `</svg>\n`;
  writeFileSync(new URL(`${name}.svg`, out), svg);
  console.log(`${name}.svg  footprint ${n(footprint)}px`);
}
