/** What a leg is told when it asks what to do, and the ways of answering. */
import { clamp } from "../../../shared/math.ts";
import type { Point } from "../../../shared/point.ts";
import type { Sim } from "../../../sim/sim.ts";
import { ARENA } from "../../../sim/tuning.ts";
import type { Pair } from "../anatomy.ts";
import type { Posture } from "../posture.ts";
import type { Temper } from "../temper.ts";
import type { Goal } from "./gait.ts";

export interface Reach {
  /** Which leg: its number, its side, its pair, and whether it is serving as an arm. */
  i: number;
  side: -1 | 1;
  pair: number;
  arm: boolean;
  hip: Pair;
  sim: Sim;
  posture: Posture;
  temper: Temper;
  /** Where she holds your line, and where her own begins. */
  palm: Point;
  tip: Point;
  /** How far through what she is doing, 0 to 1. */
  k: number;
  /** How worn this leg is, 0 to 1. */
  hurt: number;
  /** How lately it was hit, 1 to 0. */
  sting: number;
  t: number;
}

const WALL = ARENA.HALF_WIDTH - 0.12;

/** In the air, this far out from its hip and this far up. */
export const free = ({ side, hip }: Reach, out: number, up: number, rate = 17, damping = 0.72): Goal => ({
  kind: "free", x: clamp(hip[0] + side * out, -WALL, WALL), y: hip[1] + up, rate, damping
});
/** Holding on to something, about this far out from its hip and this far up. */
export const hold = ({ side, hip, hurt }: Reach, out: number, up: number, within = 6.4): Goal => {
  // She asks less of the one you are taking.
  const ease = 1 - 0.2 * hurt;
  return { kind: "hold", x: hip[0] + side * out * ease, y: hip[1] + up * ease, within };
};
/** Holding her own line, this far above the spinnerets. */
export const rope = (h: number, slides = false): Goal => ({ kind: "rope", h, slides });
