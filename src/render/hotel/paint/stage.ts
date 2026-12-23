/** What every picture through a lift door is built from: a room running away from you, light, and shadow on its floor. */
import type { Ink, Pad } from "./pad.ts";

export type Picture = (p: Pad) => void;

/** The room: a back wall, a floor and two sides running away from you. Origin is the middle of the sill, y down. */
export function room(p: Pad, wall: Ink, floor: Ink, boards = 7): void {
  p.rect(-5, -12, 10, 12.2, { ...wall, a: (wall.a ?? 0.3) * 0.62 });
  p.poly([[-5, 0], [-3.8, -1.9], [3.8, -1.9], [5, 0]], floor);
  for (let i = 0; i <= boards; i++) {
    const u = (i / boards) * 2 - 1;
    p.line([[u * 5, 0], [u * 3.8, -1.9]], 0.05, { h: 0.15, a: (floor.a ?? 0.3) * 0.5 });
  }
  p.rect(-3.8, -11, 7.6, 9.1, wall);
  for (const s of [-1, 1]) p.line([[s * 3.8, -1.9], [s * 3.8, -11], [s * 5, -12]], 0.06, { h: 0.1, a: 0.08 });
  p.rect(-3.8, -2.1, 7.6, 0.2, { h: 0.8, a: (wall.a ?? 0.3) * 1.2 });
}

/** A pool of lamplight. */
export const lamp = (p: Pad, x: number, y: number, r: number, k = 1): void => {
  p.wash("E", x, y, r, r, 1, 0.34 * k);
  p.wash("E", x, y, r * 0.3, r * 0.3, 1, 0.9 * k);
};
/** Shadow under things, so that they stand on the floor. */
export const under = (p: Pad, x: number, y: number, rx: number): void => p.wash("C", x, y, rx, 0.4, 0, 0.85);
