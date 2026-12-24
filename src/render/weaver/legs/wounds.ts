/** What you have done to a leg, and what is left when it has gone. */
import type { Weaver } from "../../../sim/types.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { GOLD } from "../../palette.ts";
import type { Pair } from "../anatomy.ts";

/** It still tries to walk. Hanging from you, they all try, one after another, and less and less. */
export function stumpSwing({ mode, modeTime, stride }: Weaver, i: number, t: number): number {
  if (mode === "hang" || mode === "slip") return (mode === "hang" ? Math.exp(-modeTime * 0.4) : 1) * 0.42 * Math.sin(t * 5 + i * 0.9);
  if (mode === "fall" || mode === "kept") return -0.3;
  return 0.35 * Math.sin(stride * Math.PI * 2 + i);
}

/** What shines out of a puppet's socket when the leg has just gone. */
export function drawTorn(s: ShapeBatch, [hx, hy]: Pair, side: number, glow: number, index: number): void {
  if (glow <= 0) return;
  for (let q = -1; q <= 1; q++) {
    const y = hy + q * 0.16;
    s.line(hx, y, hx + side * (0.34 + 0.2 * Math.sin(index * 3.1 + q * 2.3)), y + q * 0.06, 0.08, 0, GOLD, glow * 1.4, 0.6);
  }
  s.glow(hx + side * 0.2, hy, 0.9, GOLD, glow * 0.5);
}

/** The drawing of a binding, in shaders/shell.ts. */
const BINDING = 6;

/** She has wound the end of it in silk. `glow` is how lately it went. */
export function drawStump(s: ShapeBatch, [hx, hy]: Pair, side: number, angle: number, glow: number, low: Rgb, silk: Rgb, index: number): void {
  const ux = side * Math.cos(angle) - 0.22 * Math.sin(angle);
  const uy = side * Math.sin(angle) + 0.22 * Math.cos(angle);
  const at = (u: number, v = 0): Pair => [hx + ux * u - uy * v, hy + uy * u + ux * v];
  const [ex, ey] = at(0.62);
  s.shell(hx, hy, ex, ey, 0.25, 0.23, low, 1, 0, 0.06, 1);
  // Bound, once it has stopped shining: turn after turn, toward the end, and a tail of it left over.
  const bound = 1 - Math.min(1, glow * 2);
  if (bound > 0) {
    const [ax, ay] = at(0.24);
    const [bx, by] = at(0.24 + 0.52 * bound);
    s.carved(BINDING, ax, ay, bx, by, 0.285, 0.2, silk, 0, 0, index + 1);
    // Some of them longer than others, and one or two with none.
    const tail = bound * Math.abs(Math.sin(index * 2.2 + 0.4));
    const [cx, cy] = at(0.6, -0.2 * side);
    const [dx, dy] = [cx + 0.07 * side, cy - 0.32 * tail];
    s.line(cx, cy, dx, dy, 0.024, 0.02, silk, 0.7 * bound);
    s.line(dx, dy, dx - (0.13 * tail - 0.05) * side, dy - 0.26 * tail, 0.02, 0.006, silk, 0.7 * bound);
  }
  if (glow <= 0) return;
  // Snapped, and not cleanly: splinters, with the light still in them.
  for (let q = -1; q <= 1; q++) {
    const [ax, ay] = at(0.5, q * 0.1);
    const [bx, by] = at(0.76 + 0.16 * Math.sin(index * 3.1 + q * 2.3), q * 0.13);
    s.line(ax, ay, bx, by, 0.075, 0, GOLD, glow * 1.4, 0.6);
  }
  s.glow(ex, ey, 0.9, GOLD, glow * 0.5);
}
