/** How much is in the line, in the steps that matter. Every picture, sound and word about it goes by these. */
import { LINE, SLIME } from "../tuning.ts";

/** 0 loose: it throws you, and does her no harm. 1 taut: it hurts. 2 full: twice as much. 3 past full: three times. */
export type Charge = 0 | 1 | 2 | 3;

/** `power` is what is in the line (tension and overfill), or what was in it when you let go. */
export const chargeOf = (power: number): Charge => (power >= SLIME.OVERFULL ? 3 : power >= LINE.FULL ? 2 : power >= LINE.TAUT ? 1 : 0);
