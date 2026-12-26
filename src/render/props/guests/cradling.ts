/** Where every cradle in a row has got to: the drawing and the puppets rock them alike, and the hole is where the game has it. */
import { clamp, clamp01, ease } from "../../../shared/math.ts";
import { GUESTS } from "../../../sim/tuning.ts";
import type { Cradles } from "../../../sim/types.ts";
import type { GuestMind } from "./mind.ts";

export const CRADLES = 8;
const { ASIDE, WIDE } = GUESTS.CRADLES;
/** As far out as one can hang without going through the wall. */
const WALL = 9.05;

/** Seconds since a hard throw woke them all, for as long as they stay awake. */
export const wokenBy = (m: GuestMind): number => (m.left > 0 ? 9 : m.since.bumped < 2.6 ? m.since.bumped : 0);

export interface Rocking {
  x: number;
  /** Above the middle of the row, and how far behind it. */
  y: number;
  back: number;
  turn: number;
  size: number;
}
export function cradleAt(g: Cradles, m: GuestMind, i: number): Rocking {
  const wide = (g.x1 - g.x0) / CRADLES;
  const size = wide / 2.5;
  const home = g.x0 + (i + 0.5) * wide;
  const { clock: t, since } = m;
  const rocked = Math.exp(-since.acts * 1.6) * (since.acts > ASIDE - 0.15 ? 1 : 0) + Math.exp(-since.bumped * 1.8);
  let turn = 0.05 * Math.sin(t * 1.5 + i * 0.8) + 0.3 * rocked * Math.sin(t * 9 + i * 1.3);
  let x = home + 0.05 * Math.sin(t * 1.5 + i * 0.8 + 1);
  let y = 0.04 * Math.sin(t * 1.9 + i * 2.1);
  let back = 0;
  if (g.aside > 0) {
    // Out in a blink, and home again as it closes.
    const open = ease((ASIDE - g.aside) / 0.09) * ease(g.aside / 0.14);
    const d = home - g.at;
    const dir = d < 0 ? -1 : 1;
    const short = Math.max(0, WIDE + 1.2 * size - Math.abs(d));
    const to = clamp(home + dir * short, -WALL, WALL);
    // What will not fit beside the hole goes up the wall, on end.
    const over = Math.abs(home + dir * short - to);
    x += (to - home) * open;
    y += (short * 0.42 + over * 0.55) * open;
    turn += dir * (short * 0.17 + Math.min(0.9, over * 0.35)) * open + 0.1 * Math.sin(t * 13 + i) * open * (short > 0 ? 1 : 0.4);
    back = -short * 0.3 * open;
  }
  if (m.left > 0) {
    // All of them down at once, and nobody the worse for it.
    y += (2 + i % 3) * m.left - 17 * m.left * m.left;
    turn += (i % 2 ? 1 : -1) * (1.5 + (i % 3)) * m.left;
  }
  return { x, y, back, turn, size: size * (m.left > 0 ? 1 - clamp01((m.left - 1) * 3) : 1) };
}
