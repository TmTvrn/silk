/** What is on the skin, and what shows through it. */
import { ease } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, PALE } from "../palette.ts";
import type { Pose } from "./anatomy.ts";
import { CREASE, OPENS, SEGMENTS, aside, facing, radiusAt } from "./anatomy.ts";

/** Breathing holes, and later the silk itself. */
export function drawMarks(s: ShapeBatch, pose: Pose, charge: number, strain: number, clear: number, t: number): void {
  const light = 1 - pose.dark;
  // The row of breathing holes every silkworm has down each side.
  if (pose.instar >= 1) for (let i = 2; i < SEGMENTS - 1; i++) {
    const a = pose.segments[i] as Point;
    for (const o of [-1.5, 1.5]) {
      const seen = facing(pose, o);
      if (seen < 0.05) continue;
      const r = radiusAt(pose, i) * aside(pose, o) * 0.94;
      s.ball(a.x + (pose.across[i * 2] as number) * r, a.y + (pose.across[i * 2 + 1] as number) * r, 0.034, CREASE, 0, 0, 0, 0.75 * light * Math.min(1, seen * 3));
    }
  }
  if (pose.instar < 2 || clear > 0.6) return;
  // Two glands of raw silk run the length of you, and something is moving in them.
  for (const o of [-1, 1]) {
    let px = 0;
    let py = 0;
    for (let i = 1; i < SEGMENTS - 1; i++) {
      const a = pose.segments[i] as Point;
      const nx = pose.across[i * 2] as number;
      const ny = pose.across[i * 2 + 1] as number;
      const w = radiusAt(pose, i) * (0.36 + 0.09 * Math.sin(i * 1.9)) * o;
      const x = a.x + nx * w;
      const y = a.y + ny * w;
      const glint = Math.pow(Math.max(0, Math.sin(t * 2.2 - i * 0.8 + o * 0.6)), 6);
      if (i > 1) s.line(px, py, x, y, 0.034, 0.034, mix3(GOLD, PALE, 0.45), (0.5 + 0.5 * glint + strain) * light, 0.25 + glint * 0.5);
      if (glint > 0.3) s.glow(x, y, 0.28, mix3(PALE, GOLD, 0.5), glint * 0.3 * (1 + charge) * light);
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
  const nx = pose.across[6] as number;
  const ny = pose.across[7] as number;
  const breathe = 0.94 + 0.05 * Math.sin(t * 1.6);
  for (const o of [-1, 1]) {
    const w = radiusAt(pose, 3) * 0.92 * breathe * o;
    // Rooted at the shoulder, bent with the body.
    const rx = a.x + (m.x - (a.x + b.x) / 2) * 0.3 + nx * w * 0.12;
    const ry = a.y + (m.y - (a.y + b.y) / 2) * 0.3 + ny * w * 0.12;
    s.wing(rx, ry, (b.x - a.x) * 1.15, (b.y - a.y) * 1.15, nx * w, ny * w, false, 0.12, 0, 2.1, mix3(BONE, PALE, 0.8), 0.5 * k);
  }
}

/** Down the back it goes, with the new one bright underneath. `top` is the segment it starts at: a face that can be seen is spared. */
export function drawSplit(s: ShapeBatch, pose: Pose, shed: number, top = 0): void {
  const k = ease((shed - OPENS * 0.45) / (OPENS * 0.6));
  if (k <= 0) return;
  const last = 1 + k * (SEGMENTS - 3);
  /** Widest in the middle, and closed at both ends. */
  const wide = (u: number): number => 0.03 + 0.17 * k * Math.sin(Math.min(1, (u + 0.6 - top) / (last + 0.6 - top)) * Math.PI);
  // All of the edge first, or it would show across the light at every segment.
  for (const lit of [false, true]) for (let i = top; i < last; i++) {
    const a = pose.segments[i] as Point;
    const b = pose.segments[i + 1] as Point;
    const v = Math.min(1, last - i);
    const x = a.x + (b.x - a.x) * v;
    const y = a.y + (b.y - a.y) * v;
    if (lit) s.line(a.x, a.y, x, y, wide(i), wide(i + v), PALE, 1, 0.35);
    else s.line(a.x, a.y, x, y, wide(i) + 0.03, wide(i + v) + 0.03, [0.12, 0.08, 0.06], 0.9);
  }
  s.glow((pose.segments[2] as Point).x, (pose.segments[2] as Point).y, 1.6, PALE, 0.25 * k);
}
