/** A sheet on a line right across the shaft, in folds, with the hotel's blue stripe. It hangs until it is cut, and then each half goes home. */
import { clamp01, lerp } from "../../../../shared/math.ts";
import type { Sheet } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import { mix3 } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";
import { cutAt, gape, HEM, LIFTS, PUCKERS, shineCut, TOP } from "./cutting.ts";

const LINEN: Rgb = [0.5, 0.52, 0.56];
const FOLD: Rgb = [0.3, 0.33, 0.42];
const STRIPE: Rgb = [0.12, 0.18, 0.36];
const ROPE: Rgb = [0.4, 0.33, 0.24];
const WOOD: Rgb = [0.34, 0.19, 0.09];
const FOLDS = 30;

/** One hanging fold after another. Shared with the cloth on the loom, which hangs the same way when it has been cut. */
export function drawFolds(s: ShapeBatch, x0: number, x1: number, y: number, cx: number, cut: number, m: GuestMind, now: Senses, dye: (i: number) => Rgb, stripe: Rgb): void {
  const wide = 20 / FOLDS;
  for (let i = 0; i < FOLDS; i++) {
    const x = -10 + wide * (i + 0.5);
    if (x < x0 || x > x1) continue;
    const side = x < cx ? -1 : 1;
    // Cut, it swings back to its own wall and then lets go of that.
    const swing = m.left > 0 ? 1.45 * (1 - Math.exp(-6 * m.left) * Math.cos(8 * m.left)) : 0;
    const out = 10 - side * x;
    const drop = 30 * Math.max(0, m.left - 0.7) ** 2;
    const [tx, ty] = [side * (10 - out * Math.cos(swing)), y + TOP - 0.1 - out * Math.sin(swing) - drop - (m.left > 0 ? 0 : 0.012 * (100 - x * x) * 0.3)];
    const wave = Math.sin(x * 0.75 - m.clock * 2.1) * now.sway;
    const open = m.left > 0 ? 0 : gape(cut, 1) * Math.exp(-Math.abs(x - cx) / PUCKERS);
    const [bx, by] = [tx + side * open + wave * 0.12, ty - (TOP - HEM) * (1 - 0.5 * clamp01(m.left * 3)) + wave * 0.12 + LIFTS * open];
    const r = wide * 0.62;
    s.limb(tx, ty, bx, by, r * 0.8, r, i % 2 ? LINEN : dye(i), 0.5, 0.05);
    const mark = (v: number, w: number): void => s.line(lerp(tx, bx, v) - r * 0.8, lerp(ty, by, v), lerp(tx, bx, v) + r * 0.8, lerp(ty, by, v), w, w, stripe, 0.85);
    mark(0.8, 0.07);
    mark(0.92, 0.04);
  }
}

export function drawSheet(s: ShapeBatch, g: Sheet, m: GuestMind, now: Senses): void {
  const cx = cutAt(g, m, now);
  const knock = Math.exp(-m.since.bumped * 5) * 0.4;
  const line = (x: number): number => g.y + TOP - 0.0034 * (100 - x * x) + knock * Math.exp(-((x - now.youX) ** 2) / 6);
  if (m.left === 0) for (let i = 0; i < 10; i++) s.tube(-10 + i * 2, line(-10 + i * 2), -8 + i * 2, line(-8 + i * 2), 0.05, 0.05, ROPE, 0.8, 0.1);
  drawFolds(s, g.x0, g.x1, g.y + knock * 0.5, cx, g.cut, m, now, (i) => mix3(LINEN, FOLD, i % 4 ? 0.6 : 1), STRIPE);
  if (m.left === 0) for (let i = 0; i < 11; i++) {
    const x = -9.6 + i * 1.92;
    s.limb(x, line(x) - 0.3, x, line(x) + 0.1, 0.09, 0.09, WOOD, 1, 0.3);
    s.ball(x, line(x) + 0.16, 0.14, WOOD, 1, 0.3);
  }
}

export function shineSheet(s: ShapeBatch, g: Sheet, m: GuestMind, now: Senses): void {
  shineCut(s, g, m, now);
}
