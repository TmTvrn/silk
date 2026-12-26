/**
 * What her legs do when she has stopped fighting you. None of it is a weapon:
 *
 *   dangles  hand over hand up her own line after you, and the one arm she has left held up to you
 *   falls    spread out like a cloth in the wind, but for that arm, which is always just over you
 *   braced   a foot locked on either wall, and the lift on her back
 *   heaves   first one of them lets go to find a better place, and then the other
 *   leans    one of them has gone from under her, and feels about for the wall while you have that side
 *   works    beat, throw, catch: the loom does not wait for anybody
 *   reaches  everything she has, after the one she dropped
 *   stills   both hands down
 *   basks    one foot on her line, and that is all that is holding anybody up
 */
import { clamp, ease, lerp } from "../../../shared/math.ts";
import type { Sim } from "../../../sim/sim.ts";
import { LOOMING, TRUCE } from "../../../sim/tuning.ts";
import { beatLength } from "../../../sim/weaver/last.ts";
import type { Goal } from "./gait.ts";
import type { Reach } from "./reach.ts";
import { free, hold, rope } from "./reach.ts";

/** A foot in the air, at this place in the shaft. */
const at = (x: number, y: number, rate: number, damping = 0.7): Goal => ({ kind: "free", x, y, rate, damping });

export function dangles(r: Reach): Goal | null {
  const { hip, posture, sim: { cut, larva: l, weaver: w }, side, t } = r;
  const gone = cut.left <= 0;
  if (r.pair === 3) return gone ? free(r, 4.6, 6.4 + 0.5 * Math.sin(t * 9 + side), 16, 0.4) : rope(side > 0 ? 3.1 : 1.8);
  // There is nothing under her, and there you are.
  if (gone) return at(l.x, l.y - 1, 9 + 6 * w.modeTime, 0.8);
  const near = ease(cut.near * 1.25);
  // With one strand left she does not so much as move a finger.
  const still = cut.left === 1 ? 0 : 1;
  const grope = still * Math.sin(t * 2.3) * 0.5;
  return at(
    lerp(hip[0] + side * 4.4, lerp(posture.x, l.x, 0.45) + side * 1.4, near) + grope + side * 2.2 * w.flinch,
    lerp(hip[1] + 2.6, Math.min(l.y - 1.6, hip[1] + 9.4), near) + grope * 0.6 - 2 * w.flinch, w.flinch > 0.4 ? 22 : 6 + 5 * near, 0.6
  );
}

export function falls(r: Reach): Goal | null {
  const { sim: { larva: l }, side, t } = r;
  if (r.pair !== 0) return free(r, 8 + 0.5 * Math.sin(t * 11 + side), 4.2 + 0.7 * Math.sin(t * 8.3 + side * 2), 14, 0.4);
  // Open, a hand's breadth over you, wherever you go. She is nearly there. She is always nearly there.
  const grasp = Math.max(0, Math.sin(t * 2.7));
  return at(l.x + side * (0.5 + 0.5 * grasp), l.y + 1.7 + 0.8 * grasp, 9, 0.6);
}

/** How much of it is still going through her, since the last notch: 1 to 0. */
export const buckling = ({ last }: Sim): number => last.notches < TRUCE.NOTCHES ? Math.exp(-last.since * 3) : 0;

/** Up against either wall and a little over her, with the knees under what they are holding up. */
const PROP = { OUT: 8.9, UP: 3.4 } as const;

/** She is about to lose it: 0, and then up to 1 as she does. It shows before it happens, so that you can keep hold of what you have. */
export function failing({ weaver: w }: Sim): number {
  if (w.mode === "heaves") return 1;
  return w.mode === "braced" ? ease(1 - (w.modeLength - w.modeTime) / FAILS) : 0;
}
const FAILS = 0.5;

export function braced(r: Reach): Goal | null {
  // A notch, and one knee goes from under her, and she has it back before you can have seen.
  const { notches, since } = r.sim.last;
  const buckles = buckling(r.sim) * (r.side === (notches % 2 ? 1 : -1) ? 1 : 0.2);
  if (r.pair === 3) return buckles > 0.3 ? free(r, PROP.OUT - 1.4, PROP.UP - 2.6 * buckles + 0.2 * Math.sin(since * 50), 24, 0.55) : hold(r, PROP.OUT, PROP.UP + 0.22 * failing(r.sim) * Math.sin(r.t * 39 + r.side), 9);
  // Not needed for this. It hangs down by you, and it is you who have to take it.
  return free(r, 3.2, -5.6 + 0.12 * Math.sin(r.t * 2.1), 7, 0.7);
}
export function heaves(r: Reach): Goal | null {
  const { k, side, t } = r;
  if (r.pair !== 3) return free(r, 5.4 + 0.2 * Math.sin(t * 41), 0.6 + 0.25 * Math.sin(t * 37), 18, 0.6);
  // One of them, and then the other, and never both.
  const mine = side < 0 ? k > 0.08 && k < 0.42 : k > 0.5 && k < 0.86;
  return mine ? free(r, 7.4, PROP.UP + 1.6 + 0.3 * Math.sin(t * 34), 26, 0.6) : hold(r, PROP.OUT, PROP.UP + (side < 0 ? 0.8 : -0.4), 9);
}

