import { pairOf, sideOf } from "../anatomy.ts";

/** One leg, from the hip out. */
export interface Leg {
  /** Foot. */
  x: number;
  y: number;
  hip: [number, number];
  knee: [number, number];
  ankle: [number, number];
  state: "free" | "swing" | "plant";
  /** On her own line rather than the building. */
  rope: boolean;
  /** Where the foot is on whatever it holds, and how fast that goes past. */
  alt: number;
  pace: number;
  /** The step it is taking: from where, to where across, how far through it (0 to 1), and how many seconds it takes. */
  fromX: number;
  fromY: number;
  toX: number;
  step: number;
  stepTime: number;
  /** Which way the knee is thrown, -1 to 1; it folds through the middle toward you. */
  bulge: number;
  /** How hard it is holding, 0 to 1. */
  load: number;
}

export const newLeg = (i: number): Leg => ({
  x: sideOf(i) * 0.6, y: 5, hip: [0, 0], knee: [0, 0], ankle: [0, 0], state: "free", rope: false,
  alt: 0, pace: 1, fromX: 0, fromY: 0, toX: 0, step: 1, stepTime: 0.15, bulge: pairOf(i) === 3 ? -1 : 1, load: 0
});
