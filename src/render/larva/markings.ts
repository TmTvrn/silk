/** What is on the skin, and what shows through it. */
import { ease } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, PALE } from "../palette.ts";
import type { Pose } from "./anatomy.ts";
import { CREASE, OPENS, SEGMENTS, acrossAt, radiusAt } from "./anatomy.ts";

/** Creases, breathing holes, and later the silk itself. */
export function drawMarks(s: ShapeBatch, pose: Pose, charge: number, strain: number, clear: number, t: number): void {
  const light = 1 - pose.dark;
  for (let i = 1; i < SEGMENTS - 1; i++) {
    const a = pose.segments[i] as Point;
    const p = pose.segments[i - 1] as Point;
    const [nx, ny] = acrossAt(pose, i);
    const r = radiusAt(pose, i) * 0.7;
    const mx = (a.x + p.x) / 2;
    const my = (a.y + p.y) / 2;
    s.line(mx - nx * r, my - ny * r, mx + nx * r, my + ny * r, 0.022, 0.022, CREASE, (0.5 - clear * 0.2) * light);
    // The row of breathing holes every silkworm has.
    if (pose.instar >= 1) for (const o of [-1, 1]) s.ball(a.x + nx * r * 0.92 * o, a.y + ny * r * 0.92 * o, 0.032, CREASE, 0, 0, 0, 0.75 * light);
  }
  if (pose.instar < 2 || clear > 0.6) return;
  // Two glands of raw silk run the length of you, and something is moving in them.
  for (const o of [-1, 1]) {
    let px = 0;
    let py = 0;
    for (let i = 1; i < SEGMENTS - 1; i++) {
      const a = pose.segments[i] as Point;
      const [nx, ny] = acrossAt(pose, i);
      const w = radiusAt(pose, i) * (0.36 + 0.09 * Math.sin(i * 1.9)) * o;
      const x = a.x + nx * w;
      const y = a.y + ny * w;
      const glint = Math.pow(Math.max(0, Math.sin(t * 2.2 - i * 0.8 + o * 0.6)), 6);
      if (i > 1) s.line(px, py, x, y, 0.034, 0.034, mix3(GOLD, PALE, 0.45), (0.5 + 0.5 * glint + strain) * light, 0.25 + glint * 0.5);
      if (glint > 0.3) s.glow(x, y, 0.28, mix3(PALE, GOLD, 0.5), glint * 0.3 * (1 + charge));
      px = x;
      py = y;
    }
  }
}

/** What light does to somebody you can see through. */
export function drawInside(s: ShapeBatch, pose: Pose, k: number, strain: number): void {
  for (let i = 1; i < SEGMENTS - 1; i++) {
    const a = pose.segments[i] as Point;
    s.ball(a.x, a.y, radiusAt(pose, i) * 0.8, [0.5, 0.24, 0.1], 0, 0, (0.55 + strain * 1.2) * k, k);
  }
}

/** Laid along the back, small as buds: the same wings the moth will have. */
export function drawBuds(s: ShapeBatch, pose: Pose, k: number, t: number): void {
  const a = pose.segments[1] as Point;
  const b = pose.segments[5] as Point;
  const m = pose.segments[3] as Point;
  const [nx, ny] = acrossAt(pose, 3);
  const breathe = 0.94 + 0.05 * Math.sin(t * 1.6);
  for (const o of [-1, 1]) {
    const w = radiusAt(pose, 3) * 0.92 * breathe * o;
    // Rooted at the shoulder, bent with the body.
    const rx = a.x + (m.x - (a.x + b.x) / 2) * 0.3 + nx * w * 0.12;
    const ry = a.y + (m.y - (a.y + b.y) / 2) * 0.3 + ny * w * 0.12;
    s.wing(rx, ry, (b.x - a.x) * 1.15, (b.y - a.y) * 1.15, nx * w, ny * w, false, 0.12, 0, 2.1, mix3(BONE, PALE, 0.8), 0.5 * k);
  }
}

/** Down the back it goes, with the new one bright underneath. */
export function drawSplit(s: ShapeBatch, pose: Pose, shed: number): void {
  const k = ease((shed - OPENS * 0.45) / (OPENS * 0.6));
  if (k <= 0) return;
  const last = 1 + k * (SEGMENTS - 3);
  for (let i = 0; i < last; i++) {
    const a = pose.segments[i] as Point;
    const b = pose.segments[i + 1] as Point;
    const v = Math.min(1, last - i);
    const x = a.x + (b.x - a.x) * v;
    const y = a.y + (b.y - a.y) * v;
    const w = 0.05 + 0.15 * k * Math.sin(((i + 0.6) / (SEGMENTS - 1)) * Math.PI);
    s.line(a.x, a.y, x, y, w + 0.03, w + 0.03, [0.12, 0.08, 0.06], 0.9);
    s.line(a.x, a.y, x, y, w, w * 0.9, PALE, 1, 0.35);
  }
  s.glow((pose.segments[2] as Point).x, (pose.segments[2] as Point).y, 1.6, PALE, 0.25 * k);
}
