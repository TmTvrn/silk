import { clamp01, vary } from "../../../../shared/math.ts";
import { ARENA, GUESTS } from "../../../../sim/tuning.ts";
import type { LongGuest } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { BONE, INK, PALE, RED } from "../../../palette.ts";
import type { GuestMind } from "../mind.ts";

const W = ARENA.HALF_WIDTH;
const { BODY, SPEED, WARN } = GUESTS.LONG;
const STRIPE: Rgb = [0.12, 0.2, 0.34];
const SKIN: Rgb = [0.5, 0.32, 0.16];
const SLIPPER: Rgb = [0.5, 0.06, 0.07];
const CANDLE: Rgb = [1, 0.72, 0.4];
/** From one pair of feet to the next. */
const PACE = 1.3;

/** How far his nose has come from the wall he came out of, which goes on counting when it has gone into the other. */
export const comeOut = (g: LongGuest): number => Math.max(0, g.clock - WARN) * SPEED;
/** Where in the shaft something is that comes so far after his nose, and whether it shows between the walls. */
export const placeOf = (g: LongGuest, behind: number): number => g.side * (W - comeOut(g) + behind);
/** Up or down, for the feet that come so far behind. One pair after another, from the back to the front. */
export const stepOf = (g: LongGuest, m: GuestMind, behind: number): number => comeOut(g) * 2.1 + m.clock * 3 + behind * 0.85;
/** How far each door is open: his own before he comes, and the other for him to go in by. */
export const doorOf = (g: LongGuest, own: boolean): number => {
  if (!g.awake) return 0;
  const out = comeOut(g);
  if (own) return clamp01(g.clock * 5) * clamp01((BODY + 2 - out) / 2);
  return clamp01((out - 2 * W + 5) / 3) * clamp01((BODY + 2 * W + 1.5 - out) / 2);
};

export function drawLongGuest(s: ShapeBatch, g: LongGuest, m: GuestMind): void {
  const o = -g.side;
  for (const own of [true, false]) {
    const k = doorOf(g, own);
    const x = (own ? g.side : -g.side) * (W - 0.1);
    if (k > 0) s.limb(x, g.y - 0.7, x, g.y + 0.5, 0.45 * k, 0.45 * k, INK, 1.4, 0.4);
  }
  if (!g.awake) return;
  const { y } = g;
  if (comeOut(g) === 0) {
    // His slippers are out before he is.
    for (let i = 0; i < 2; i++) {
      const tap = Math.max(0, Math.sin(m.clock * 14 + i * Math.PI)) * 0.3;
      const x = g.side * (W - 0.3 - 0.3 * clamp01(g.clock * 6));
      s.limb(x + g.side * 0.5, y - 0.6, x, y - 0.8 + tap, 0.09, 0.09, SKIN, 1);
      s.limb(x, y - 0.86 + tap, x + o * 0.4, y - 0.78 + tap * 1.4, 0.15, 0.17, SLIPPER, 1);
    }
    return;
  }
  for (let d = Math.ceil(BODY / PACE) * PACE; d > 1; d -= PACE) {
    const x = placeOf(g, d);
    if (Math.abs(x) > W) continue;
    const p = stepOf(g, m, d);
    const bob = Math.sin(p) * 0.06;
    const foot = x + o * Math.cos(p) * 0.28;
    const lift = Math.max(0, Math.sin(p)) * 0.3;
    s.limb(x, y - 0.2, foot, y - 0.8 + lift, 0.16, 0.11, BONE, 0.9);
    s.limb(foot - o * 0.08, y - 0.88 + lift, foot + o * 0.3, y - 0.84 + lift * 1.3, 0.13, 0.14, SLIPPER, 1);
    for (let i = 0; i < 4; i++) s.limb(x + (i - 1.5) * 0.33, y - 0.25 + bob, x + (i - 1.5) * 0.33, y + 0.5 + bob, 0.25, 0.23, i % 2 ? STRIPE : BONE, 0.9);
  }
  const x = placeOf(g, 0.68);
  if (Math.abs(x) > W) return;
  const nod = Math.sin(stepOf(g, m, 0)) * 0.05;
  s.ball(x, y + 0.35 + nod, 0.46, SKIN, 1);
  for (let i = 0; i < 4; i++) s.limb(x - o * i * 0.32, y + 0.8 + nod + Math.sin(i * 0.9) * 0.32, x - o * (i + 1) * 0.32, y + 0.8 + nod + Math.sin((i + 1) * 0.9) * 0.32, 0.34 - i * 0.07, 0.27 - i * 0.07, i % 2 ? STRIPE : BONE, 0.9);
  s.ball(x - o * 1.35, y + 0.62 + nod, 0.16, PALE, 0.8);
  s.ball(x + o * 0.2, y + 0.42 + nod, 0.14, PALE, 0.3, 0.9, 0.1);
  s.ball(x + o * 0.26, y + 0.4 + nod, 0.07, INK, 0, 0.9);
  s.limb(x + o * 0.06, y + 0.56 + nod, x + o * 0.36, y + 0.52 + nod, 0.07, 0.06, SKIN, 1);
  s.limb(x + o * 0.9, y - 0.1, x + o * 0.9, y + 0.26, 0.07, 0.07, PALE, 0.8, 0.2, 0.2);
  s.limb(x + o * 0.3, y - 0.1, x + o * 0.95, y - 0.14, 0.1, 0.07, BONE, 0.9);
}

/** Slippers go across before he does, one after another, on nobody's feet. Then it is their soles that you want to keep out from under. */
export function shineLongGuest(s: ShapeBatch, g: LongGuest, m: GuestMind): void {
  if (!g.awake) return;
  const o = -g.side;
  const y = g.y - 0.96;
  const out = comeOut(g);
  if (out === 0) {
    const n = 14;
    const gone = clamp01(g.clock / WARN) * (n + 3);
    for (let i = 0; i < n; i++) {
      const age = gone - i;
      if (age <= 0) continue;
      const x = g.side * (W - 0.8 - (i * 2 * W) / (n + 0.5));
      const k = Math.min(1, age) * (0.4 + 0.6 * Math.exp(-age * 0.5));
      const v = y + (i % 2) * 0.34;
      s.line(x, v, x + o * 0.34, v, 0.15, 0.17, RED, 0.75 * k, 0.7);
      s.line(x - o * 0.36, v, x - o * 0.27, v, 0.11, 0.11, RED, 0.75 * k, 0.7);
      s.glow(x, v, 0.6, RED, 0.3 * k);
    }
    s.glow(g.side * (W - 0.3), g.y - 0.3, 1.5, CANDLE, 0.3 * clamp01(g.clock * 3));
    return;
  }
  for (let d = PACE; d < BODY; d += PACE) {
    const x = placeOf(g, d);
    if (Math.abs(x) > W) continue;
    const down = Math.max(0, -Math.sin(stepOf(g, m, d)));
    s.line(x - 0.36, y - 0.04, x + 0.4, y - 0.04, 0.035, 0.035, RED, 0.3 + 0.6 * down, 0.8);
    s.glow(x, y - 0.05, 0.6, RED, 0.12 + 0.2 * down);
  }
  const x = placeOf(g, 0) + o * 0.24;
  if (Math.abs(x) < W + 1) {
    const flicker = 0.85 + 0.15 * Math.sin(m.clock * 19) * vary(g.id, Math.floor(m.clock * 9));
    s.glow(x, g.y + 0.48, 1.7, CANDLE, 0.3 * flicker);
    s.glow(x, g.y + 0.48, 0.4, PALE, 0.5 * flicker);
  }
}
