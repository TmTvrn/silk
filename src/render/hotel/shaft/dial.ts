/** The dial over every lift door: it knows which floor you are on, and is in no hurry to say so. */
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { PALE } from "../../palette.ts";
import type { Ink, Pad } from "../paint/pad.ts";
import type { Pigment } from "../paint/pigments.ts";
import { LINEN, SOOT } from "../paint/pigments.ts";
import { tendril } from "../paint/surfaces.ts";

const RADIUS = 1.62;
const FLOORS = 9;

/** You come to the cellar late, but in the building it is under everything: where each floor has its mark, from the left. */
const PLACES = [1, 2, 3, 4, 5, 0, 6, 7, 8] as const;
export const placeOf = (floor: number): number => PLACES[floor] ?? 0;
/** How far round the dial a mark is: coal on the left, sky on the right. */
const angleOf = (place: number): number => Math.PI * (1 - (place + 0.6) / 9.2);

/** Face, rim and shelf, on the landing of one floor. `y` is where the needle turns. */
export function paintDial(p: Pad, x: number, y: number, floor: number, body: Pigment, trim: Pigment): void {
  const place = placeOf(floor);
  const half = (r: number, ink: Ink): void => {
    const q = new Path2D();
    q.arc(x, y, r, Math.PI, 0);
    q.closePath();
    p.fill(q, ink);
  };
  const arc = (r: number, w: number, ink: Ink, from = Math.PI, to = Math.PI * 2): void => {
    const q = new Path2D();
    q.arc(x, y, r, from, to);
    p.stroke(q, w, ink, 0.9, false);
  };
  for (const s of [-1, 1]) {
    tendril(p, x + s * 2.2, y - 0.02, 1.15, s, { h: 0.92, a: 0.56, t: trim });
    tendril(p, x + s * 2.15, y - 0.02, 0.62, s, { h: 0.86, a: 0.48, t: trim });
  }
  p.wash("C", x, y - 0.2, 3.1, 2.6, 0, 0.4);
  p.rect(x - 2.4, y - 0.02, 4.8, 0.34, { h: 0.85, a: 0.58, t: body });
  p.rect(x - 2.4, y - 0.02, 4.8, 0.08, { h: 1, a: 0.74 });
  half(RADIUS + 0.42, { h: 0.9, a: 0.56, t: trim });
  for (let i = 1; i < 20; i++) p.oval(x - Math.cos((i / 20) * Math.PI) * (RADIUS + 0.28), y - Math.sin((i / 20) * Math.PI) * (RADIUS + 0.28), 0.055, 0.055, { h: 1, a: 0.74 });
  half(RADIUS + 0.14, { h: 0.6, a: 0.36, t: body });
  half(RADIUS, { h: 0.5, a: 0.58, e: 0.08, t: LINEN });
  // Foxed at the edge, like any old card.
  arc(RADIUS - 0.1, 0.3, { a: 0.46, t: trim });
  arc(1.12, 0.035, { h: 0.3, a: 0.3, e: 0.04 });
  for (let i = 0; i < FLOORS; i++) {
    const [c, s] = [Math.cos(angleOf(i)), -Math.sin(angleOf(i))];
    const ink = { h: 0.2, a: 0.1, e: 0, t: SOOT };
    p.line([[x + c * 1.17, y + s * 1.17], [x + c * 1.44, y + s * 1.44]], i === place ? 0.17 : 0.085, ink);
    if (i === place) p.oval(x + c * 0.98, y + s * 0.98, 0.06, 0.06, ink);
    // Half floors, for the staff.
    if (i < FLOORS - 1) p.oval(x + Math.cos(angleOf(i + 0.5)) * 1.38, y - Math.sin(angleOf(i + 0.5)) * 1.38, 0.035, 0.035, ink);
  }
  // There used to be glass in it.
  arc(RADIUS - 0.24, 0.12, { h: 0.7, a: 0.76 }, Math.PI * 1.16, Math.PI * 1.36);
  half(0.34, { h: 0.9, a: 0.5, e: 0, t: trim });
}

/** The needle: heavy, loose on its pin, and always a little late. */
export class Needle {
  at = 0;
  private v = 0;
  /** `place` is the mark it ought to be at. */
  update(place: number, dt: number): void {
    const step = Math.min(dt, 0.05);
    this.v += ((place - this.at) * 21 - this.v * 3.4) * step;
    this.at += this.v * step;
  }
  set(place: number): void {
    this.at = place;
    this.v = 0;
  }
}

/** How far round it is, in radians. The pin at each end stops it. */
export const needleAngle = (place: number, t: number): number => Math.min(3.05, Math.max(0.09, angleOf(place) + Math.sin(t * 9) * 0.012));

/** `left` is how much of the drawn one there still is: none, once the finished one has come. */
export function drawNeedle(s: ShapeBatch, y: number, place: number, lit: number, t: number, left: number): void {
  if (y < -28 || y > 32) return;
  s.glow(0, y + 0.6, 1.8, PALE, 0.03 + 0.05 * lit);
  if (left <= 0) return;
  const a = needleAngle(place, t);
  const [c, k] = [Math.cos(a), Math.sin(a)];
  const [nx, ny] = [-k * 0.1, c * 0.1];
  s.line(c * 0.16 + 0.05, y + k * 0.16 - 0.07, c * 1.1 + 0.05, y + k * 1.1 - 0.07, 0.07, 0.03, [0, 0, 0], 0.26 * left);
  s.limb(-c * 0.34, y - k * 0.34 + 0.06, c * 1.12, y + k * 1.12, 0.085, 0.028, [0.06, 0.04, 0.04], 0.9, 0.5, 0, left);
  // A heart, two thirds of the way along, as on the best clocks.
  for (const o of [-1, 1]) s.ball(c * 0.74 + nx * o, y + k * 0.74 + ny * o, 0.095, [0.06, 0.04, 0.04], 0.9, 0.5, 0, left);
  s.ball(0, y + 0.06, 0.2, [0.1, 0.07, 0.06], 0.9, 0.6, 0, left);
}
