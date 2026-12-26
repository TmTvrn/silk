/** The lift gate, folding toward one wall. What tells you how far it is open is the lamp on the post that leads. */
import type { Rgb } from "../../../engine/colour.ts";
import { mix3 } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { clamp01 } from "../../../../shared/math.ts";
import { ARENA, GUESTS } from "../../../../sim/tuning.ts";
import type { Gate } from "../../../../sim/types.ts";
import { GOLD, PALE } from "../../../palette.ts";
import type { GuestMind } from "../mind.ts";

const W = ARENA.HALF_WIDTH;
const IRON: Rgb = [0.075, 0.08, 0.1];
const BRASS: Rgb = [0.42, 0.27, 0.1];
const FOLDS = 12;

const cover = (g: Gate, m: GuestMind): number => (g.x1 - g.x0) * (m.left > 0 ? Math.max(0, 1 - m.left * 5) : 1);

const seen = new WeakMap<GuestMind, { side: number; middle: number; from: number; at: number }>();
/** How far it is from where it belongs. It always hangs from the wall you are on, and when you change walls it has to run after you: quickly, but it is seen to go. */
export function runningOf(g: Gate, m: GuestMind): number {
  const middle = (g.x0 + g.x1) / 2;
  const had = seen.get(m) ?? { side: g.side, middle, from: 0, at: -9 };
  if (had.side !== g.side) [had.side, had.from, had.at] = [g.side, had.middle - middle, m.clock];
  had.middle = middle;
  seen.set(m, had);
  return had.from * Math.exp(-(m.clock - had.at) * 20);
}

export function drawGate(s: ShapeBatch, g: Gate, m: GuestMind): void {
  const wide = cover(g, m);
  const home = g.side * (W + 0.9 * (1 - wide / (2 * W)));
  const step = (g.side * (W - wide) - home) / FOLDS;
  const back = home + runningOf(g, m);
  // The straps keep their length, so they stand up as it narrows.
  const h = Math.min(0.85, Math.sqrt(Math.max(0.35, 3.3 - step * step)));
  const rattle = (i: number): number => Math.exp(-m.since.warns * 5) * 0.12 * Math.sin(m.since.warns * 62 - i * 1.7) + m.rock.at * 0.1;
  for (let i = 0; i < FOLDS; i++) {
    const [x, y] = [back + step * i, g.y + rattle(i)];
    for (const v of [-h, 0]) {
      s.limb(x, y + v, x + step, y + v + h, 0.055, 0.055, IRON, 1, 0.4);
      s.limb(x, y + v + h, x + step, y + v, 0.065, 0.065, BRASS, 1, 0.7);
    }
  }
  for (let i = 0; i <= FOLDS; i++) {
    const [x, y, tall] = [back + step * i, g.y + rattle(i), i % 2 ? 0.86 : 1.02];
    s.limb(x, y - tall, x, y + tall, 0.075, 0.075, IRON, 1.2, 0.4);
    for (const v of [-tall, 0, tall]) s.ball(x, y + v, v ? 0.12 : 0.15, BRASS, 1, 0.8);
  }
  const lead = back + step * FOLDS;
  s.limb(lead, g.y - 1.25, lead, g.y + 1.25, 0.14, 0.14, BRASS, 1.1, 0.8);
  s.ball(lead, g.y, 0.36, BRASS, 1, 0.8);
  s.ball(lead, g.y, 0.23, GOLD, 0, 0.4, 0.5 + g.open);
  for (const side of [-1, 1]) {
    for (const v of [-0.75, 0.75]) s.limb(side * (W - 0.8), g.y + v, side * W, g.y + v, 0.06, 0.06, IRON, 1, 0.4);
    s.limb(side * (W + 0.65), g.y - 0.8, side * (W + 0.65), g.y + 0.8, 0.6, 0.6, IRON, 1.1, 0.4);
    s.limb(side * (W + 0.1), g.y - 1.2, side * (W + 0.1), g.y + 1.2, 0.1, 0.1, BRASS, 1, 0.8);
    s.ball(side * (W + 0.5), g.y, 0.2, BRASS, 1, 0.8);
  }
}

/** Gold is an opening, and this is where it begins. It flickers when it is about to come to. */
export function shineGate(s: ShapeBatch, g: Gate, m: GuestMind): void {
  const x = g.side * (W - cover(g, m)) + runningOf(g, m);
  const falls = g.open > 0 && g.hang < GUESTS.GATE.HANG;
  const flicker = falls ? 0.55 + 0.45 * Math.sign(Math.sin(m.clock * 46)) : 1;
  const k = (0.22 + 0.78 * clamp01(g.open * 1.15)) * flicker * (1 - clamp01(m.left));
  const y = g.y + m.rock.at * 0.12 - 0.2 * clamp01(g.open * 6) * clamp01((1 - g.open) * 2.5);
  const flash = Math.exp(-m.since.acts * 6);
  s.glow(x, y, 0.9 + 1.3 * k + flash * 1.6, GOLD, 0.16 + 0.36 * k + 0.4 * flash);
  s.ball(x, y, 0.13 + 0.04 * k, mix3(GOLD, PALE, 0.45), 0, 0, 0.5 + 1.1 * k, 0.75);
  if (g.open < 0.02) return;
  // The edge you go round, top to bottom, and what comes through beside it.
  s.line(x, y - 1.25, x, y + 1.25, 0.035, 0.035, GOLD, 0.75 * k, 0.8);
  s.glowLine(x - g.side * 0.1, y - 1.2, x - g.side * 0.1, y + 1.2, 0.4, 0.4, GOLD, 0.22 * k);
}
