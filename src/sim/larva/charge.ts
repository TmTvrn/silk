/** How much is in the line, in the steps that matter. Every picture, sound and word about it goes by these. */
import { LINE, SLIME, SOAR } from "../tuning.ts";

/** 0 loose: it throws you, and does her no harm. 1 taut: it hurts. 2 full: twice as much. 3 past full: three times. */
export type Charge = 0 | 1 | 2 | 3;

/** `power` is what is in the line (tension and overfill), or what was in it when you let go. */
export const chargeOf = (power: number): Charge => (power >= SLIME.OVERFULL ? 3 : power >= LINE.FULL ? 2 : power >= LINE.TAUT ? 1 : 0);
/** How fast you leave the wall on a climb. There is only a hop in a loose line; a full one gives a kick, and past full a bigger one. */
export function soarSpeed(power: number): number {
  const charge = chargeOf(power);
  if (charge === 0) return SOAR.HOP;
  return SOAR.SPEED + SOAR.SPEED_PER_TENSION * power + (charge === 3 ? SOAR.KICK_PAST : charge === 2 ? SOAR.KICK_FULL : 0);
}
