import { describe, expect, it } from "vitest";
import { hotspotStyle, INTRO_FRAME, INTRO_HOTSPOT } from "../../src/ui/introGeometry";

// The drawn "Start the game" pill, measured on frames at 0 s, 5 s and 9.8 s (data-model.md).
const PILL = { x0: 98, y0: 803, x1: 438, y1: 892 };
const MAX_OVERHANG = 8;

const px = {
  left: (INTRO_HOTSPOT.left / 100) * INTRO_FRAME.width,
  top: (INTRO_HOTSPOT.top / 100) * INTRO_FRAME.height,
  right: ((INTRO_HOTSPOT.left + INTRO_HOTSPOT.width) / 100) * INTRO_FRAME.width,
  bottom: ((INTRO_HOTSPOT.top + INTRO_HOTSPOT.height) / 100) * INTRO_FRAME.height,
};

describe("intro hotspot geometry", () => {
  it("matches the clip's 540×960 frame", () => {
    expect(INTRO_FRAME).toEqual({ width: 540, height: 960 });
  });

  it("stays inside the frame", () => {
    expect(INTRO_HOTSPOT.left).toBeGreaterThanOrEqual(0);
    expect(INTRO_HOTSPOT.top).toBeGreaterThanOrEqual(0);
    expect(INTRO_HOTSPOT.left + INTRO_HOTSPOT.width).toBeLessThanOrEqual(100);
    expect(INTRO_HOTSPOT.top + INTRO_HOTSPOT.height).toBeLessThanOrEqual(100);
  });

  it("covers the whole drawn pill", () => {
    expect(px.left).toBeLessThanOrEqual(PILL.x0);
    expect(px.top).toBeLessThanOrEqual(PILL.y0);
    expect(px.right).toBeGreaterThanOrEqual(PILL.x1);
    expect(px.bottom).toBeGreaterThanOrEqual(PILL.y1);
  });

  it("overhangs the pill by no more than 8 px on any side", () => {
    expect(PILL.x0 - px.left).toBeLessThanOrEqual(MAX_OVERHANG);
    expect(PILL.y0 - px.top).toBeLessThanOrEqual(MAX_OVERHANG);
    expect(px.right - PILL.x1).toBeLessThanOrEqual(MAX_OVERHANG);
    expect(px.bottom - PILL.y1).toBeLessThanOrEqual(MAX_OVERHANG);
  });

  it("gives percentage strings for inline style", () => {
    expect(hotspotStyle()).toEqual({
      left: `${INTRO_HOTSPOT.left}%`,
      top: `${INTRO_HOTSPOT.top}%`,
      width: `${INTRO_HOTSPOT.width}%`,
      height: `${INTRO_HOTSPOT.height}%`,
    });
  });
});
