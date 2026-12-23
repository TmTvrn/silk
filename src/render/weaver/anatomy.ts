import { clamp01 } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import type { WeaverMode } from "../../sim/types.ts";

/** The measure of her. Legs are numbered 0 to 3 down her left side and 4 to 7 down her right, front to back. */
export const LEG_COUNT = 8;
export const BODY_SCALE = 1.16;
/** Length of the spool, waist to spinnerets. */
export const SPOOL_LENGTH = 4.8;
/** Where each pair of legs leaves the body, +y toward her head. */
export const HIPS: readonly Pair[] = [[0.86, 0.62], [1.12, 0.2], [1.14, -0.3], [0.86, -0.74]];

export const FEMUR = 5.1;
export const TIBIA = 4.9;
export const TARSUS = 2.6;
/** The farthest a foot can be from its hip and still hold on. */
export const REACH = (FEMUR + TIBIA) * 0.98 + TARSUS * 0.86;

/** x and y, for what is worked out and used at once. */
export type Pair = readonly [number, number];

export const sideOf = (i: number): -1 | 1 => (i < 4 ? -1 : 1);
/** 0 is the pair nearest her head. */
export const pairOf = (i: number): number => i % 4;
/** Left 1, right 2, left 3, right 4; and the others. The two sets take turns. */
export const setOf = (i: number): 0 | 1 => ((pairOf(i) + (i < 4 ? 0 : 1)) % 2 === 0 ? 0 : 1);
/** Legs that act as arms: the front pair, or whatever is left when they are gone. */
export function isArm(legHp: readonly number[], i: number): boolean {
  return pairOf(i) === 0 || (pairOf(i) === 3 && (legHp[0] as number) <= 0 && (legHp[4] as number) <= 0);
}

/** The last leg is gone and she hangs from you. */
const HUNG: readonly WeaverMode[] = ["slip", "hang", "fall", "kept"];
export const isHung = (mode: WeaverMode): boolean => HUNG.includes(mode);
/** Climbing under her own power. */
export const isPulling = (sim: Sim): boolean => sim.weaver.mode !== "sleep" && !isHung(sim.weaver.mode) && sim.scrollV > 1;
/** 0 fresh, 1 at the end of her strength. */
export const tiredness = (sim: Sim): number => clamp01((4.5 - sim.legsLeft) / 3.5);
/** How much of the temper has gone out of her face. */
export function kindness(sim: Sim): number {
  const m = sim.weaver.mode;
  return m === "kept" || m === "hang" || m === "fall" ? 1 : m === "perch" ? 0.4 + 0.6 * tiredness(sim) : 0;
}

/** Shortest way round from one angle to another. */
export const turnBetween = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
