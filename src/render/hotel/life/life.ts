import { wrap } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { Mood } from "../../engine/mood.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { PieceName } from "../painted/pictures.ts";

/**
 * What still moves in the Hotel Mori when nobody is looking. Every floor has two
 * or three small habits of its own, drawn as shapes on the depth they belong to:
 * on the back wall, in the room through the doors, or hung in the shaft itself.
 *
 * All of it is slow, dim, and out of the way of the fight; most of it does nothing
 * for a while and then does something. None of it keeps any memory: each is a
 * function of the time, so there is nothing to reset and nothing to go wrong.
 */
/** Where a loose piece is, by its middle; how far round; how many times its own size; and how much light there is where it hangs. */
export interface Placed {
  x: number;
  y: number;
  angle?: number;
  size?: number;
  light?: number;
}
export interface Moment {
  s: ShapeBatch;
  t: number;
  /** 1, or a good deal less for anyone who asked for less motion. */
  calm: number;
  /** The light there is now, and how strong the lamps are. */
  mood: Mood;
  /** Who has been let out so far. */
  freed: readonly number[];
  /** How far the lights are out, and how hard somebody is listening, 0 to 1. */
  night: number;
  hark: number;
  /** How much she is here, and at it, 0 to 1. Nobody is to be looked at instead of her. */
  duel: number;
  /** Puts a finished piece somewhere, behind whatever is drawn next. Until it has come, `drawn` stands in for it. */
  piece: (which: PieceName, at: Placed, drawn: () => void) => void;
}

export interface Life {
  /** On one storey of back wall. `top` is the height of its ledge, `f` which of the three painted ones it is, `id` which of all of them. */
  wall?: (m: Moment, top: number, f: number, id: number) => void;
  /** In the room behind the doors. `foot` is the sill, `open` how far they have parted, `seen` seconds since they did, `nth` which of the floor's landings this is, from 0. */
  room?: (m: Moment, foot: number, open: number, seen: number, nth: number) => void;
  /** They are on the far side of something this high, and nothing of them shows below it. */
  behind?: number;
  /** In the shaft, from the rails. `top` is the top of one tile of them. */
  hung?: (m: Moment, top: number, id: number) => void;
}

export const TAU = Math.PI * 2;

/** Where a thing is in something it does every `every` seconds: 0..1 while it is doing it, and -1 while it is not. */
export function habit(t: number, every: number, lasts: number, offset: number): number {
  const u = wrap(t + offset * every, every);
  return u < lasts ? u / lasts : -1;
}
/** How a struck thing goes on: `u` seconds since, `rate` radians a second, dying away. */
export const ring = (u: number, rate: number, dying: number): number => (u < 0 ? 0 : Math.sin(u * rate) * Math.exp(-u * dying));

/** A candle flame: a drop of light that leans and stretches, and never quite goes out. */
export function flame({ s, t, calm, mood }: Moment, x: number, y: number, r: number, id: number, k = 1): void {
  const w = mood.warm;
  const waver = (Math.sin(t * 2.3 + id) * 0.6 + Math.sin(t * 5.1 + id * 2.7) * 0.4) * calm;
  const lean = Math.sin(t * 1.3 + id * 1.9) * 0.22 * r * calm;
  const hot: Rgb = [w[0] * 1.1, w[1] * 1.35, w[2] * 1.7];
  s.glow(x, y + r, r * 9, w, 0.17 * k * mood.lamps * (1 + 0.08 * waver));
  s.limb(x, y, x + lean, y + r * (2.1 + 0.35 * waver), r * 0.5, r * 0.08, hot, 0, 0, 1.5 * k);
}
