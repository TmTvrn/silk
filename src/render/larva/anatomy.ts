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
/** Head to tail: a round head, a neck to turn it on, a chest, and all the rest is stomach. */
export const RADII = [0.445, 0.415, 0.44, 0.45, 0.425, 0.375, 0.3, 0.19] as const;
/** The puppet's head against the drawn one: a face this small has to be all face. */
export const BIG = 1.2;
/** The same for its body, bead by bead: a drawn bead bulges past its neighbours, and a stuffed one has to be cut fuller toward the tail. */
export const STOUT = [0.9, 1, 1.02, 1.04, 1.06, 1.1, 1.18, 1.3] as const;
export const CREASE: Rgb = [0.3, 0.2, 0.17];

/** Each skin: how far apart its segments sit, how stout it is, how big its head is for it, and its colour, in the light and out of it. */
export interface Skin {
  gap: number;
  fat: number;
  head: number;
  tint: Rgb;
  dusk: Rgb;
}
export const SKINS: readonly Skin[] = [
  { gap: 0.205, fat: 0.92, head: 1.02, tint: [0.8, 0.7, 0.57], dusk: [0.46, 0.33, 0.27] },
  { gap: 0.275, fat: 0.92, head: 0.99, tint: [0.79, 0.72, 0.61], dusk: [0.42, 0.33, 0.29] },
  { gap: 0.325, fat: 0.95, head: 0.97, tint: [0.86, 0.81, 0.74], dusk: [0.44, 0.38, 0.38] },
  { gap: 0.36, fat: 1.0, head: 0.95, tint: [0.92, 0.48, 0.17], dusk: [0.56, 0.2, 0.07] }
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
  /** The unit vector across the body at each segment, x and y in turn. Hanging head up, it points right. */
  readonly across: Float64Array;
  /** How much stouter than usual each segment is, for being squeezed or drawn out. */
  readonly girth: Float64Array;
  /** Which way round its own length it is turned: 0 with its feet toward you, a quarter turn with them toward the positive side of `across`. */
  readonly roll: number;
  /** Which way the crown of its head is, a unit long. */
  readonly crown: Point;
  readonly skin: Skin;
  readonly instar: number;
  /** 0 itself, 1 gone over to her kind. */
  readonly dark: number;
}

export const radiusAt = (pose: Pose, i: number): number =>
  (RADII[i] as number) * (i === 0 ? pose.skin.head : pose.skin.fat) * (pose.girth[i] as number);

/** How far to one side something this far round the body from its feet is seen, -1 to 1. */
export const aside = (pose: Pose, angle: number): number => Math.sin(angle + pose.roll);
/** Whether that is on the side toward you: 1 facing you, -1 round the back. */
export const facing = (pose: Pose, angle: number): number => Math.cos(angle + pose.roll);

/** Fills `across` from where the segments are. */
export function measureAcross(segments: readonly Point[], across: Float64Array): void {
  for (let i = 0; i < SEGMENTS; i++) {
    const a = segments[Math.max(0, i - 1)] as Point;
    const b = segments[Math.min(SEGMENTS - 1, i + 1)] as Point;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = distance(dx, dy);
    if (d < 1e-4) continue;
    across[i * 2] = -dy / d;
    across[i * 2 + 1] = dx / d;
  }
}
