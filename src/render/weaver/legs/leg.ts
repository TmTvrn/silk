import { distance } from "../../../shared/math.ts";
import { REACH, pairOf, sideOf } from "../anatomy.ts";
import type { Spring } from "../spring.ts";
import { springAt } from "../spring.ts";

/** What the foot has hold of. Its height on the building never changes: the building goes by. */
export interface Grip {
  x: number;
  /** Height above where the climb began, and how fast that goes past next to the walls. */
  alt: number;
  pace: number;
  /** Which way the thing runs, for the claws to close across. */
  tx: number;
  ty: number;
}

/** One leg, from the hip out. */
export interface Leg {
  /** Foot, and how fast it is going when nothing is holding it. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  hip: [number, number];
  knee: [number, number];
  ankle: [number, number];
  /** In the air, on its way to a hold, or holding on. */
  state: "free" | "swing" | "plant";
  /** On her own line rather than the building. */
  rope: boolean;
  readonly grip: Grip;
  /** What it has just let go of, and how lately, 1 to 0: her feet are sticky. */
  readonly left: Grip;
  peel: number;
  /** The step it is taking: from where, how far through it (0 to 1), and how many seconds it takes. */
  fromX: number;
  fromY: number;
  step: number;
  stepTime: number;
  /** The knee as measured from the hip. */
  readonly bent: [number, number];
  /** Which way the knee is thrown, -1 to 1; it folds through the middle toward you. */
  bulge: number;
  /** How hard it is holding, 0 to 1. */
  load: number;
  /** How far the last joint has sunk under the weight. */
  readonly give: Spring;
  /** Seconds until it shifts its hold for no reason. */
  restless: number;
}

const nowhere = (): Grip => ({ x: 0, alt: 0, pace: 1, tx: 0, ty: 1 });

export const newLeg = (i: number): Leg => ({
  x: sideOf(i) * 0.6, y: 5, vx: 0, vy: 0, hip: [0, 0], knee: [0, 0], ankle: [0, 0], state: "free", rope: false,
  grip: nowhere(), left: nowhere(), peel: 0, fromX: 0, fromY: 0, step: 1, stepTime: 0.15,
  bent: [sideOf(i) * 0.6, -1], bulge: pairOf(i) > 1 ? -1 : 1, load: 0, give: springAt(), restless: 2 + i * 0.7
});

export const reachOf = (i: number): number => REACH[pairOf(i)] as number;
export const spanOf = (l: Leg): number => distance(l.x - l.hip[0], l.y - l.hip[1]);
