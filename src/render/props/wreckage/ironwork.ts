/**
 * What the things in your way are made of. All of it is spiked the same way, ink
 * with a red heart, so that it reads at a glance on every floor and at any speed.
 */
import { hash } from "../../../shared/math.ts";
import { ARENA } from "../../../sim/tuning.ts";
import type { Rgb } from "../../engine/colour.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { INK, PALE, RED } from "../../palette.ts";
import type { Frame } from "../frame.ts";

/** A steady difference between one of these and the next. */
export const quirk = (id: number, i: number): number => hash(id * 91.7 + i * 217.3);
export const IRON: Rgb = [0.04, 0.038, 0.05];
export const EDGE: Rgb = [0.42, 0.43, 0.48];
export const WALL = ARENA.HALF_WIDTH;
/** What the wire looks like: nothing much, until the light gets along it. */
const WIRE: Rgb = [0.13, 0.13, 0.15];
const EMBER: Rgb = mix3(INK, RED, 0.24);

/** The very point, where it is hottest: pale enough to find with no colour in the picture. */
const POINT: Rgb = mix3(RED, PALE, 0.5);

/** A thorn: dark where it is rooted, bent a little, red where it matters. */
export function drawBarb(s: ShapeBatch, x: number, y: number, a: number, len: number, hot: number, hook = 0): void {
  const mx = x + Math.cos(a) * len * 0.45;
  const my = y + Math.sin(a) * len * 0.45;
  const tx = mx + Math.cos(a + hook) * len * 0.55;
  const ty = my + Math.sin(a + hook) * len * 0.55;
  s.limb(x, y, mx, my, 0.125, 0.082, INK, 1.4, 0.4);
  s.limb(mx, my, tx, ty, 0.082, 0.01, EMBER, 0.45, 0.3, 0.3 * hot);
  s.limb(mx * 0.7 + tx * 0.3, my * 0.7 + ty * 0.3, tx, ty, 0.03, 0.02, RED, 0, 0, 0.6 + 0.6 * hot);
  s.ball(tx, ty, 0.045, POINT, 0, 0, 0.9 + 0.5 * hot);
  s.glow(tx, ty, 0.24 + 0.08 * hot, RED, 0.3 + 0.32 * hot);
}

/** What shows of one over a thorn that is modelled: that it is hot, and just where. */
export function drawEmber(s: ShapeBatch, x: number, y: number, a: number, len: number, hot: number, hook = 0): void {
  const mx = x + Math.cos(a) * len * 0.45;
  const my = y + Math.sin(a) * len * 0.45;
  const tx = mx + Math.cos(a + hook) * len * 0.55;
  const ty = my + Math.sin(a + hook) * len * 0.55;
  s.line(mx * 0.8 + tx * 0.2, my * 0.8 + ty * 0.2, tx, ty, 0.085, 0.022, RED, 0.55 + 0.3 * hot, 0.35);
  s.ball(tx, ty, 0.036, POINT, 0, 0, 0.9 + 0.5 * hot);
  s.glow(tx, ty, 0.24 + 0.08 * hot, RED, 0.3 + 0.32 * hot);
}

/** Where a thorn is rooted, which way it points, how long it is and how far it bends. */
export type Barb = (x: number, y: number, a: number, len: number, hook: number) => void;

/** Every thorn in the wire along something. */
export function wireBarbs(at: Frame, half: number, girth: number, id: number, each: Barb): void {
  const count = wireCount(half);
  for (let i = 0; i < count; i++) {
    const up = i % 2 ? 1 : -1;
    const lean = (quirk(id, i) - 0.5) * 0.8;
    const u = -half + ((i + 0.5) * half * 2) / count;
    const v = up * (girth - 0.13);
    each(at.X(u, v), at.Y(u, v), up * 1.5708 + lean, 0.86 - girth + quirk(id, i + 40) * 0.12, lean * 0.7 + (quirk(id, i + 80) - 0.5) * 0.5);
  }
}
/** How many of them there are. */
export const wireCount = (half: number): number => Math.max(3, Math.round((half * 2) / 0.66));
/** The last bright point, where it stops short. */
export const breakBarb = (x: number, y: number, dir: number, each: Barb): void => {
  each(x - dir * 0.05, y, dir > 0 ? 0.08 : Math.PI - 0.08, 0.72, 0);
};

/** Wire wound along a stretch of something, and the thorns in it. `hot` is how much it means it. */
export function drawWire(s: ShapeBatch, at: Frame, half: number, girth: number, id: number, hot: number): void {
  const count = wireCount(half);
  const step = (half * 2) / count;
  for (let i = 1; i < count; i += 2) {
    const u = -half + (i + 0.5) * step;
    // It comes over the front one way, and you do not see it go back.
    at.limb(s, u - step * 0.62, -girth, u + step * 0.62, girth, 0.036, 0.036, WIRE, 1.5, 0.6);
  }
  wireBarbs(at, half, girth, id, (x, y, a, len, hook) => {
    drawBarb(s, x, y, a, len, hot, hook);
  });
}

/** Where it is held by the wall. */
export function drawBracket(s: ShapeBatch, side: number, y: number): void {
  const x = side * (WALL - 0.16);
  s.limb(x, y - 0.85, x, y + 0.85, 0.22, 0.22, IRON, 1.1, 0.4);
  s.line(x - side * 0.17, y - 0.8, x - side * 0.17, y + 0.8, 0.02, 0.02, EDGE, 0.5);
  // A brace with a curl to it: somebody was proud of these once.
  s.limb(x, y - 0.78, side * (WALL - 0.62), y - 0.6, 0.1, 0.085, IRON, 1.2, 0.3);
  s.limb(side * (WALL - 0.62), y - 0.6, side * (WALL - 1.25), y - 0.12, 0.085, 0.07, IRON, 1.2, 0.3);
  for (const o of [-0.62, 0.62]) {
    s.ball(side * (WALL - 0.3), y + o, 0.115, [0.16, 0.16, 0.18], 1, 1);
    s.line(side * (WALL - 0.36), y + o - 0.05, side * (WALL - 0.24), y + o + 0.05, 0.015, 0.015, IRON, 0.9);
  }
}

/**
 * Where it stops short: torn grain, wire let loose, and one last bright point,
 * which is the edge of the way through. `dir` is out into the gap.
 */
export function drawBreak(s: ShapeBatch, x: number, y: number, dir: number, id: number, t: number, hot: number, c: Rgb = IRON): void {
  for (let i = 0; i < 5; i++) {
    const o = (i - 2) * 0.13;
    const l = 0.16 + quirk(id, i + 60) * 0.36;
    s.limb(x - dir * 0.3, y + o, x + dir * l, y + o * 1.5 + (quirk(id, i + 70) - 0.5) * 0.1, 0.12, 0.012, c, 1.2, 0.4);
  }
  breakBarb(x, y, dir, (bx, by, a, len) => {
    drawBarb(s, bx, by, a, len, hot);
  });
  let px = x;
  let py = y - 0.1;
  for (let i = 1; i <= 5; i++) {
    const a = i * 0.9 + Math.sin(t * 2 + id) * 0.1;
    const nx = x + dir * (0.16 + Math.sin(a) * 0.24 + i * 0.03);
    const ny = y - 0.1 - i * 0.15 + Math.cos(a) * 0.1;
    s.limb(px, py, nx, ny, 0.03, 0.028, WIRE, 1.6, 0.6);
    px = nx;
    py = ny;
  }
}
