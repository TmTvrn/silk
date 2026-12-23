/** What every picture through a lift door is built from: a room running away from you, light, and shadow on its floor. */
import type { Ink, Pad } from "./pad.ts";
import { SOOT } from "./pigments.ts";

export type Picture = (p: Pad) => void;

/** The far wall: half its width, and where its top and foot are. */
const FAR = 3.8;
const TOP = -11;
const FOOT = -1.9;

/** The room: a back wall, a floor and two sides running away from you. Origin is the middle of the sill, y down. */
export function room(p: Pad, wall: Ink, floor: Ink, boards = 7): void {
  const [w, f] = [wall.a ?? 0.3, floor.a ?? 0.3];
  p.rect(-5, -12, 10, 12.2, { ...wall, a: w * 0.62 });
  p.poly([[-5, 0], [-FAR, FOOT], [FAR, FOOT], [5, 0]], floor);
  for (let i = 0; i <= boards; i++) {
    const u = (i / boards) * 2 - 1;
    p.line([[u * 5, 0], [u * FAR, FOOT]], 0.05, { h: 0.15, a: f * 0.5 });
  }
  // Worn pale where everybody walked.
  p.wash("C", 0, -0.7, 3.4, 1.1, 0.9, 0.12);
  p.rect(-FAR, TOP, FAR * 2, FOOT - TOP, wall);
  // It gets darker toward the ceiling, into the corners, and where it meets the floor.
  p.fade("C", -FAR, TOP, FAR * 2, 4.6, 0, 0.5, 0);
  p.fade("C", -FAR, TOP, 1.6, FOOT - TOP, 0, 0.34, 0, true);
  p.fade("C", FAR - 1.6, TOP, 1.6, FOOT - TOP, 0, 0, 0.34, true);
  p.fade("C", -FAR, FOOT - 1.6, FAR * 2, 1.5, 0, 0, 0.3);
  p.fade("C", -5, FOOT, 10, 0.8, 0, 0.5, 0);
  for (const s of [-1, 1]) p.line([[s * FAR, FOOT], [s * FAR, TOP], [s * 5, -12]], 0.06, { h: 0.1, a: 0.08, t: SOOT });
  p.rect(-FAR, FOOT - 0.32, FAR * 2, 0.34, { h: 0.8, a: w * 1.1 });
  p.rect(-FAR, FOOT - 0.36, FAR * 2, 0.06, { h: 1, a: Math.min(1, w * 1.7) });
}

/** A pool of lamplight. */
export const lamp = (p: Pad, x: number, y: number, r: number, k = 1): void => {
  p.wash("E", x, y, r, r, 1, 0.34 * k);
  p.wash("E", x, y, r * 0.3, r * 0.3, 1, 0.9 * k);
};
/** Shadow under things, so that they stand on the floor. */
export const under = (p: Pad, x: number, y: number, rx: number): void => {
  p.wash("C", x, y, rx, 0.46, 0, 0.8);
  p.wash("C", x, y - 0.05, rx * 0.7, 0.18, 0, 0.7);
};
