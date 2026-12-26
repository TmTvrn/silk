/** How she carries her body in each thing she does: a little of the way back before she goes forward, and past it after. */
import { clamp, distance, ease } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import { CUT, SHAFT, WALTZ, WEAVER } from "../../sim/tuning.ts";
import { ringAngle, waltzBeat } from "../../sim/weaver/moves.ts";
import { buckling, failing, fallingOne, loomTime, upAgain } from "./legs/last.ts";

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
    case "dangles": {
      // Craning round to see you, one side and then the other; and at the last strand, not a breath.
      const { left } = sim.cut;
      const up = under(sim);
      const round = clamp((sim.larva.x - w.x) * 0.05, -0.42, 0.42);
      return left <= 0 ? bearing(0, up + 0.5, round * 0.4, 3, 0.8) : left === 1 ? bearing(0, up, 0.16, 3, 0.9) : bearing(0, up - 0.5 * w.flinch, round + 0.12 * Math.sin(t * 1.3), w.flinch > 0.4 ? 20 : 4, 0.5);
    }
    case "falls":
      // Nearer than the rules have her, so that you can see her face. Beside you on the wall, she keeps clear of you.
      return bearing(0, sim.larva.state === "cling" ? 2.4 : -3.3, 0.12 * Math.sin(t * 2.3), 5, 0.5);
    case "braced":
      return bearing(0.03 * failing(sim) * Math.sin(t * 43), 0.05 * Math.sin(t * 2.1) + 0.05 * failing(sim) * Math.sin(t * 36) - 1.1 * buckling(sim), (sim.last.notches % 2 ? 0.2 : -0.2) * buckling(sim), 13, 0.4);
    case "heaves":
      return bearing(0.04 * Math.sin(t * 43), 0.1 * Math.sin(t * 36), 0.07 * Math.sin(k * Math.PI * 2) + 0.02 * Math.sin(t * 39), 22, 0.6);
    case "leans": {
      // Over that way with all of it, and then not so far over.
      const down = 1 - upAgain(sim);
      return bearing(0.03 * Math.sin(t * 39), -1.5 * down * ease(modeTime * 6) + 0.06 * Math.sin(t * 31), sim.last.side * 0.34 * down, 16, 0.5);
    }
    case "works": {
      // Down with the beat, and across with the throw.
      const { from, since, sense } = loomTime(sim);
      if (!sense) return bearing(0, 0, 0.12 * Math.sin(t * 0.7), 3, 0.8);
      return bearing(0, -0.6 * Math.exp(-since * 7), -from * 0.15 * ease((since - 0.35) * 3) * (1 - ease((since - 1) * 2)), 13, 0.5);
    }
    case "reaches": {
      const one = fallingOne(sim);
      return one ? bearing(0, -1.1, clamp((one.x - w.x) * 0.12, -0.5, 0.5), 12, 0.6) : bearing(0, -0.4, 0, 6, 0.7);
    }
    case "stills":
      return bearing(0, -0.2, 0.1, 3, 0.9);
    case "basks":
      return bearing(0, 0.5 * w.flinch, 0.08 * Math.sin(t * 0.8), 4, 0.5);
    case "away":
      // Down her own line to see what is the matter with you; and back up it at once, as if she had never been.
      return isStooping(sim) ? bearing(0, STOOPS_TO - WEAVER.AWAY_Y, 0.07 * Math.sin(t * 0.9), 3.4, 0.9) : bearing(0, 0, 0, 5, 0.9);
    default:
      return bearing(0, 0, 0, 8, 0.6);
  }
}

/** How far down into the picture she comes to look at somebody who has not pulled for a while. She has stopped by then, so there is nothing for her to be in the way of. */
const STOOPS_TO = 13.8;
/** She is a landlady, and not a lift: she has stopped, and come to see. */
export const isStooping = ({ act, phase, shaft, weaver: w }: Sim): boolean =>
  act === "fight" && phase === "climb" && w.mode === "away" && shaft.idle > SHAFT.CARRIES + 0.15;

/** Over her, you would only be looking at the top of her. She is drawn far enough down for the place you are cutting to be clear of her, and at the end she is just under it. */
function under({ weaver: w }: Sim): number {
  const come = clamp((w.y - CUT.HER_Y) / (CUT.HER_TOP - CUT.HER_Y), 0, 1);
  return -2.7 - 3.6 * come;
}

/** Which way you are from her, as a unit across and a unit up. */
export function towardYou({ weaver: w, larva: l }: Sim): readonly [number, number] {
  const dx = l.x - w.x;
  const dy = l.y - w.y;
  const d = distance(dx, dy) || 1;
  return [dx / d, dy / d];
}
