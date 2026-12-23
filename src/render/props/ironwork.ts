/**
 * What the things in your way are made of. All of it is spiked the same way, ink
 * with red points, so that it reads at a glance on every floor and at any speed.
 */
import { hash } from "../../shared/math.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { INK, RED } from "../palette.ts";

/** A steady difference between one of these and the next. */
export const quirk = (id: number, i: number): number => hash(id * 91.7 + i * 217.3);
export const IRON: Rgb = [0.045, 0.043, 0.055];
export const EDGE: Rgb = [0.42, 0.43, 0.48];
export const WALL = ARENA.HALF_WIDTH;

/** A short thorn: dark where it is rooted, red where it matters. */
export function drawBarb(s: ShapeBatch, x: number, y: number, a: number, len: number, hot: number): void {
  const tx = x + Math.cos(a) * len;
  const ty = y + Math.sin(a) * len;
  const mx = x + Math.cos(a) * len * 0.5;
  const my = y + Math.sin(a) * len * 0.5;
  s.limb(x, y, mx, my, 0.12, 0.085, INK, 1.2, 0.3);
  s.limb(mx, my, tx, ty, 0.085, 0.012, RED, 0.9, 0.3, 0.42 + 0.5 * hot);
  s.glow(tx, ty, 0.26, RED, 0.34 + 0.4 * hot);
}

/** Where it is held by the wall. */
export function drawBracket(s: ShapeBatch, side: number, y: number): void {
  s.limb(side * (WALL - 0.16), y - 0.85, side * (WALL - 0.16), y + 0.85, 0.22, 0.22, IRON, 1.1, 0.4);
  s.limb(side * (WALL - 0.2), y - 0.75, side * (WALL - 1.3), y - 0.1, 0.13, 0.1, IRON, 1, 0.3);
  for (const o of [-0.58, 0.58]) s.ball(side * (WALL - 0.34), y + o, 0.13, EDGE, 0.8, 1);
}
/** Where it snapped: torn grain, a last bright point, wire let loose. */
export function drawBreak(s: ShapeBatch, x: number, y: number, dir: number, id: number, t: number): void {
  for (let i = 0; i < 5; i++) {
    const o = (i - 2) * 0.15;
    const l = 0.35 + quirk(id, i + 60) * 0.55;
    s.limb(x - dir * 0.25, y + o, x + dir * l, y + o * 1.5, 0.11, 0.015, IRON, 1.1, 0.4);
  }
  drawBarb(s, x + dir * 0.1, y, dir > 0 ? 0.1 : Math.PI - 0.1, 0.85, 1);
  let px = x;
  let py = y;
  for (let i = 1; i <= 5; i++) {
    const a = i * 0.9 + Math.sin(t * 2 + id) * 0.1;
    const nx = x + dir * (0.3 + Math.sin(a) * 0.32 + i * 0.05);
    const ny = y - i * 0.17 + Math.cos(a) * 0.12;
    s.line(px, py, nx, ny, 0.028, 0.028, EDGE, 0.7);
    px = nx;
    py = ny;
  }
}
