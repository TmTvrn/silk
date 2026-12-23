import { distance, vary } from "../../shared/math.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Dir, Thorn } from "../../sim/types.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { INK, RED } from "../palette.ts";
import { drawQuill } from "./quill.ts";

/**
 * A spiked crawler. (nx, ny) points off whatever it is standing on; `near` is
 * 0..1 as you come within reach, and raises its quills.
 */
export function drawThorn(s: ShapeBatch, x: number, y: number, nx: number, ny: number, side: Dir, id: number, t: number, near: number): void {
  const fx = -ny * side;
  const fy = nx * side;
  const px = (u: number, v: number): number => x + fx * u + nx * v;
  const py = (u: number, v: number): number => y + fy * u + ny * v;
  const face = Math.atan2(ny, nx);
  const turn = Math.sign(nx * fy - ny * fx) || 1;
  const breath = Math.sin(t * 2.6 + id) * 0.5 + 0.5;
  const raise = 0.86 + 0.06 * breath + 0.16 * near;

  s.shade(px(0, 0.6), py(0, 0.6), 1.9, 0.5);
  for (let i = 0; i < 6; i++) {
    const u = -0.8 + (i % 3) * 0.72;
    const step = Math.sin(t * 11 + i * 2.1 + (i > 2 ? Math.PI : 0));
    const o = i > 2 ? 0.34 : -0.26;
    s.limb(px(u, 0.34), py(u, 0.34), px(u + o * 1.3, 0.62), py(u + o * 1.3, 0.62), 0.085, 0.07, INK, 1.2, 0.3);
    s.limb(px(u + o * 1.3, 0.62), py(u + o * 1.3, 0.62), px(u + o * 2.1 + step * 0.13, 0.02), py(u + o * 2.1 + step * 0.13, 0.02), 0.07, 0.025, INK, 1.2, 0.3);
  }
  // Quills behind the shell, then the shell, then the ones that lean at you.
  const fan = (i: number, n: number, back: boolean): void => {
    const u = (i / (n - 1)) * 2 - 1;
    const len = ((back ? 1.18 : 0.86) - u * u * 0.26 + (vary(id, i) - 0.5) * 0.2) * raise;
    const a = face + turn * (u * (back ? 1.02 : 0.72) + (vary(id, i + 9) - 0.5) * 0.12);
    drawQuill(s, px(u * 0.74, 0.52 - u * u * 0.12), py(u * 0.74, 0.52 - u * u * 0.12), a, len, -turn * u * 0.24, 0.3 + 0.7 * near);
  };
  for (let i = 0; i < 7; i++) fan(i, 7, true);
  const plate: readonly (readonly [number, number, number])[] = [[-0.98, 0.26, 0.26], [-0.62, 0.34, 0.4], [-0.16, 0.38, 0.48], [0.34, 0.37, 0.45], [0.76, 0.32, 0.36]];
  for (const [u, v, r] of plate) {
    s.ball(px(u, v), py(u, v), r, INK, 1.35, 0.55);
    s.line(px(u + r * 0.55, v - r * 0.5), py(u + r * 0.55, v - r * 0.5), px(u + r * 0.5, v + r * 0.74), py(u + r * 0.5, v + r * 0.74), 0.018, 0.018, [0.2, 0.2, 0.24], 0.55);
  }
  s.ball(px(1.12, 0.3), py(1.12, 0.3), 0.25, INK, 1.3, 0.6);
  for (const v of [0.24, 0.42]) s.ball(px(1.27, v), py(1.27, v), 0.05, RED, 0, 0, 1.5);
  for (let i = 0; i < 4; i++) fan(i, 4, false);
}

export function drawThorns(s: ShapeBatch, thorns: readonly Thorn[], you: { x: number; y: number }): void {
  for (const n of thorns) {
    const near = Math.max(0, 1 - distance(n.side * ARENA.HALF_WIDTH - you.x, n.y - you.y) / 8);
    drawThorn(s, n.side * ARENA.HALF_WIDTH, n.y, -n.side, 0, n.side, n.id, n.age, near);
  }
}
