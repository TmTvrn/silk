import { clamp, distance, smooth } from "../../../shared/math.ts";
import { bonesOf, pairOf, sideOf } from "../anatomy.ts";
import type { Leg } from "./leg.ts";

/** Above these angles a leg is reaching up past her, and its knee has to come round the outside. */
const OVER = [0, 0.95, 0.3, 0] as const;
/** How much of the bend is out to the side, by pair; the rest of it is toward you. It is what keeps her thighs spread like fingers. */
const THROW = [0.88, 1, 0.5, 1] as const;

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
  // Where it is about to be, if it is in the air: the knee has to be there first.
  const soon = l.state === "free" ? 0.07 : 0;
  const steep = Math.atan2(dy + l.vy * soon, s * (dx + l.vx * soon));
  const over = OVER[pairOf(i)] as number;
  // Reaching across under her chin the angle runs out and begins again: that is still "down".
  const want = Math.abs(steep) > 2.2 ? 1 : clamp((over - steep) / 0.16, -1, 1);
  const quick = (8 + Math.min(12, Math.abs(l.vx) + Math.abs(l.vy)) * 0.7) * dt;
  l.bulge += clamp(want - l.bulge, -quick, quick);
  const side = l.bulge < 0 ? -smooth(-l.bulge) : smooth(l.bulge);
  const nx = (-dy / d) * s * side;
  const ny = (dx / d) * s * side;
  // The last joint comes down on to the hold like a needle, and gives as it takes the weight.
  const hook = (0.5 + l.give.at * 0.5) * (1 - claw * 0.7);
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
  const off = f * Math.sqrt(1 - cos * cos) * (side < 0 && pairOf(i) === 0 ? 1.05 : THROW[pairOf(i)] as number) * (0.4 + 0.6 * Math.min(1, d / (max * 0.75))) * side;
  const kx = (dx / d) * along - (dy / d) * s * off;
  // Never across the middle of her.
  settle(l, s * Math.max(0.35, kx * s), (dy / d) * along + (dx / d) * s * off, dt);
}

/** Below a knee that has given way: straight down, swinging, and dragged behind whichever way she goes. `k` is how far it has dropped. */
export function hangShin(l: Leg, i: number, k: number, vy: number, t: number): void {
  const s = sideOf(i);
  const bones = bonesOf(i);
  const [kx, ky] = l.knee;
  const swing = s * 0.22 + 0.13 * Math.sin(t * 2.3 + i) - s * 0.03 * clamp(vy, -8, 8);
  const ax = kx + Math.sin(swing) * bones.tibia;
  const ay = ky - Math.cos(swing) * bones.tibia;
  l.ankle[0] += (ax - l.ankle[0]) * k;
  l.ankle[1] += (ay - l.ankle[1]) * k;
  l.x += (ax + s * 0.45 * bones.tarsus - l.x) * k;
  l.y += (ay - 0.85 * bones.tarsus - l.y) * k;
}

/** The fastest a knee can come round, in units a second. A foot can whip past the hip; a thigh cannot. */
const KNEE_SPEED = 62;

function settle(l: Leg, x: number, y: number, dt: number): void {
  const [kx, ky] = l.bent;
  const far = distance(x - kx, y - ky);
  const k = dt <= 0 ? 0 : far > KNEE_SPEED * dt ? (KNEE_SPEED * dt) / far : 1;
  l.bent[0] = kx + (x - kx) * k;
  l.bent[1] = ky + (y - ky) * k;
  l.knee[0] = l.hip[0] + l.bent[0];
  l.knee[1] = l.hip[1] + l.bent[1];
}
