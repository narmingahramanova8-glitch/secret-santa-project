import { describe, expect, it } from "vitest";
import { ARRIVE, bend, dist, footAt, FOX, GROUND, HOG, LAYERS, pose, START_X, STAR_AT, turn, type Bone, type Point, type Walker } from "../../src/ui/intro/motion";

const FRAME = 1 / 240;
const times = Array.from({ length: Math.ceil((ARRIVE + 2) / FRAME) }, (_, i) => i * FRAME);
const walkers: [string, Walker][] = [["fox", FOX], ["hedgehog", HOG]];

/** Where a point of the foot picture (heel, ball) is on the stage. */
const onStage = (w: Walker, foot: { x: number; y: number; a: number }, p: Point): Point => {
  const [dx, dy] = turn((p[0] - w.foot.joint[0]) * w.s, (p[1] - w.foot.joint[1]) * w.s, foot.a);
  return [foot.x + dx, foot.y + dy];
};

describe("intro: the way in (007 FR-002)", () => {
  it("starts on the way, only moves forward, and stops for good", () => {
    expect(dist(0)).toBe(START_X);
    for (const t of times) expect(dist(t + FRAME)).toBeGreaterThanOrEqual(dist(t));
    expect(dist(ARRIVE)).toBeCloseTo(0, 6);
    expect(dist(ARRIVE + 100)).toBe(0);
  });
  it("is short, and the star lights after it", () => {
    expect(ARRIVE).toBeLessThan(3.5);
    expect(STAR_AT).toBeGreaterThan(ARRIVE);
  });
});

describe.each(walkers)("intro: how the %s walks (007 FR-003)", (_, w) => {
  it.each(w.legs.map((leg, i) => [i, leg] as const))("keeps foot %i still while it is flat on the ground", (_i, leg) => {
    let flat = 0;
    for (const t of times) {
      const a = footAt(w, leg, t);
      const b = footAt(w, leg, t + FRAME);
      if (a.a !== b.a || a.y !== b.y) continue;
      expect(b.x).toBeCloseTo(a.x, 6);
      flat++;
    }
    expect(flat).toBeGreaterThan(50);
  });

  it("never puts a foot through the ground, and always has one on it", () => {
    for (const t of times) {
      const gaps = w.legs.map((leg) => {
        const foot = footAt(w, leg, t);
        const lowest = Math.max(onStage(w, foot, w.foot.heel)[1], onStage(w, foot, w.foot.ball)[1]);
        return GROUND + leg.dy - lowest;
      });
      // The hedgehog's painted sole is not quite straight, hence the half unit.
      for (const gap of gaps) expect(gap).toBeGreaterThan(-0.5);
      expect(Math.min(...gaps)).toBeLessThan(0.5);
    }
  });

  it("moves its feet without jumps", () => {
    for (const leg of w.legs) {
      for (const t of times) {
        const a = footAt(w, leg, t);
        const b = footAt(w, leg, t + FRAME);
        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(2);
      }
    }
  });
});

describe("intro: bending a picture (007 FR-004)", () => {
  const bone: Bone = { p: [100, 100], q: [100, 200], r: [30, 30], hinge: 0.2, a: () => 30 };
  const moved = (x: number, y: number, b: Bone = bone): Point => {
    const out: [number, number] = [0, 0];
    bend(x, y, pose([b], 0), out);
    return [out[0], out[1]];
  };

  it("leaves everything behind the joint or away from the limb alone", () => {
    expect(moved(100, 60)).toEqual([100, 60]);
    expect(moved(180, 150)).toEqual([180, 150]);
  });
  it("turns the end of a hinged limb about its joint without stretching it", () => {
    const [x, y] = moved(100, 200);
    expect(Math.hypot(x - 100, y - 100)).toBeCloseTo(100, 6);
    expect(x).toBeCloseTo(50, 6);
  });
  it("bends a soft limb more towards its end", () => {
    const soft: Bone = { ...bone, hinge: undefined };
    const angle = (d: number) => { const [x, y] = moved(100, 100 + d, soft); return Math.atan2(100 - x, y - 100); };
    expect(angle(25)).toBeGreaterThan(0);
    expect(angle(50)).toBeGreaterThan(angle(25));
    expect(angle(100)).toBeGreaterThan(angle(50));
  });
});

describe("intro: the scene", () => {
  it("is a function of time: every movement is finite at any moment", () => {
    for (const t of [0, 1.7, ARRIVE, STAR_AT, 60, 3600]) {
      for (const l of LAYERS) {
        if (l.kind !== "sprite") continue;
        for (const f of [l.dx, l.dy, l.rot]) if (f) expect(Number.isFinite(f(t))).toBe(true);
        for (const b of pose(l.bones ?? [], t)) expect(Number.isFinite(b.angle + b.stretch)).toBe(true);
      }
    }
  });
});
