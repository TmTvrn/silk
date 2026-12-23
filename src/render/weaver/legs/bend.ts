import { clamp, distance } from "../../../shared/math.ts";
import { FEMUR, TARSUS, TIBIA, sideOf } from "../anatomy.ts";
import type { Leg } from "./leg.ts";

/** Bends the leg from hip to foot. `size` shrinks it while she is curled up. */
export function bendLeg(l: Leg, i: number, size: number, claw: number, dt: number): void {
  const s = sideOf(i);
  const f = FEMUR * size;
  const t = TIBIA * size;
  const n = TARSUS * size;
  const [hx, hy] = l.hip;
  let dx = l.x - hx;
  let dy = l.y - hy;
  let d = distance(dx, dy) || 1;
  // Knees ride high, but a leg reaching straight up throws them outward.
  const steep = Math.atan2(dy, s * dx);
  const want = steep > (l.bulge < 0 ? 0.85 : 1.12) || steep < -2.6 ? -1 : 1;
  l.bulge += clamp(want - l.bulge, -9 * dt, 9 * dt);
  const nx = (-dy / d) * s * l.bulge;
  const ny = (dx / d) * s * l.bulge;
  // The last joint comes down on to the hold like a needle.
  const hook = 0.62 * (1 - claw * 0.7);
  const ax = l.x + (-(dx / d) * Math.cos(hook) + nx * Math.sin(hook)) * n;
  const ay = l.y + (-(dy / d) * Math.cos(hook) + ny * Math.sin(hook)) * n;
  dx = ax - hx;
  dy = ay - hy;
  d = distance(dx, dy) || 1;
  const max = (f + t) * 0.99;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  l.ankle = [hx + dx, hy + dy];
  const cos = clamp((f * f + d * d - t * t) / (2 * f * d), -1, 1);
  const along = f * cos;
  // Folded tight, it comes toward you as much as out to the side.
  const off = f * Math.sqrt(1 - cos * cos) * (0.4 + 0.6 * Math.min(1, d / (max * 0.78))) * l.bulge;
  l.knee = [hx + (dx / d) * along - (dy / d) * s * off, hy + (dy / d) * along + (dx / d) * s * off];
}
