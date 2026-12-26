/** The leg that follows you: which one it is, where it hangs, and what it does with you if you jump into it. */
import { clamp, clamp01, ease, lerp } from "../../../shared/math.ts";
import type { Sim } from "../../../sim/sim.ts";
import { ARENA, GUARD } from "../../../sim/tuning.ts";
import { covers, guarding } from "../../../sim/weaver/guard.ts";
import type { Goal } from "./gait.ts";
import type { Reach } from "./reach.ts";

const FRONT_FIRST: readonly (readonly number[])[] = [[0, 1, 2, 3], [4, 5, 6, 7]];

/** The foremost she has left on the side it is guarding; and if there is none on that side, one from the other has to reach across. */
export function guardLeg(sim: Sim): number {
  if (!guarding(sim)) return -1;
  const right = sim.guard.at > 0 ? 1 : 0;
  for (const side of [right, 1 - right]) for (const i of FRONT_FIRST[side] as readonly number[]) if ((sim.weaver.legHp[i] as number) > 0 && i !== sim.targetLeg) return i;
  return sim.targetLeg;
}

/** How near it is to being over your wall, 0 to 1. At 1 it is. */
export const closing = (sim: Sim): number => {
  const { side, state } = sim.larva;
  return state === "cling" && side !== 0 ? clamp01((sim.guard.at * side) / GUARD.COVERS) : 0;
};
/** How red it is: a throw from here, now, would go straight into it. */
export const guardClaw = (sim: Sim): number => (covers(sim, sim.larva.side) ? 1 : 0.4 * ease(closing(sim) * 2 - 1));

/** Out over the wall you are on, between you and her, with the claw turned down at you. */
export function guardGoal({ hip, sim, t, temper }: Reach): Goal {
  const { guard, larva } = sim;
  const out = Math.abs(guard.at);
  const over = ease(out / GUARD.COVERS);
  // It feels about for you on the way, and holds quite still once it has you.
  const feel = Math.sin(t * 5.2) * 0.45 * (1 - over);
  const near = clamp(larva.y + 3.1, hip[1] - 10.5, hip[1] - 2);
  // You jumped into it: down on to you, and round to the other side with you in it.
  const snatch = temper.snatch > 0.45 ? -2.6 * ease((1 - temper.snatch) * 6) : 0;
  return {
    kind: "free",
    x: Math.sign(guard.at || 1) * lerp(2.2, ARENA.HALF_WIDTH - 0.9, over),
    y: lerp(hip[1] - 5.6, near, over) + feel + snatch,
    rate: temper.snatch > 0 ? 34 : 15,
    damping: 0.72
  };
}
