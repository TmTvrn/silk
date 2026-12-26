/**
 * What her legs do in the moves that belong to one floor each:
 *
 *   slack    armfuls of your line hauled in, and then both arms thrown up: there, have it all
 *   waltz    one arm, the other arm, and then both flung wide and nothing under her
 *   embrace  a ring of claws round you, turning, and silk let down from it wherever it will shut (net.ts)
 *   swallow  both hands to her mouth
 */
import { ease, lerp } from "../../../shared/math.ts";
import { ringAngle, waltzBeat } from "../../../sim/weaver/moves.ts";
import type { Goal } from "./gait.ts";
import type { Reach } from "./reach.ts";
import { free, hold, rope } from "./reach.ts";

export function slackWindup(r: Reach): Goal | null {
  if (!r.arm) return r.pair === 1 ? hold(r, 7.6, 0.6, 5) : null;
  // Down for some, up with it; down for some more, up with that.
  const v = Math.sin(r.k * Math.PI * 5 + (r.side > 0 ? Math.PI : 0));
  return { kind: "free", x: r.palm.x + r.side * (1.2 + 1.4 * Math.max(0, v)), y: r.palm.y + v * 4.2 - 0.6, rate: 28, damping: 0.75 };
}
/** There. All the line you like. */
export function slack(r: Reach): Goal | null {
  if (!r.arm) return null;
  const wave = 0.4 * Math.sin(r.t * 7 + r.side);
  return free(r, 6.4 + wave, 5.6 + 0.5 * Math.sin(r.t * 5), r.sim.weaver.modeTime < 0.2 ? 30 : 12, 0.5);
}

export function waltz(r: Reach): Goal | null {
  const { n, t } = waltzBeat(r.sim);
  const lift = ease(t * 6);
  if (r.arm) {
    if (n === 2) return free(r, lerp(5, 8, lift), lerp(2, 6.8, lift), 26, 0.5);
    const hers = (r.side < 0) === (n === 0);
    // The one arm goes up, and the other goes round you: that is the way to hold somebody.
    return hers ? free(r, 6.2, 5.8 * lift, 20, 0.6) : free(r, 3.2, -4.2, 16, 0.6);
  }
  if (n !== 2) return null;
  // On three there is not a foot of her on the wall.
  return r.pair === 3 ? rope(2.6 + (r.side > 0 ? 0.6 : 0)) : free(r, 7.2, r.pair === 1 ? 3 : 5, 20, 0.5);
}

/** Where on the ring each foot goes, in eighths of a turn from the right-hand wall. */
const SLOT: readonly number[] = [2.5, 3.5, -3.5, -2.5, 1.5, 0.5, -0.5, -1.5];
const RING = { WIDE: 8.8, TALL: 5.4, UNDER: 5.2 } as const;

/** One foot of the ring, `shut` of the way closed. */
function onRing({ i, sim }: Reach, shut: number, rate: number): Goal {
  const a = (SLOT[i] as number) * (Math.PI / 4) + ringAngle(sim);
  const { mind: { ringTo }, weaver: w } = sim;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  // Shut across the middle, or shut on the walls.
  const [cx, cy] = ringTo === 0 ? [cos * 5.6, sin * 0.9] : [Math.sign(cos) * 9.2, sin * 5];
  return { kind: "free", x: lerp(cos * RING.WIDE, cx, shut), y: w.y - RING.UNDER + lerp(sin * RING.TALL, cy, shut), rate, damping: 0.8 };
}
export const embraceWindup = (r: Reach): Goal => onRing(r, 0, 12 + 14 * r.k);
export const embrace = (r: Reach): Goal => onRing(r, ease(r.k * 1.4), 44);

/** Excuse me. */
export function swallow(r: Reach): Goal | null {
  if (!r.arm) return r.pair === 1 ? hold(r, 7.8 + 0.4 * Math.sin(r.t * 30), 1, 5) : null;
  const jolt = Math.sin(r.t * 38 + r.i) * 0.35 * r.k;
  return { kind: "free", x: r.palm.x + r.side * (0.9 + jolt), y: r.palm.y - 0.3 + jolt, rate: 30, damping: 0.7 };
}
