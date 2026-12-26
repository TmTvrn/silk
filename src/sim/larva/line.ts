/** The line while you hold on: how it fills, how it resists, and how long it lasts. */
import { approach, clamp, clamp01, damp } from "../../shared/math.ts";
import type { Sim } from "../sim.ts";
import { LINE, SLIME, WIND } from "../tuning.ts";
import type { Larva } from "../types.ts";
import { takingWeight } from "../weaver/last.ts";
import { isSlack } from "../weaver/moves.ts";
import { type Charge, chargeOf } from "./charge.ts";

/** How far it gives before it is full: further when there is more of it. */
export const stretchOf = (sim: Sim): number => (sim.phase === "climb" ? LINE.LONG_STRETCH : LINE.STRETCH);

/** How fast you go down a wall, screen and all: quickly at first, and less and less as the silk resists. */
export const givingWay = (l: Larva): number => LINE.PULL * (1 - LINE.RESIST * clamp01(l.tension));

export function fillLine(sim: Sim, glued: boolean, dt: number): void {
  const { larva: l, mouth } = sim;
  const stretch = stretchOf(sim);
  if (sim.reeling) l.sunk = approach(l.sunk, 0, WIND.WALL_SPEED * dt);
  const length = Math.hypot(mouth.x - l.x, mouth.y - l.y) + l.sunk;
  l.gripLength = Math.min(l.gripLength, length);
  if (sim.reeling) spend(l, length, stretch, dt);
  else if (!sim.exposed) l.forced = Math.max(0, l.forced - dt * 1.6);
  // Limp: it is as long as it needs to be, wherever you are.
  if (isSlack(sim)) {
    l.gripLength = length;
    l.forced = 0;
  }
  const pull = (length - l.gripLength) / stretch;
  l.tension += (clamp(Math.max(l.forced, pull), 0, 1) - l.tension) * damp(14, dt);
  if (glued) l.overfill = Math.max(l.overfill, clamp(pull - 1, 0, SLIME.MAX_OVERFILL));
}

/** Rolling yourself up it uses up what is in it, so nobody can sit at full that way. */
function spend(l: Larva, length: number, stretch: number, dt: number): void {
  const step = WIND.SPEND * dt;
  l.gripLength = Math.min(length, Math.max(l.gripLength, length - stretch) + stretch * step);
  l.forced = approach(l.forced, 0, step * 2);
  l.overfill = approach(l.overfill, 0, step);
}

/** You can only hold a full line for so long. Returns true if it has just been too long. */
export function wear(sim: Sim, glued: boolean, dt: number): boolean {
  const { larva: l } = sim;
  const clear = l.instar >= 3;
  const active = sim.act === "fight" && sim.phase !== "rest" && sim.weaver.mode !== "enter";
  // While she is hauling on the line you cannot lose your grip, nor while the two of you have the lift on it.
  const wearing = active && l.tension >= LINE.FULL && sim.weaver.mode !== "yankWindup" && !takingWeight(sim) && !glued && !sim.reeling;
  // Measure wear in ordinary grip seconds so the warning and the bots share one clock.
  if (wearing) l.strainTime += dt * (clear ? LINE.GRIP_TIME / LINE.CLEAR_TIME : 1);
  else l.strainTime = Math.max(0, l.strainTime - dt * (l.tension >= LINE.TAUT ? 0.7 : 1.8));
  if (!glued) {
    const bonus = (clear ? SLIME.MAX_OVERFILL : LINE.EXTRA_POWER) * Math.min(1, l.strainTime / LINE.GRIP_TIME);
    // Keep the extra stretch earned by tearing free of slime through the release.
    l.overfill = Math.max(sim.reeling ? 0 : bonus, l.overfill - dt * 0.35);
  }
  return wearing && l.strainTime + 1e-9 >= LINE.GRIP_TIME;
}

const SAID = ["taut", "full", "over"] as const;
/** How far it must fall below a step before that step can be said again. */
const SETTLED = 0.05;

/** Each step it reaches is said once, and in order, even if a jolt takes it up two at a time. */
export function announce(sim: Sim): void {
  const { larva: l, control } = sim;
  const power = l.tension + l.overfill;
  const charge = chargeOf(power);
  for (let n = control.charge; n < charge; n++) sim.emit({ type: SAID[n as 0 | 1 | 2] });
  // Wavering about a step is not reaching it twice.
  control.charge = Math.max(charge, Math.min(control.charge, chargeOf(power + SETTLED))) as Charge;
}
