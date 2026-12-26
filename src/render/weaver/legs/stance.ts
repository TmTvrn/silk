/** How she stands. It is the same creature on every floor, with fewer legs and less of an air about her. */
import type { Goal } from "./gait.ts";
import type { Reach } from "./reach.ts";
import { hold, rope } from "./reach.ts";

type Foot = readonly [out: number, up: number];
/** The three bracing pairs, front to back, as offsets from the hip: the left foot, then the right. */
type Stance = readonly [readonly [Foot, Foot], readonly [Foot, Foot], readonly [Foot, Foot]];

const even = (out: number, up: number): readonly [Foot, Foot] => [[out, up], [out, up]];

/**
 * Seen from above a spider's legs fan: two pairs go on ahead of her, toward you,
 * and two go back. So no thigh ever lies along another.
 */
const STANCES: readonly Stance[] = [
  // Lobby: the hostess. Everything on display.
  [even(4.4, -7.6), even(8.1, -3.4), even(4.7, 7.2)],
  // Linen: neat, elbows in.
  [even(3.5, -7.9), even(7.8, -3), even(4, 7.6)],
  // Kitchens: rolled up her sleeves.
  [[[6.2, -5.4], [5, -6.8]], even(8, -3), even(5.6, 6.4)],
  // Ballroom: one toe pointed.
  [[[2.9, -8.8], [6.6, -5]], even(8, -3), even(4.2, 7.4)],
  // Winter Garden: two to brace with where there were six, so they go out wide.
  [[[6.6, -4.4], [7.2, -5]], even(8, -3), even(5, 6.6)],
  // Cellar: one under her that she cannot use, and the other on the wall.
  [[[5.4, -4.6], [6.6, -5]], even(8, -3), even(5.4, 6)],
  // Nursery: one, and careful where she puts it.
  [even(6.2, -5.6), even(8, -3), even(5, 6.6)]
];

/** How far up her line the last pair reaches: farther as there is less to help it. */
const REACHES_UP = [1.55, 1.55, 1.6, 1.7, 2, 2.1, 2.2, 2.7, 2.9] as const;

export function stand(r: Reach): Goal {
  const { floor } = r.sim;
  if (r.pair === 3) return rope((REACHES_UP[floor] ?? 2) + (r.side > 0 ? 0.35 : 0));
  const feet = (STANCES[Math.min(floor, STANCES.length - 1)] as Stance)[r.pair] as readonly [Foot, Foot];
  const [out, up] = feet[r.side < 0 ? 0 : 1];
  return hold(r, out, up);
}
