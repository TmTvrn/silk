import { distance } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Larva } from "../../sim/types.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, WET } from "../palette.ts";
import type { Pose } from "./anatomy.ts";
import { SEGMENTS, radiusAt } from "./anatomy.ts";

const BAND = mix3(WET, BONE, 0.65);
/** Pieces each band is drawn in, and how far round you it shows, in radians. */
const PIECES = 6;
const ROUND = 1.35;

/** The slime you are in, with one band of silk round you for every wriggle still to go. */
export function drawSlimeCoat(s: ShapeBatch, pose: Pose, l: Larva, t: number): void {
  drawCoat(s, pose, l, t);
  drawBands(s, pose, l, t);
}

/** The slime itself. Behind the puppet, which is wet enough by itself: over it there would be no face to see. */
export function drawCoat(s: ShapeBatch, pose: Pose, l: Larva, t: number): void {
  if (l.state === "cling") drawStrings(s, pose, l);
  for (let i = SEGMENTS - 1; i >= 0; i--) {
    const a = pose.segments[i] as Point;
    // It slides, slowly, toward the lower end.
    const sag = 0.1 * (0.5 + 0.5 * Math.sin(t * 1.6 - i * 0.9));
    s.ball(a.x, a.y - sag * 0.6, radiusAt(pose, i) + 0.1 + sag, WET, 0.8, 1.7, 0, i ? 0.22 : 0.12);
  }
}

/** `top` is the segment the first goes round. */
export function drawBands(s: ShapeBatch, pose: Pose, l: Larva, t: number, top = 1): void {
  for (let j = 0; j < l.slime; j++) drawBand(s, pose, j, l.slime, t, top);
  const last = pose.segments[SEGMENTS - 1] as Point;
  const drip = (t * 0.7) % 1;
  const r = radiusAt(pose, SEGMENTS - 1);
  s.limb(last.x, last.y - r, last.x, last.y - r - 0.05 - drip * drip * 0.42, 0.016, 0.03 + 0.02 * drip, WET, 0.8, 1.2, 0.05, 0.8 * Math.min(1, (1 - drip) * 5));
}

/** Strings of it hold you to the wall, thinner the more they stretch. */
function drawStrings(s: ShapeBatch, pose: Pose, l: Larva): void {
  const wall = l.side * ARENA.HALF_WIDTH;
  for (let i = 1; i < SEGMENTS - 1; i += 2) {
    const a = pose.segments[i] as Point;
    const x = a.x + l.side * radiusAt(pose, i) * 0.8;
    const waist = 0.05 / (1 + Math.abs(wall - x) * 2.2);
    // One up and one down from each, sagging, and spread where it has hold.
    for (const o of [-1, 1]) {
      const y = a.y + o * (0.34 + 0.08 * Math.sin(i * 2.4));
      const mx = (x + wall) / 2;
      const my = (a.y + y) / 2 - 0.07;
      s.limb(x, a.y, mx, my, 0.06, waist, WET, 0.5, 1.3, 0.06, 0.8);
      s.limb(mx, my, wall, y, waist, 0.045, WET, 0.5, 1.3, 0.06, 0.8);
      s.limb(wall, y - 0.12, wall, y + 0.08, 0.05, 0.025, WET, 0.5, 1.3, 0.06, 0.7);
    }
  }
}

/** Once round you, on a slant, tight enough to dent. */
function drawBand(s: ShapeBatch, pose: Pose, j: number, count: number, t: number, top: number): void {
  const i = top + Math.min(SEGMENTS - 2 - top, Math.round((j * (SEGMENTS - 1 - top)) / Math.max(4, count)));
  const a = pose.segments[i] as Point;
  const b = pose.segments[i - 1] as Point;
  const d = distance(a.x - b.x, a.y - b.y) || 1;
  const dx = (a.x - b.x) / d;
  const dy = (a.y - b.y) / d;
  const r = radiusAt(pose, i) + 0.06;
  const way = j % 2 ? 1 : -1;
  let px = 0;
  let py = 0;
  let pw = 0;
  for (let k = 0; k <= PIECES; k++) {
    const turn = ((k / PIECES) * 2 - 1) * ROUND;
    const out = Math.sin(turn) * r;
    const down = Math.sin(turn) * 0.24 * way + (Math.cos(turn) - 0.6) * 0.13;
    const x = a.x - dy * out + dx * down;
    const y = a.y + dx * out + dy * down;
    const w = 0.03 + 0.035 * Math.cos(turn);
    if (k > 0) s.tube(px, py, x, y, pw, w, BAND, 0.5, 0.7, 0.12);
    [px, py, pw] = [x, y, w];
  }
  if (j < count - 1) return;
  // Only the last of them has its end hanging.
  for (let k = 1; k <= 5; k++) {
    const an = -1.57 + Math.sin(k * 0.9 - t * 3) * 0.12 * k;
    const x = px + Math.cos(an) * 0.13;
    const y = py + Math.sin(an) * 0.13;
    s.line(px, py, x, y, 0.036 - k * 0.004, 0.032 - k * 0.004, BAND, 0.9, 0.1);
    [px, py] = [x, y];
  }
}
