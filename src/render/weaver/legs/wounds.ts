/** What you have done to a leg, and what is left when it has gone. */
import { distance } from "../../../shared/math.ts";
import type { Weaver } from "../../../sim/types.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { GOLD } from "../../palette.ts";
import type { Pair } from "../anatomy.ts";
import { BOW } from "./drawLeg.ts";

/** All that needs knowing of a leg to split it. */
interface Split {
  hip: Pair;
  knee: Pair;
  ankle: Pair;
  bulge: number;
}
const GOUGE: Rgb = [0.002, 0.002, 0.004];
const STEPS = 7;

/** Split along the grain from the knee, and the light coming out: a gouge of ink, and gold in it. `flash` is how lately you hit it. */
export function drawCracks(s: ShapeBatch, l: Split, hurt: number, flash: number, side: number): void {
  if (hurt < 0.01 && flash < 0.01) return;
  const [kx, ky] = l.knee;
  const g = Math.min(1.8, hurt * 1.1 + flash * 1.8);
  const reach = 0.16 + hurt * 0.4;
  for (const [end, bow] of [[l.hip, -BOW.thigh], [l.ankle, BOW.shin]] as const) {
    const dx = end[0] - kx;
    const dy = end[1] - ky;
    const d = distance(dx, dy) || 1;
    const at = (i: number): Pair => {
      const u = i / STEPS;
      const v = u * reach;
      const j = Math.sin(i * 23.7 + side * 3) * 0.085 * (1 - u * 0.4) + 4 * v * (1 - v) * bow * side * l.bulge * d;
      return [kx + dx * v - (dy / d) * j, ky + dy * v + (dx / d) * j];
    };
    // All the ink first, so that none of it lies over the gold.
    for (const gold of [false, true]) {
      for (let i = 1; i <= STEPS; i++) {
        const [qx, qy] = at(i - 1);
        const [nx, ny] = at(i);
        const w = 0.055 * (1 - (i - 1) / STEPS);
        if (gold) s.line(qx, qy, nx, ny, w, w * 0.75, GOLD, g, 0.6);
        else s.line(qx, qy, nx, ny, w + 0.045, w * 0.75 + 0.04, GOUGE, Math.min(1, g * 2));
        // A splinter has lifted, now on this side and now on that.
        if (!gold || i % 3 !== 1) continue;
        const o = (i % 2 ? 0.17 : -0.17) / d;
        s.line(nx, ny, nx + dx * 0.05 - dy * o, ny + dy * 0.05 + dx * o, 0.02, 0.004, GOLD, g * 0.8, 0.6);
      }
    }
  }
  s.glow(kx, ky, 1.15, GOLD, g * 0.34);
}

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