/** How much of the side that has gone is up again, 0 to 1. */
export const upAgain = ({ last }: Sim): number => clamp(last.taken / TRUCE.TAKES, 0, 1);

export function leans(r: Reach): Goal | null {
  const { side, sim, t } = r;
  if (r.pair !== 3) return free(r, 4.2, -2.4 + 0.2 * Math.sin(t * 23), 14, 0.6);
  if (side !== sim.last.side) return hold(r, PROP.OUT, PROP.UP + 0.3 * Math.sin(t * 41), 9);
  // It goes all at once, and comes back a scrape at a time, as far up as the two of you have got it.
  const up = upAgain(sim);
  const scrapes = Math.max(0, Math.sin(t * 9));
  return free(r, 7.6 + 0.5 * scrapes, lerp(-4.2, PROP.UP - 0.6, up) + 1.3 * scrapes * (1 - up), 20, 0.55);
}

/** A long time ago. */
const LONG_SINCE = 9;
/** What the loom has come to: seconds since the last beat and until the next, and since the shuttle went (less than 0 until it does), the side the shuttle goes from, and whether there is still anything to weave. */
export function loomTime(sim: Sim): { since: number; thrown: number; left: number; from: -1 | 1; sense: boolean } {
  const { last, patience, plan } = sim;
  const wire = LOOMING.WIRE * patience;
  // When she has only just sat down to it there has been no beat, and there is nothing in her hand.
  const since = last.since < wire + 0.4 && sim.shuttles.length === 0 ? LONG_SINCE : last.since;
  return { since, thrown: since - wire, left: Math.max(0, beatLength(sim) - last.since), from: last.beat % 2 ? -1 : 1, sense: last.dropped < plan.also.length };
}

export function works(r: Reach): Goal | null {
  if (r.pair !== 3) return null;
  const { side, sim, t } = r;
  const { from, left, sense, since, thrown } = loomTime(sim);
  // With nobody on it any more her hands go on, but they are not doing anything.
  if (!sense) return free(r, 5.4 + 1.6 * Math.sin(t * 1.1 + side * 2), 2.6 + 1.5 * Math.sin(t * 1.7 + side), 6, 0.6);
  // Up together, and down.
  if (left < 0.42) return free(r, 5, lerp(3.4, 7.4, ease((0.42 - left) * 3.6)), 17, 0.7);
  if (since < 0.24) return free(r, 5.6, 1, 44, 0.75);
  const thrower = side === from;
  if (thrown < 0) return thrower ? free(r, 8.6, -0.6 - 1.2 * ease((since - 0.3) * 3), 15, 0.6) : free(r, 6, 2.2, 11, 0.7);
  if (thrown < 0.34) return thrower ? free(r, 1.6, 1.8, 34, 0.55) : free(r, 8.8, -0.4, 16, 0.6);
  // Tucking the ends in, a stitch at a time, first with one and then with the other.
  const pick = Math.sin(t * 7.4 + (side > 0 ? Math.PI : 0));
  return free(r, 5 + 0.9 * pick, 3.2 + 1.1 * Math.max(0, pick), 19, 0.7);
}

export function reaches(r: Reach): Goal | null {
  if (r.pair !== 3) return null;
  const one = fallingOne(r.sim);
  if (!one) return works(r);
  // One of them a little ahead of the other, and both of them a little behind.
  const ahead = Math.sign(one.x - r.posture.x) === r.side ? 0 : 1.6;
  return at(one.x + r.side * 1.3, one.y + 1 + ahead + 0.3 * Math.sin(r.t * 19 + r.side), 17, 0.6);
}
/** Whoever has come off the loom and is on the way down. */
export const fallingOne = (sim: Sim): { x: number; y: number } | null => sim.cocoons.find((c) => c.id === sim.last.falling) ?? null;

export const stills = (r: Reach): Goal | null => r.pair === 3 ? free(r, 6.6, -1.6 - 1.2 * ease(r.sim.weaver.modeTime * 0.7), 5, 0.9) : null;

/** One foot on her line, a long way up, and she turns under it. Knocked, she takes hold lower down as well as she can. */
export const basks = (r: Reach): Goal | null => rope(r.sim.weaver.flinch > 0.2 ? 1.8 : 3.2, true);
