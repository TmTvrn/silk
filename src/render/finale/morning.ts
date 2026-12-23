/** You let go: morning, and everyone you freed is already out in it. */
import { clamp01, ease, smooth, vary } from "../../shared/math.ts";
import { FINALE } from "../../sim/tuning.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { PALE } from "../palette.ts";
import { SUNLIT, drawMoth } from "../props/moth.ts";

/** Everyone who got out before you, going round and round in the light. `t` counts from the moment she falls. */
export function drawFlock(s: ShapeBatch, freed: readonly number[], t: number, front: boolean): void {
  for (const id of freed) {
    const deep = vary(id, 1);
    if (deep > 0.5 !== front) continue;
    const come = ease((t - 0.4 - vary(id, 2) * 2.6) / 2.4);
    if (come <= 0) continue;
    // Wide loops round the light, no two alike, drifting in from over the edge of the roof.
    const turn = t * (0.34 + vary(id, 3) * 0.3) * (vary(id, 4) > 0.5 ? 1 : -1) + id * 2.399;
    const rx = 3.4 + vary(id, 5) * 6.4;
    const ry = 1.6 + vary(id, 6) * 5;
    const cy = 4.4 + (vary(id, 7) - 0.5) * 13;
    const x = Math.cos(turn) * rx + Math.sin(t * 2.1 + id) * 0.35;
    const y = cy + Math.sin(turn) * ry * 0.7 + Math.sin(t * 3.3 + id * 1.7) * 0.3 + (1 - come) * 14;
    const beat = t * (15 + vary(id, 8) * 7) + id;
    const size = front ? 0.2 + deep * 0.24 : 0.1 + deep * 0.24;
    s.glow(x, y, size * 1.7, PALE, 0.09 * come);
    drawMoth(s, x, y, size, 1, beat, come * (front ? 1 : 0.75), 0, SUNLIT);
  }
}

/** One of them is yours: you, as you were always going to be. `t` counts from the moment you let go. */
export function drawFirstFlight(s: ShapeBatch, t: number, light: Rgb): void {
  const born = clamp01((t - 0.8) / 0.6);
  if (born <= 0) return;
  // Out, crumpled and wet; then the wings fill; then, once they are dry, off.
  const dry = clamp01((t - 1.3) / 2.6);
  const spread = smooth(dry);
  const fly = Math.max(0, t - 3.7);
  const lift = clamp01(fly / 3.4);
  const e = smooth(lift);
  const x = Math.sin(fly * 0.55) * 1.7 * clamp01(fly * 0.5);
  const y = FINALE.PERCH.y - 0.9 - 5.6 * e + Math.sin(fly * 0.9) * 0.55 * e;
  // A few slow tries at it first.
  const beat = fly > 0 ? fly * 7.5 : Math.max(0, t - 2.6) * 2.857 * 2;
  s.glow(x, y, 5 * spread, light, 0.1 * spread);
  drawMoth(s, x, y, 1.12 * (0.55 + 0.45 * born), spread, beat, born, 0, SUNLIT);
}
