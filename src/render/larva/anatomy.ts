import { clamp01, distance } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { SHAFT, SLIME } from "../../sim/tuning.ts";
import type { Larva } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";

/**
 * What the silkworm is made of. Eight soft segments, and four animals in turn: a
 * round hatchling, a longer one with jaws, a pale ringed one with silk shining
 * in it, and last a clear amber one with the wings already folded inside.
 */
export const SEGMENTS = 8;
/** Head to tail. */
export const RADII = [0.43, 0.45, 0.46, 0.44, 0.41, 0.36, 0.29, 0.18] as const;
export const CREASE: Rgb = [0.3, 0.22, 0.18];

/** Each skin: how far apart its segments sit, how stout it is, what colour. */
export interface Skin {
  gap: number;
  fat: number;
  tint: Rgb;
}
export const SKINS: readonly Skin[] = [
  { gap: 0.2, fat: 0.94, tint: [0.88, 0.79, 0.66] },
  { gap: 0.275, fat: 0.93, tint: [0.84, 0.78, 0.67] },
  { gap: 0.325, fat: 0.96, tint: [0.92, 0.88, 0.81] },
  { gap: 0.36, fat: 1.02, tint: [0.95, 0.5, 0.18] }
];

/** When the old skin gives, and when it lets go of you, as parts of a moult. */
export const OPENS = 0.3;
export const DROPS = 0.74;

/** How far through shedding a skin: 0 not begun, 1 done with it. */
export const shedding = (l: Larva): number => (l.moult > 0 ? 1 - l.moult / SHAFT.MOULT_TIME : 1);
/** How far past what a grip could hold the line has gone, 0 to 1. */
export const strainOf = (l: Larva): number => (l.state === "cling" ? clamp01(l.overfill / SLIME.MAX_OVERFILL) : 0);

/** How it is lying and what it is, for whoever is drawing part of it. */
export interface Pose {
  readonly segments: readonly Point[];
  readonly skin: Skin;
  readonly instar: number;
  /** How far it is squashed, from landing or being hit. */
  readonly squash: number;
  /** 0 itself, 1 gone over to her kind. */
  readonly dark: number;
  /** Looking about, -1 to 1. */
  readonly glance: number;
}

export const radiusAt = (pose: Pose, i: number): number => (RADII[i] as number) * pose.skin.fat;

/** The unit vector across the body at one segment. */
export function acrossAt({ segments }: Pose, i: number): [number, number] {
  const a = segments[Math.max(0, i - 1)] as Point;
  const b = segments[Math.min(SEGMENTS - 1, i + 1)] as Point;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = distance(dx, dy) || 1;
  return [-dy / d, dx / d];
}
