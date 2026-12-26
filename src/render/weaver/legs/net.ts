/**
 * The silk her claws let down round you before they shut. It hangs exactly
 * where you will be caught, and nowhere else: a curtain down the middle, or one
 * along each wall.
 */
import { clamp01, ease, lerp } from "../../../shared/math.ts";
import type { Sim } from "../../../sim/sim.ts";
import { ARENA, EMBRACE } from "../../../sim/tuning.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, RED } from "../../palette.ts";
import type { Limb } from "../puppet/figure.ts";

/** How far below her it hangs, and how far apart its threads are. */
const HANGS = 19;
const APART = 1.25;
const ROWS = 9;
const EDGE = ARENA.HALF_WIDTH - 0.3;

const MIDDLE = [[EMBRACE.AT_WALL - ARENA.HALF_WIDTH, ARENA.HALF_WIDTH - EMBRACE.AT_WALL]] as const;
const WALLS = [[-EDGE, -EMBRACE.IN_MIDDLE], [EMBRACE.IN_MIDDLE, EDGE]] as const;

export function drawNet(s: ShapeBatch, sim: Sim, limbs: readonly Limb[], t: number): void {
  const { weaver: w, mind } = sim;
  const closing = w.mode === "embrace";
  if (!closing && w.mode !== "embraceWindup") return;
  const k = clamp01(w.modeTime / w.modeLength);
  // Let down as the ring slows, and drawn in all at once.
  const down = closing ? 1 : ease((k - 0.38) / 0.42);
  if (down <= 0) return;
  const drawn = closing ? ease(k * 1.3) : 0;
  const meant = closing ? 1 : ease((k - 0.6) * 4);
  const colour = mix3(BONE, RED, 0.25 + 0.65 * meant);
  const live = limbs.filter((_, i) => (w.legHp[i] as number) > 0);
  for (const [x0, x1] of mind.ringTo === 0 ? MIDDLE : WALLS) {
    const mid = (x0 + x1) / 2;
    const n = Math.max(3, Math.round((x1 - x0) / APART));
    const at = (i: number, v: number): readonly [number, number] => {
      const sway = 0.16 * Math.sin(t * 2.3 + i * 0.9 + v * 5) * v;
      const x = lerp(lerp(x0, x1, i / n), mid, drawn * 0.8 * Math.sin(Math.PI * clamp01(v * 0.9 + 0.1))) + sway;
      const top = nearest(live, x, w.y - 6);
      return [lerp(top[0], x, ease(v * 5)), lerp(top[1], w.y - 4 - HANGS * down, v)];
    };
    for (let i = 0; i <= n; i++) {
      for (let r = 0; r < ROWS; r++) {
        const [ax, ay] = at(i, r / ROWS);
        const [bx, by] = at(i, (r + 1) / ROWS);
        const edge = i === 0 || i === n ? 1.7 : 1;
        s.line(ax, ay, bx, by, 0.045 * edge, 0.045 * edge, colour, (0.34 + 0.4 * meant) * (1 - 0.35 * (r / ROWS)) * edge, 0.25 * meant);
        // And across, sagging, the way a net does.
        if (i === n || r === 0) continue;
        const [cx, cy] = at(i + 1, r / ROWS);
        s.line(ax, ay, cx, cy - 0.12, 0.035, 0.035, colour, 0.2 + 0.3 * meant, 0.2 * meant);
      }
    }
  }
}

/** The claw it hangs from. */
function nearest(limbs: readonly Limb[], x: number, y: number): readonly [number, number] {
  let best: readonly [number, number] = [x, y];
  let near = Infinity;
  for (const { foot: [fx, fy] } of limbs) {
    const d = Math.abs(fx - x) + 0.3 * Math.abs(fy - y);
    if (d >= near) continue;
    near = d;
    best = [fx, fy];
  }
  return best;
}
