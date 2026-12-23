/** What you have done to a leg, and what is left when it has gone. */
import { distance } from "../../../shared/math.ts";
import type { Weaver } from "../../../sim/types.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { GOLD } from "../../palette.ts";
import type { Pair } from "../anatomy.ts";
import type { Leg } from "./leg.ts";

/** Split chitin at the knee: light, not lightning. `flash` is how lately you hit it. */
export function drawCracks(s: ShapeBatch, l: Leg, hurt: number, flash: number, side: number): void {
  if (hurt < 0.01 && flash < 0.01) return;
  const [kx, ky] = l.knee;
  const g = Math.min(1.8, hurt * 1.1 + flash * 1.8);
  const reach = 0.16 + hurt * 0.4;
  for (const [ox, oy] of [l.hip, l.ankle]) {
    const dx = (ox - kx) * reach;
    const dy = (oy - ky) * reach;
    const d = distance(dx, dy) || 1;
    let qx = kx;
    let qy = ky;
    for (let i = 1; i <= 7; i++) {
      const u = i / 7;
      const j = Math.sin(i * 23.7 + side * 3) * 0.085 * (1 - u * 0.4);
      const nx = kx + dx * u - (dy / d) * j;
      const ny = ky + dy * u + (dx / d) * j;
      const w0 = 0.05 * (1 - (i - 1) / 7);
      s.line(qx, qy, nx, ny, w0, w0 * 0.75, GOLD, g, 0.6);
      if (i % 3 === 1) s.line(nx, ny, nx - (dy / d) * j * 2.6 + dx * 0.05, ny + (dx / d) * j * 2.6 + dy * 0.05, 0.018, 0.004, GOLD, g * 0.8, 0.6);
      qx = nx;
      qy = ny;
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

/** She has wound the end of it in silk. `glow` is how lately it went. */
export function drawStump(s: ShapeBatch, [hx, hy]: Pair, side: number, angle: number, glow: number, low: Rgb, silk: Rgb): void {
  const ux = side * Math.cos(angle) - 0.22 * Math.sin(angle);
  const uy = side * Math.sin(angle) + 0.22 * Math.cos(angle);
  const ex = hx + ux * 0.56;
  const ey = hy + uy * 0.56;
  s.plate(hx, hy, ex, ey, 0.34, 0.23, low, 1, 0.3);
  // Bandaged, once it has stopped shining.
  const bound = 1 - Math.min(1, glow * 2);
  if (bound > 0) for (let i = 0; i < 3; i++) {
    const u = 0.62 + i * 0.17;
    const r = 0.26 - i * 0.025;
    const x = hx + ux * 0.56 * u;
    const y = hy + uy * 0.56 * u;
    s.line(x - uy * r, y + ux * r, x + uy * r + ux * 0.05, y - ux * r + uy * 0.05, 0.04, 0.034, silk, 0.62 * bound);
  }
  if (glow <= 0) return;
  s.ball(ex, ey, 0.17, GOLD, 0, 0, glow * 1.4);
  s.glow(ex, ey, 0.9, GOLD, glow * 0.5);
}
