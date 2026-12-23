/** A foot with nothing under it: how it swings, how far it can go, and where she keeps it. */
import { clamp } from "../../../shared/math.ts";
import { ARENA } from "../../../sim/tuning.ts";
import { pairOf, sideOf } from "../anatomy.ts";
import { pull } from "../spring.ts";
import { angleOf } from "./footing.ts";
import type { Leg } from "./leg.ts";
import { reachOf, spanOf } from "./leg.ts";

const WALL = ARENA.HALF_WIDTH - 0.02;

/** Keeps a foot no farther off than the leg is long. */
export function tether(l: Leg, i: number): void {
  const most = reachOf(i) * 0.985;
  const d = spanOf(l);
  if (d <= most) return;
  l.x = l.hip[0] + ((l.x - l.hip[0]) * most) / d;
  l.y = l.hip[1] + ((l.y - l.hip[1]) * most) / d;
}

/** From above her to below her, or back, a foot goes round by the outside. */
function roundabout(l: Leg, i: number, x: number, y: number): readonly [number, number] {
  const s = sideOf(i);
  const [hx, hy] = l.hip;
  const from = angleOf(s, l.x - hx, l.y - hy);
  const to = angleOf(s, x - hx, y - hy);
  if (from * to > 0 || Math.abs(from) < 0.3 || Math.abs(to - from) < 1.5) return [x, y];
  const far = reachOf(i) * 0.66;
  return [hx + s * far, hy + Math.sign(to) * far * 0.35];
}

/** A foot in the air travels with her, and finds its place on a spring. */
export function drift(l: Leg, i: number, x: number, y: number, rate: number, damping: number, moved: { x: number; y: number }, dt: number): void {
  const [tx, ty] = roundabout(l, i, x, y);
  const across = { x: l.x + moved.x, v: l.vx };
  const along = { x: l.y + moved.y, v: l.vy };
  l.x = clamp(pull(across, tx, rate, damping, dt), -WALL, WALL);
  l.y = pull(along, ty, rate, damping, dt);
  l.vx = across.v;
  l.vy = along.v;
  l.state = "free";
  l.rope = false;
  l.load += (0 - l.load) * Math.min(1, dt * 12);
  pull(l.give, 0, 16, 0.6, dt);
  tether(l, i);
}

/** With nothing to hold she keeps it folded by her, ready. */
const TUCK = [[2.9, -3.4], [3.9, -0.8], [3.2, 3], [2.2, 5]] as const;
export function tuck(l: Leg, i: number, moved: { x: number; y: number }, dt: number): void {
  const [out, along] = TUCK[pairOf(i)] as readonly [number, number];
  drift(l, i, l.hip[0] + sideOf(i) * out, l.hip[1] + along, 13, 0.7, moved, dt);
}
