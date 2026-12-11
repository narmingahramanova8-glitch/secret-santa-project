/** The intro clip's frame, in pixels (data-model.md › Intro media). */
export const INTRO_FRAME = { width: 540, height: 960 } as const;

/**
 * Where the drawn "Start the game" pill sits, in percent of the frame. Measured at x 98–438,
 * y 803–892 of 540×960 on frames at 0 s, 5 s and 9.8 s, plus a few pixels of slack.
 */
export const INTRO_HOTSPOT = { left: 17.6, top: 83.2, width: 63.7, height: 10.0 } as const;

/** Inline style that lays the hotspot over the pill at any rendered size. */
export function hotspotStyle(): { left: string; top: string; width: string; height: string } {
  return {
    left: `${INTRO_HOTSPOT.left}%`,
    top: `${INTRO_HOTSPOT.top}%`,
    width: `${INTRO_HOTSPOT.width}%`,
    height: `${INTRO_HOTSPOT.height}%`,
  };
}
