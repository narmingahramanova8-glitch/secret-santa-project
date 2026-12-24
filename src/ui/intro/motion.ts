/**
 * How the intro scene moves (feature 007). Pure: every movement is a function of `t`, the seconds since
 * the scene appeared. Lengths are stage units (the frame is 540 × 960); points of a picture ("pivot",
 * bones, outlines) are pixels of the owner's original drawing, whatever size the shipped file has.
 */

export type Point = readonly [number, number];
type Move = (t: number) => number;

export const STAGE = { width: 540, height: 960 } as const;
/** The line the sled and the feet stand on. */
export const GROUND = 752;

const TAU = Math.PI * 2;
const rad = (deg: number) => (deg * Math.PI) / 180;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** 0 before `a`, 1 after `b`, eased in between. */
export const smooth = (a: number, b: number, v: number) => {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const wave = (t: number, period: number, phase = 0) => Math.sin((t / period + phase) * TAU);
export const turn = (x: number, y: number, a: number): Point => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

// ── The way in ──────────────────────────────────────────────────────────────

/** They are already on their way when the scene fades in, walk at a steady pace, and slow down at the end. */
export const START_X = -250;
const PACE = 95;
const BRAKE = 50;
const CRUISE = (-START_X - BRAKE) / PACE;
const SLOW = (2 * BRAKE) / PACE;
export const ARRIVE = CRUISE + SLOW;
export const STAR_AT = ARRIVE + 0.3;

/** Where the walkers are, 0 = arrived. Feet are placed by this distance, so they never slide. */
export function dist(t: number): number {
  const u = t - CRUISE;
  if (u < 0) return START_X + PACE * t;
  return u < SLOW ? -BRAKE + PACE * u - (PACE * u * u) / (2 * SLOW) : 0;
}

/** Now and then they lean into it again, feet on the ground (0 to 1). */
const push: Move = (t) => {
  const c = (t - ARRIVE - 3) % 7;
  return t < ARRIVE + 3 ? 0 : smooth(0, 1.3, c) * (1 - smooth(2.4, 4.6, c));
};
export const sledX: Move = (t) => dist(t) + push(t) * 2.5;
/** How much they are walking: 1 at full pace, 0 when stopped. */
const stride: Move = (t) => clamp((dist(t + 0.02) - dist(t - 0.02)) / 0.04 / PACE);
const flutter: Move = (t) => 1 + 1.2 * stride(t); // scarves and tails stream more on the move
const rattle: Move = (t) => stride(t) * Math.sin((dist(t) / 31) * TAU);

const TREE = { base: [325, 850], at: [246, 703], s: 0.385, tilt: 20 } as const;
const treeTurn: Move = (t) => TREE.tilt + 0.7 * wave(t, 5.2) + 0.9 * rattle(t);

/** A point of the tree's picture on the stage, as the tree sways. */
export function treePoint(x: number, y: number, t: number): Point {
  const [dx, dy] = turn((x - TREE.base[0]) * TREE.s, (y - TREE.base[1]) * TREE.s, rad(treeTurn(t)));
  return [TREE.at[0] + dx + sledX(t), TREE.at[1] + dy + 1.2 * rattle(t)];
}
/** Something sitting on the tree at a stage point rides along with it. */
export function onTree([x, y]: Point, t: number): Point {
  const [dx, dy] = turn(x - TREE.at[0], y - TREE.at[1], rad(treeTurn(t) - TREE.tilt));
  return [TREE.at[0] + dx + sledX(t), TREE.at[1] + dy];
}

// ── Walking ─────────────────────────────────────────────────────────────────
// One cycle per leg: the foot lands on its heel, stays put while the body passes over it, rolls off the
// toe, then lifts and swings to the front. The two legs are half a cycle apart.

export interface Leg {
  /** Where in the cycle this leg is when they have stopped. */
  phase: number;
  dx: number;
  dy: number;
  /** The far leg is a little darker. */
  shade: number;
}
export interface Walker {
  s: number;
  /** Distance covered in one cycle. */
  stride: number;
  /** Ground point between the feet when they have stopped. */
  home: number;
  lift: number;
  bend: number;
  bob: number;
  hip: Point;
  foot: { img: CutName; crop: readonly [number, number, number, number]; tilt: number; joint: Point; heel: Point; ball: Point };
  fur: CutName;
  legs: readonly [Leg, Leg];
}

/** Share of the cycle a foot is on the ground. */
const DUTY = 0.6;
/** The foot's angle through the cycle, in degrees: positive = heel up. */
const ROLL: readonly Point[] = [[0, -16], [0.12, 0], [0.36, 0], [0.6, 40], [0.7, 46], [0.88, 0], [1, -16]];
function roll(f: number): number {
  let [x0, a0] = ROLL[0]!;
  for (const [x1, a1] of ROLL) {
    if (f <= x1) return x1 === x0 ? a1 : lerp(a0, a1, smooth(x0, x1, f));
    [x0, a0] = [x1, a1];
  }
  return a0;
}

/** One foot on the stage: its joint, its angle in radians, and how far the knee is bent. */
export function footAt(w: Walker, leg: Leg, t: number): { x: number; y: number; a: number; knee: number } {
  const cycle = dist(t) / w.stride + leg.phase;
  const f = cycle - Math.floor(cycle);
  const reach = DUTY * w.stride;
  const down = f < DUTY;
  const swing = clamp((f - DUTY) / (1 - DUTY));
  const up = down ? 0 : Math.sin(Math.PI * swing);
  const along = down ? reach * (0.5 - f / DUTY) : reach * (smooth(0, 1, swing) - 0.5);

  // It turns about the toe when the heel is up, and about the heel when the toe is up.
  const flat = rad(w.foot.tilt);
  const a = rad(roll(f));
  const [cx, cy] = a > 0 ? w.foot.ball : w.foot.heel;
  const vx = (cx - w.foot.joint[0]) * w.s;
  const vy = (cy - w.foot.joint[1]) * w.s;
  const now = turn(vx, vy, flat + a);
  return {
    x: w.home + leg.dx + dist(t) + along + turn(vx, vy, flat)[0] - now[0],
    y: GROUND + leg.dy - w.lift * up ** 1.2 - now[1],
    a: flat + a,
    knee: w.bend * (0.25 + up),
  };
}
/** The body dips when both feet are down and rises as one leg passes under it. */
const bob = (w: Walker): Move => (t) => stride(t) * w.bob * Math.cos((dist(t) / w.stride + w.legs[0].phase) * TAU * 2);

export const FOX: Walker = {
  s: 0.325, stride: 86, home: 80, lift: 11, bend: 7, bob: 1.9, hip: [342, 418], fur: "foxFur",
  foot: { img: "foxFoot", crop: [362, 500, 450, 572], tilt: 0, joint: [389, 513], heel: [380, 568], ball: [424, 568] },
  legs: [{ phase: 0.04, dx: 5, dy: -2, shade: 0.8 }, { phase: 0.54, dx: -1, dy: 2, shade: 1 }],
};
export const HOG: Walker = {
  s: 0.34, stride: 68, home: 466, lift: 9, bend: 3, bob: 1.5, hip: [676, 312], fur: "hogFur",
  foot: { img: "hogFoot", crop: [730, 338, 816, 394], tilt: 25, joint: [754, 356], heel: [751, 388], ball: [796, 368] },
  legs: [{ phase: 0.04, dx: 5, dy: -2, shade: 0.8 }, { phase: 0.54, dx: -2, dy: 1, shade: 1 }],
};

// ── Bending a picture ───────────────────────────────────────────────────────

/** A limb inside a picture, from its joint `p` to its end `q`, with its half-width at both. */
export interface Bone {
  p: Point;
  q: Point;
  r: Point;
  /** Turns as one piece past the joint, which is this share of its length. Without it, it bends all along. */
  hinge?: number;
  /** Degrees. */
  a: Move;
  /** Shortens it (a wing seen from the side). */
  k?: Move;
}
interface PosedBone extends Bone {
  angle: number;
  stretch: number;
}

/** The bones at one moment, worked out once per frame rather than for every point. */
export const pose = (bones: readonly Bone[], t: number): PosedBone[] =>
  bones.map((b) => ({ ...b, angle: rad(b.a(t)), stretch: b.k ? b.k(t) : 1 }));

/** Moves a point of the picture with its bones. Writes to `out`: this runs thousands of times a frame. */
export function bend(x: number, y: number, bones: readonly PosedBone[], out: [number, number]): void {
  for (const b of bones) {
    const px = b.p[0];
    const py = b.p[1];
    const ax = b.q[0] - px;
    const ay = b.q[1] - py;
    const u = ((x - px) * ax + (y - py) * ay) / (ax * ax + ay * ay);
    if (u <= 0) continue;
    const c = Math.min(u, 1);
    const away = Math.hypot(x - (px + ax * c), y - (py + ay * c));
    const r = lerp(b.r[0], b.r[1], c);
    const weight = (b.hinge ? smooth(0, b.hinge, u) : c ** 1.4) * (1 - smooth(r * 0.85, r * 1.2, away));
    if (weight <= 0) continue;
    const a = b.angle * weight;
    const k = lerp(1, b.stretch, weight);
    const dx = (x - px) * k;
    const dy = (y - py) * k;
    x = px + dx * Math.cos(a) - dy * Math.sin(a);
    y = py + dx * Math.sin(a) + dy * Math.cos(a);
  }
  out[0] = x;
  out[1] = y;
}

// ── The scene, back to front ────────────────────────────────────────────────

/** The owner's drawings, with the size of the originals that all picture points refer to. */
export const PICTURES = {
  garland: [1000, 333],
  bells: [500, 250],
  tree: [651, 900],
  star: [200, 200],
  mouse: [469, 600],
  bunny: [600, 548],
  hedgehog: [900, 408],
  sled: [900, 450],
  fox: [700, 603],
  sprig: [400, 365],
  robin: [500, 333],
  snow: [1200, 300],
} as const satisfies Record<string, Point>;
export type PictureName = keyof typeof PICTURES;
/** Cut from the fox and the hedgehog when the scene starts, so their legs can move on their own. */
export type CutName = "foxBody" | "foxFoot" | "foxFur" | "hogBody" | "hogFoot" | "hogFur";

export interface Sprite {
  kind: "sprite";
  img: PictureName | CutName;
  /** The point of the picture that sits at `at` on the stage, and that it turns about. */
  pivot: Point;
  at: Point;
  s: number;
  flip?: boolean;
  onTree?: boolean;
  walker?: Walker;
  crop?: readonly [number, number, number, number];
  dx?: Move;
  dy?: Move;
  /** Degrees. */
  rot?: Move;
  bones?: readonly Bone[];
}
export type Layer = Sprite | { kind: "ground" | "shadows" | "lights" | "star" | "sparkles" };

/** Soft shadows under the fox, the sled and the hedgehog: middle and half-width. */
export const SHADOWS: readonly Point[] = [[88, 34], [265, 122], [468, 32]];
/** Little stars around the title: x, y and size. */
export const SPARKLES: readonly (readonly [number, number, number])[] = [[190, 72, 9], [358, 76, 9], [123, 104, 11], [412, 134, 11], [34, 236, 13], [506, 240, 12], [70, 288, 9], [486, 272, 10]];
/** The lights painted on the tree, and its tip, in its picture. */
export const LIGHTS: readonly Point[] = [
  [357, 228], [402, 216], [441, 202], [301, 332], [343, 368], [374, 402], [422, 410], [472, 399], [512, 385], [197, 556], [236, 568],
  [281, 579], [340, 574], [385, 554], [430, 523], [191, 675], [222, 697], [261, 720], [306, 737], [354, 737], [408, 723], [469, 689],
];
export const TREE_TIP: Point = [418, 8];

const flying: Move = (t) => smooth(ARRIVE - 2.6, ARRIVE - 0.1, t);

export const LAYERS: readonly Layer[] = [
  { kind: "sprite", img: "garland", pivot: [500, 0], at: [270, -4], s: 0.54, bones: [
    { p: [118, 98], q: [117, 252], r: [10, 60], hinge: 0.12, a: (t) => 5 * wave(t, 3.4) },
    { p: [878, 98], q: [880, 252], r: [10, 60], hinge: 0.12, a: (t) => 5 * wave(t, 3.8, 0.3) },
    { p: [498, 84], q: [498, 160], r: [8, 42], hinge: 0.15, a: (t) => 7 * wave(t, 2.9, 0.6) },
  ] },
  { kind: "sprite", img: "bells", pivot: [250, 75], at: [270, 350], s: 0.24, bones: [
    { p: [226, 104], q: [186, 150], r: [20, 70], hinge: 0.3, a: (t) => 8 * wave(t, 2.2) },
    { p: [272, 104], q: [294, 152], r: [20, 70], hinge: 0.3, a: (t) => 8 * wave(t, 2.2, 0.12) },
  ] },
  { kind: "ground" },
  { kind: "shadows" },
  { kind: "sprite", img: "tree", pivot: TREE.base, at: TREE.at, s: TREE.s, rot: treeTurn, dx: sledX, dy: (t) => 1.2 * rattle(t) },
  { kind: "lights" },
  { kind: "star" },
  { kind: "sprite", img: "mouse", pivot: [160, 565], at: [172, 706], s: 0.35, dx: sledX, dy: rattle, rot: (t) => 0.8 * rattle(t), bones: [
    { p: [185, 240], q: [48, 150], r: [40, 80], a: (t) => 9 * wave(t, 3.1) * flutter(t) }, // tail
    { p: [206, 150], q: [142, 188], r: [24, 36], a: (t) => 10 * wave(t, 1.7, 0.2) * flutter(t) }, // scarf
    { p: [341, 62], q: [345, 147], r: [10, 40], hinge: 0.2, a: (t) => (9 + 8 * stride(t)) * wave(t, 1.9) }, // bauble
    { p: [235, 205], q: [262, 70], r: [70, 90], a: (t) => 2 * wave(t, 3.7, 0.4) }, // head
  ] },
  { kind: "sprite", img: "bunny", pivot: [300, 300], at: [330, 455], s: 0.245, onTree: true, rot: (t) => 1.6 * wave(t, 2.6),
    dy: (t) => -7 * smooth(STAR_AT - 0.35, STAR_AT, t) * (1 - smooth(STAR_AT, STAR_AT + 0.5, t)), bones: [
    { p: [285, 112], q: [140, 45], r: [40, 52], a: (t) => 9 * wave(t, 2.4) * flutter(t) }, // ears
    { p: [262, 148], q: [85, 162], r: [36, 48], a: (t) => 9 * wave(t, 2.4, -0.14) * flutter(t) },
    { p: [278, 240], q: [130, 262], r: [30, 42], a: (t) => 10 * wave(t, 1.8) * flutter(t) }, // scarf
    { p: [242, 398], q: [192, 452], r: [26, 36], hinge: 0.4, a: (t) => 13 * wave(t, 1.6) }, // legs
    { p: [272, 412], q: [256, 515], r: [36, 32], hinge: 0.4, a: (t) => 6 * wave(t, 1.6, 0.5) },
    { p: [392, 180], q: [492, 90], r: [40, 60], a: (t) => 4 * wave(t, 2.6, 0.25) }, // arms
  ] },
  { kind: "sprite", img: "hogBody", walker: HOG, pivot: [680, 390], at: [470, GROUND], s: HOG.s, crop: [400, 0, 900, 408], dx: sledX, dy: bob(HOG),
    rot: (t) => 1.1 * wave(t, 2.8, 0.2) * (1 - stride(t)) + 3 * stride(t) + 3 * push(t) + 1.2 * stride(t) * Math.sin((dist(t) / HOG.stride) * TAU * 2), bones: [
    { p: [596, 180], q: [522, 212], r: [44, 60], a: (t) => 10 * wave(t, 1.5) * flutter(t) }, // scarf
  ] },
  { kind: "sprite", img: "sled", pivot: [430, 408], at: [270, GROUND], s: 0.335, dx: sledX, dy: (t) => -0.8 * Math.abs(rattle(t)), rot: (t) => 0.5 * rattle(t) },
  { kind: "sprite", img: "foxBody", walker: FOX, pivot: [405, 565], at: [105, GROUND + 1], s: FOX.s, dx: sledX, dy: bob(FOX),
    rot: (t) => 1.1 * wave(t, 2.8) * (1 - stride(t)) + 3 * stride(t) + 3 * push(t), bones: [
    { p: [240, 398], q: [60, 330], r: [70, 108], a: (t) => 9 * wave(t, 2.3) * (1 - 0.4 * stride(t)) + 7 * stride(t) * Math.sin((dist(t) / FOX.stride - 0.15) * TAU * 2) }, // tail
    { p: [372, 214], q: [150, 180], r: [30, 48], a: (t) => 8 * wave(t, 1.7) * flutter(t) }, // scarf
    { p: [388, 250], q: [250, 276], r: [30, 42], a: (t) => 9 * wave(t, 1.7, 0.25) * flutter(t) },
    { p: [375, 330], q: [335, 462], r: [90, 130], a: (t) => 3 * stride(t) * Math.sin((dist(t) / FOX.stride) * TAU) }, // coat
    { p: [440, 215], q: [480, 60], r: [110, 150], a: (t) => 2.5 * wave(t, 3.3, 0.1) }, // head
  ] },
  { kind: "sprite", img: "sprig", pivot: [200, 365], at: [46, 866], s: 0.27, rot: (t) => 1.6 * wave(t, 4.6) },
  { kind: "sprite", img: "sprig", flip: true, pivot: [200, 365], at: [494, 866], s: 0.27, rot: (t) => 1.6 * wave(t, 4.9, 0.4) },
  { kind: "sprite", img: "robin", pivot: [270, 150], at: [92, 372], s: 0.29,
    dx: (t) => -330 * (1 - flying(t)) + 5 * wave(t, 4.4) * flying(t),
    dy: (t) => -70 * Math.sin(flying(t) * Math.PI) + 5 * wave(t, 2.1, 0.1),
    rot: (t) => 3 * wave(t, 4.4, 0.3) - 8 * (1 - smooth(ARRIVE - 1.2, ARRIVE + 0.2, t)), bones: [
    { p: [240, 142], q: [160, 48], r: [52, 56], hinge: 0.5, a: (t) => -14 + 26 * wave(t, 0.42), k: (t) => 0.86 + 0.14 * wave(t, 0.42, 0.25) }, // wing
    { p: [337, 134], q: [335, 250], r: [14, 100], hinge: 0.3, a: (t) => 7 * wave(t, 1.8) - 6 * (1 - smooth(ARRIVE - 1.2, ARRIVE + 0.5, t)) }, // gift
  ] },
  { kind: "sparkles" },
];
