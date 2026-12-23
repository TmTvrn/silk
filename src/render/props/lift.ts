/** What comes up the shaft after you: a dumbwaiter on most floors, and on the last the lift itself. */
import type { Lift } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE, RED } from "../palette.ts";
import { EDGE, IRON, drawBarb, quirk } from "./ironwork.ts";

const ROOF = 7;

/** Its light comes up the shaft well before it does. */
export function drawLift(s: ShapeBatch, n: Lift, floor: number, t: number, bottom: number): void {
  const real = floor === ROOF;
  const glow: Rgb = real ? [1, 0.74, 0.46] : [1, 0.42, 0.13];
  const rattle = Math.min(1, Math.abs(n.speed) / 6);
  const y = n.y + Math.sin(t * 47) * 0.05 * rattle;
  const lean = Math.sin(t * 5.3) * 0.12 * rattle;
  s.glow(0, y + 1.5, 12, glow, 0.16);
  for (const d of [-1, 1]) s.glowLine(d * 9.3, y - 1, d * 9.3, y + 7, 1.3, 0.3, glow, 0.24);
  if (y < bottom - 1.6) return;

  if (real) drawCage(s, y, glow, rattle, t);
  else drawShutters(s, y, glow);
  for (const d of [-1, 1]) s.limb(d * 9.45, y - 0.7, d * 9.45, y - 11, 0.4, 0.4, IRON, 1, 0.4);
  s.limb(-9.3, y - 0.85 - lean, 9.3, y - 0.85 + lean, 0.46, 0.46, IRON, 1.1, 0.5);
  s.line(-9.3, y - 0.5 - lean, 9.3, y - 0.5 + lean, 0.05, 0.05, EDGE, 0.9);
  s.glowLine(-9, y - 0.2, 9, y - 0.2, 0.9, 0.9, RED, 0.1);
  if (real) for (const x of [-4.6, 4.2]) drawWindingGear(s, x, y, t * n.speed * 0.4);
  drawWreckage(s, y, !real);
  if (n.stallTime > 0) s.glowLine(-9, y, 9, y, 1.4, 1.4, mix3(RED, PALE, 0.2), 0.12 * Math.min(1, n.stallTime));
}

/** The cage, with its lamp still lit and somebody's luggage. */
function drawCage(s: ShapeBatch, y: number, glow: Rgb, rattle: number, t: number): void {
  s.shade(0, y - 4, 9, 0.6);
  s.glow(0, y - 5, 8, glow, 0.32);
  const lx = Math.sin(t * 2.7) * 1.2 * (0.4 + rattle);
  s.line(0, y - 1.2, lx, y - 3.6, 0.04, 0.04, EDGE, 1);
  s.ball(lx, y - 3.9, 0.42, glow, 0.2, 0, 1.4);
  s.glow(lx, y - 3.9, 2.6, glow, 0.7);
  for (const [x, w, h] of [[-5.6, 1.3, 1.5], [-3.2, 0.8, 1.1], [5.4, 1.5, 1.1]] as const) {
    s.limb(x - w * 0.6, y - 8.6 + h * 0.5, x + w * 0.6, y - 8.6 + h * 0.5, h * 0.6, h * 0.6, [0.08, 0.05, 0.04], 1, 0.3);
    s.line(x - 0.3, y - 8.6 + h * 1.15, x + 0.3, y - 8.6 + h * 1.15, 0.06, 0.06, EDGE, 0.8);
  }
  for (let i = 0; i <= 14; i++) {
    const x = -9.4 + i * 1.343;
    s.limb(x, y - 1, x, y - 10, 0.07, 0.07, IRON, 1.2, 0.4);
    if (i < 14) for (let k = 0; k < 3; k++) {
      s.line(x, y - 1.6 - k * 2.6, x + 1.343, y - 4.2 - k * 2.6, 0.04, 0.04, IRON, 1);
      s.line(x + 1.343, y - 1.6 - k * 2.6, x, y - 4.2 - k * 2.6, 0.04, 0.04, IRON, 1);
    }
  }
  s.limb(-9.5, y - 9.6, 9.5, y - 9.6, 0.5, 0.5, IRON, 1, 0.3);
}

/** Shut, and hot inside. */
function drawShutters(s: ShapeBatch, y: number, glow: Rgb): void {
  for (let i = 0; i < 9; i++) {
    const yy = y - 1.7 - i * 1.16;
    s.limb(-9.3, yy, 9.3, yy, 0.6, 0.6, [0.06, 0.045, 0.038], 0.5, 0.25);
    s.glowLine(-8.8, yy - 0.58, 8.8, yy - 0.58, 0.16, 0.16, glow, 0.5 - i * 0.03);
    s.line(-9, yy - 0.58, 9, yy - 0.58, 0.05, 0.05, GOLD, 0.7, 0.6);
  }
}

/** On the roof of it, going round. */
function drawWindingGear(s: ShapeBatch, x: number, y: number, a: number): void {
  s.ring(x, y - 0.25, 0.8, 0.12, EDGE, 0.7);
  s.ball(x, y - 0.25, 0.68, IRON, 1.1, 0.4);
  for (let i = 0; i < 6; i++) s.line(x, y - 0.25, x + Math.cos(a + i * 1.047) * 0.74, y - 0.25 + Math.sin(a + i * 1.047) * 0.74, 0.06, 0.06, EDGE, 0.6);
}

/** Nothing about its roof is for standing on. */
function drawWreckage(s: ShapeBatch, y: number, hooks: boolean): void {
  for (let i = 0; i < 27; i++) {
    const x = -9.2 + i * 0.708;
    const a = 1.5708 + (quirk(7, i) - 0.5) * 1.3;
    const l = 0.75 + quirk(8, i) * 0.65;
    if (hooks && i % 3 === 0) {
      // Blades and hooks.
      const hx = x + Math.cos(a) * 0.9;
      const hy = y - 0.5 + Math.sin(a) * 0.9;
      s.limb(x, y - 0.6, hx, hy, 0.09, 0.07, IRON, 1.4, 1);
      s.limb(hx, hy, hx + 0.4, hy + 0.12, 0.07, 0.05, IRON, 1.4, 1);
      s.limb(hx + 0.4, hy + 0.12, hx + 0.52, hy - 0.3, 0.05, 0.01, RED, 1, 0.8, 0.8);
      s.glow(hx + 0.52, hy - 0.3, 0.3, RED, 0.5);
    } else drawBarb(s, x, y - 0.55, a, l, 0.5);
  }
}
