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

/** The three long bones of a leg. */
export interface Bones {
  femur: number;
  tibia: number;
  tarsus: number;
}
/** Front to back. The first pair feels the way and is the longest; the third is always the shortest. */
const BONES: readonly Bones[] = [
  { femur: 5.3, tibia: 5.0, tarsus: 2.7 },
  { femur: 5.0, tibia: 4.7, tarsus: 2.5 },
  { femur: 4.5, tibia: 4.2, tarsus: 2.3 },
  { femur: 5.1, tibia: 4.9, tarsus: 2.6 }
];
export const bonesOf = (i: number): Bones => BONES[pairOf(i)] as Bones;
/** The farthest a foot can be from its hip and still hold on, by pair. */
export const REACH: readonly number[] = BONES.map((b) => (b.femur + b.tibia) * 0.975 + b.tarsus * 0.84);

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
/** Whether her own line has her: not once it has been cut, nor in the cellar, where there is none to be had. */
export function hasLine({ cut, phase, plan, weaver: { mode } }: Sim): boolean {
  if (isHung(mode) || mode === "falls" || (mode === "dangles" && cut.left <= 0)) return false;
  return !(plan.last === "truce" && phase === "duel");
}
/** Climbing under her own power. */
export const isPulling = (sim: Sim): boolean => sim.weaver.mode !== "sleep" && !isHung(sim.weaver.mode) && sim.scrollV > 1;
/** 0 fresh, 1 at the end of her strength. */
export const tiredness = (sim: Sim): number => clamp01((4.5 - sim.legsLeft) / 3.5);
const KIND: { readonly [M in WeaverMode]?: number } = { kept: 1, hang: 1, fall: 1, falls: 1, dangles: 0.8, braced: 0.8, heaves: 0.5, leans: 0.9, works: 0.4, reaches: 0.8, stills: 1, basks: 0.9 };
/** How much of the temper has gone out of her face. */
export function kindness(sim: Sim): number {
  const m = sim.weaver.mode;
  return KIND[m] ?? (m === "perch" ? 0.4 + 0.6 * tiredness(sim) : 0);
}

/** Shortest way round from one angle to another. */
export const turnBetween = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
