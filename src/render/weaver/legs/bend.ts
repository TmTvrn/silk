import { clamp, distance, smooth } from "../../../shared/math.ts";
import { bonesOf, pairOf, sideOf } from "../anatomy.ts";
import type { Leg } from "./leg.ts";

/** Above these angles a leg is reaching up past her, and its knee has to come round the outside. */
const OVER = [1.3, 0.95, 0.3, -9] as const;

/**
 * Bends the leg from hip to foot. Thigh up and out, shin down: the front pairs
 * carry their knees high, the back pairs throw theirs out to the side. When a
 * leg changes from one to the other the knee swings round toward you, and is
 * never seen to jump. `size` shrinks it while she is curled up.
 */
export function bendLeg(l: Leg, i: number, size: number, claw: number, dt: number): void {
  const s = sideOf(i);
  const bones = bonesOf(i);
  const f = bones.femur * size;
  const t = bones.tibia * size;
  const n = bones.tarsus * size;
  const [hx, hy] = l.hip;
  let dx = l.x - hx;
  let dy = l.y - hy;
  let d = distance(dx, dy) || 1;
  const steep = Math.atan2(dy, s * dx);
  const over = OVER[pairOf(i)] as number;
  // Straight down past her head the angle runs out and begins again: that is still "down".
  const want = steep < -2.4 ? 1 : clamp((over - steep) / 0.16, -1, 1);
  l.bulge += clamp(want - l.bulge, -8 * dt, 8 * dt);
  const side = l.bulge < 0 ? -smooth(-l.bulge) : smooth(l.bulge);
  const nx = (-dy / d) * s * side;
  const ny = (dx / d) * s * side;
  // The last joint comes down on to the hold like a needle, and gives as it takes the weight.
  const hook = (0.5 + l.give.x * 0.5) * (1 - claw * 0.7);
  const ax = l.x + (-(dx / d) * Math.cos(hook) + nx * Math.sin(hook)) * n;
  const ay = l.y + (-(dy / d) * Math.cos(hook) + ny * Math.sin(hook)) * n;
  dx = ax - hx;
  dy = ay - hy;
  d = distance(dx, dy) || 1;
  const max = (f + t) * 0.99;
  const min = Math.abs(f - t) + 0.4;
  const near = clamp(d, min, max);
  dx *= near / d;
  dy *= near / d;
  d = near;
  l.ankle[0] = hx + dx;
  l.ankle[1] = hy + dy;
  const cos = clamp((f * f + d * d - t * t) / (2 * f * d), -1, 1);
  const along = f * cos;
  // Folded tight, it comes toward you as much as out to the side.
  const off = f * Math.sqrt(1 - cos * cos) * (0.45 + 0.55 * Math.min(1, d / (max * 0.72))) * side;
  l.knee[0] = hx + (dx / d) * along - (dy / d) * s * off;
  l.knee[1] = hy + (dy / d) * along + (dx / d) * s * off;
}
