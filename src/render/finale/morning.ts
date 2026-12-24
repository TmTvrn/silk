/** You let go: morning, and everyone you freed is already out in it. */
import { clamp01, ease, smooth, vary } from "../../shared/math.ts";
import { FINALE } from "../../sim/tuning.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { PALE } from "../palette.ts";
import { SUNLIT, drawMoth } from "../props/moth.ts";

/** Where one of them is, and how large: drawn or modelled, they are in the same place. */
export interface Aloft {
  x: number;
  y: number;
  size: number;
  beat: number;
  /** How much of the way in it has come, 0 to 1. */
  come: number;
  front: boolean;
  /** How fast it is going across, and which way round the light. */
  vx: number;
  turn: number;
}

/** One of those who got out before you, going round and round in the light. `t` counts from the moment she falls. */
export function aloft(id: number, t: number): Aloft | null {
  const deep = vary(id, 1);
  const front = deep > 0.5;
  const come = ease((t - 0.4 - vary(id, 2) * 2.6) / 2.4);
  if (come <= 0) return null;
  // Wide loops round the light, no two alike, drifting in from over the edge of the roof.
  const pace = (0.34 + vary(id, 3) * 0.3) * (vary(id, 4) > 0.5 ? 1 : -1);
  const turn = t * pace + id * 2.399;
  const rx = 3.4 + vary(id, 5) * 6.4;
  const ry = 1.6 + vary(id, 6) * 5;
  const cy = 4.4 + (vary(id, 7) - 0.5) * 13;
  return {
    x: Math.cos(turn) * rx + Math.sin(t * 2.1 + id) * 0.35,
    y: cy + Math.sin(turn) * ry * 0.7 + Math.sin(t * 3.3 + id * 1.7) * 0.3 + (1 - come) * 14,
    size: front ? 0.2 + deep * 0.24 : 0.1 + deep * 0.24,
    beat: t * (15 + vary(id, 8) * 7) + id,
    vx: -Math.sin(turn) * rx * pace + Math.cos(t * 2.1 + id) * 0.7,
    come, front, turn
  };
}
/** All of them, and what light there is round each. */
export function drawFlock(s: ShapeBatch, freed: readonly number[], t: number, front: boolean, modelled: boolean): void {
  for (const id of freed) {
    const one = aloft(id, t);
    if (!one || one.front !== front) continue;
    s.glow(one.x, one.y, one.size * 1.7, PALE, 0.09 * one.come);
    if (!modelled) drawMoth(s, one.x, one.y, one.size, 1, one.beat, one.come * (front ? 1 : 0.75), 0, SUNLIT);
  }
}

/** Yours. `born` is how far out it is, `spread` how far the wings have filled, and `fly` seconds since it left hold. */
export interface First {
  x: number;
  y: number;
  size: number;
  born: number;
  spread: number;
  beat: number;
  fly: number;
}
/** One of them is yours: you, as you were always going to be. `t` counts from the moment you let go. */
export function firstFlight(t: number): First | null {
  const born = clamp01((t - 0.8) / 0.6);
  if (born <= 0) return null;
  // Out, crumpled and wet; then the wings fill; then, once they are dry, off.
  const dry = clamp01((t - 1.3) / 2.6);
  const fly = Math.max(0, t - 3.7);
  const lift = clamp01(fly / 3.4);
  const e = smooth(lift);
  return {
    x: Math.sin(fly * 0.55) * 1.7 * clamp01(fly * 0.5),
    y: FINALE.PERCH.y - 0.9 - 5.6 * e + Math.sin(fly * 0.9) * 0.55 * e,
    size: 1.12 * (0.55 + 0.45 * born),
    // A few slow tries at it first.
    beat: fly > 0 ? fly * 7.5 : Math.max(0, t - 2.6) * 2.857 * 2,
    spread: smooth(dry),
    born, fly
  };
}
export function drawFirstFlight(s: ShapeBatch, t: number, light: Rgb, modelled: boolean): void {
  const you = firstFlight(t);
  if (!you) return;
  s.glow(you.x, you.y, 5 * you.spread, light, 0.1 * you.spread);
  if (!modelled) drawMoth(s, you.x, you.y, you.size, you.spread, you.beat, you.born, 0, SUNLIT);
}
