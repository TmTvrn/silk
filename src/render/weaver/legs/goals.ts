/** What each leg is trying to do, by what she is doing. Anything not listed here, it holds on. */
import { ease } from "../../../shared/math.ts";
import type { Sim } from "../../../sim/sim.ts";
import type { WeaverMode } from "../../../sim/types.ts";
import { isLast } from "../../../sim/weaver/last.ts";
import { isArm, pairOf } from "../anatomy.ts";
import { perched } from "../manners.ts";
import type { Temper } from "../temper.ts";
import { embrace, embraceWindup, slack, slackWindup, swallow, waltz } from "./figures.ts";
import type { Goal } from "./gait.ts";
import { guardClaw, guardGoal, guardLeg } from "./guard.ts";
import { basks, braced, dangles, falls, heaves, leans, reaches, stills, works } from "./last.ts";
import { bitten, climbBack, drop, dropWindup, dropped, rake, reel, spit, spitWindup, stagger, weave, weaveWindup, yank, yankWindup } from "./menace.ts";
import type { Reach } from "./reach.ts";
import { free, rope } from "./reach.ts";
import { stand } from "./stance.ts";

export function goalOf(r: Reach): Goal {
  if (r.temper.rake > 0 && r.arm) return rake(r);
  // Snatched away from whatever it was that bit it, and put back when she has looked at it: unless she is about to hurt you, and then nothing stops her.
  if (r.sting > 0.5 && r.pair === 0 && isLast(r.sim)) return free(r, 4.4, 1.4, 24, 0.5);
  if (r.sting > 0.5 && !isLast(r.sim) && !r.sim.windingUp && !r.sim.clawing && r.sim.weaver.mode !== "drop") return free(r, 3.1, r.pair < 2 ? -1.6 : 3.4, 24, 0.5);
  if (r.i === guardLeg(r.sim)) return guardGoal(r);
  return GOALS[r.sim.weaver.mode]?.(r) ?? stand(r);
}

/** Folded round herself like the fingers of a shut hand. */
const curled = (r: Reach): Goal => ({
  kind: "free", x: r.posture.x + r.side * (0.35 + r.pair * 0.13 + twitch(r)), y: r.posture.y - 2.9 + r.pair * 0.5, rate: 11, damping: 0.8
});
/** Dreaming. */
const twitch = ({ i, t }: Reach): number => Math.pow(Math.max(0, Math.sin(t * 0.83 + i * 2.4)), 40) * 0.5 * Math.sin(t * 24);

const GOALS: { readonly [M in WeaverMode]?: (r: Reach) => Goal | null } = {
  sleep: curled,
  wake(r) {
    // One at a time, from the front, each with a good stretch first.
    const from = 0.12 + r.pair * 0.2 + (r.side > 0 ? 0.1 : 0);
    const { modeTime: t } = r.sim.weaver;
    if (t < from) return curled(r);
    return t < from + 0.34 ? free(r, 5 + r.pair, -6 + r.pair * 3.6, 12, 0.6) : null;
  },
  perch: (r) => r.temper.manner?.legs(r, r.temper.mannerTime) ?? perched(r),
  enter(r) {
    // Down her own line hand over hand, feeling below for the walls, and then she has them.
    if (r.k > 0.42 + r.pair * 0.07) return null;
    if (r.pair === 3) return rope(2.4);
    return free(r, 3.6 + r.pair * 1.2 + 0.5 * Math.sin(r.t * 7 + r.i * 1.7), [-6.6, -3, 2][r.pair] as number + 0.6 * Math.sin(r.t * 5.3 + r.i), 13, 0.6);
  },

  spitWindup, spit, dropWindup, drop, dropped, climbBack, yankWindup, yank, reel, stagger, bitten, weaveWindup, weave,
  slackWindup, slack, waltz, embraceWindup, embrace, swallow,
  braced, heaves, leans, works, reaches, stills, basks, dangles, falls
};

/** How much of a weapon the end of this leg is, 0 to 1. */
export function clawOf(sim: Sim, temper: Temper, i: number): number {
  const { mode, legHp } = sim.weaver;
  const arm = isArm(legHp, i);
  if (temper.rake > 0) return arm ? ease(temper.rake * 3) : 0;
  if (mode === "dropWindup" || mode === "drop") return arm ? temper.menace : 0;
  if (mode === "embraceWindup" || mode === "embrace") return 0.55 * temper.menace;
  if (!sim.clawing && i === guardLeg(sim)) return guardClaw(sim);
  return sim.clawing && (arm || pairOf(i) === 1) ? temper.menace : 0;
}
