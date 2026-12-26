/** How she carries her body in each thing she does: a little of the way back before she goes forward, and past it after. */
import { distance, ease } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import { WALTZ } from "../../sim/tuning.ts";
import { ringAngle, waltzBeat } from "../../sim/weaver/moves.ts";

/** Off from where the simulation has her. Never far: what you see is what you can hit. */
export interface Bearing {
  /** Away from you is negative, toward you positive, in units along the line between you. */
  toward: number;
  up: number;
  roll: number;
  /** How quick she is to take it up, and how soon she is still. */
  rate: number;
  damping: number;
}

const REST: Bearing = { toward: 0, up: 0, roll: 0, rate: 9, damping: 0.6 };
const out: Bearing = { ...REST };
const bearing = (toward: number, up: number, roll: number, rate: number, damping: number): Bearing => Object.assign(out, { toward, up, roll, rate, damping });

export function bearingOf(sim: Sim, t: number): Bearing {
  const { weaver: w, mind } = sim;
  const { modeTime } = w;
  const k = w.modeLength > 0 ? modeTime / w.modeLength : 0;
  switch (w.mode) {
    case "spitWindup":
      // Drawn back like a bow.
      return bearing(-0.55 * ease(k * 2.2), 0.1, 0, 12, 0.7);
    case "spit":
      return modeTime < 0.1 ? bearing(0.85, 0, 0, 34, 0.55) : bearing(0, 0, 0, 10, 0.4);
    case "dropWindup":
      return bearing(0, 0.3 * ease((k - 0.55) * 4), 0, 13, 0.7);
    case "dropped":
      return modeTime < 0.09 ? bearing(0, -0.75, 0, 40, 0.6) : bearing(0, -0.3 + 0.09 * Math.sin(t * 5.4), 0.05 * Math.sin(t * 1.9), 11, 0.32);
    case "yankWindup":
      // Leans in to take hold of it, and then right back against it.
      return k < 0.2 ? bearing(0.5, 0, 0, 15, 0.7) : bearing(-0.35 - 0.35 * ease((k - 0.55) * 3), 0.1, 0, 9, 0.7);
    case "yank":
      return bearing(-0.8, 0.2, 0, 26, 0.45);
    case "reel":
      return bearing(-0.12 - 0.3 * Math.max(0, Math.sin(modeTime * Math.PI * 2.5)), 0, 0.05 * Math.sin(modeTime * Math.PI * 2.5), 12, 0.6);
    case "weaveWindup":
      return bearing(0, 0.1, -mind.weaveFrom * 0.26, 11, 0.7);
    case "weave":
      return bearing(0, 0, mind.weaveFrom * 0.12, 13, 0.35);
    case "slackWindup":
      return bearing(0.25 * Math.sin(k * Math.PI * 5), 0.15, 0.08 * Math.sin(k * Math.PI * 5), 16, 0.7);
    case "slack":
      return bearing(-0.5, 0.3, 0, 10, 0.6);
    case "waltz": {
      // Up on the toes for one and two, and down into the third with a swing.
      const { n, t: into } = waltzBeat(sim);
      return bearing(0, n === 2 ? -0.35 : 0.35 * Math.sin((Math.PI * into) / WALTZ.BEAT), mind.weaveFrom * ([-0.12, 0.12, -0.34][n] as number), 15, 0.6);
    }
    case "embraceWindup":
      return bearing(0.2, 0.2 * k, 0.06 * Math.sin(ringAngle(sim) * 2), 10, 0.7);
    case "embrace":
      return bearing(0.8, -0.3, 0, 36, 0.6);
    case "swallow":
      return bearing(-0.3, 0.2 + 0.12 * k * Math.sin(modeTime * 44), 0.1 * k * Math.sin(modeTime * 31), 24, 0.5);
    case "stagger":
      return bearing(0, -0.25, 0.22 * Math.sin(modeTime * 4.2) * (1 - k * 0.7), 7, 0.4);
    default:
      return bearing(0, 0, 0, 8, 0.6);
  }
}

/** Which way you are from her, as a unit across and a unit up. */
export function towardYou({ weaver: w, larva: l }: Sim): readonly [number, number] {
  const dx = l.x - w.x;
  const dy = l.y - w.y;
  const d = distance(dx, dy) || 1;
  return [dx / d, dy / d];
}
