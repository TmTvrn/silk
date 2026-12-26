import { clamp01, vary } from "../../../../shared/math.ts";
import { LINE } from "../../../../sim/tuning.ts";
import type { Silverfish } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { BONE, PALE, RED } from "../../../palette.ts";
import { Frame } from "../../frame.ts";
import type { Senses } from "../../senses.ts";
import { carried, threadX } from "../carry.ts";
import type { GuestMind } from "../mind.ts";

const SILVER: Rgb = [0.4, 0.45, 0.52];
const DARK: Rgb = [0.16, 0.18, 0.23];
const KNIT: Rgb = [0.3, 0.42, 0.62];
/** Along it from its nose, and how wide it is there. */
const BACK = [[-0.62, 0.3], [-0.36, 0.37], [-0.1, 0.4], [0.14, 0.36], [0.36, 0.3], [0.56, 0.23], [0.74, 0.16], [0.9, 0.1]] as const;

const at = new Frame();
/** How it lies: where its middle is, how it is turned with its nose down, and how hard it is running. */
export interface Lie {
  x: number;
  y: number;
  angle: number;
  /** 0 still, 1 flat out. */
  dash: number;
  /** How near it is to biting, 0 to 1. */
  close: number;
}
const lie: Lie = { x: 0, y: 0, angle: 0, dash: 0, close: 0 };

export function lieOf(g: Silverfish, m: GuestMind, now: Senses): Lie {
  const { going, x: atX, y } = carried(m, g.x, g.y, g.on && g.bites === 0 ? 0.16 : 0.3);
  const x = g.on ? atX + threadX(now, g.y) - g.x : atX;
  const down = Math.atan2(threadX(now, now.youY) - x, y - now.youY);
  // Off the line it only turns its head so far, and thinks about it.
  lie.angle = (g.on ? down : Math.max(-0.9, Math.min(0.9, down)) * 0.7 * m.alert + 0.25 * Math.sin(g.id)) + m.left * 11 * g.side;
  // It keeps to one side of the thread, with its feet round it.
  const beside = g.on ? 0.3 : 0;
  // Nose to the place it bites, and the rest of it behind.
  const behind = g.on ? 1.15 : 0;
  lie.x = x + Math.cos(lie.angle) * beside - Math.sin(lie.angle) * behind;
  lie.y = y + Math.sin(lie.angle) * beside + Math.cos(lie.angle) * behind;
  lie.dash = m.left > 0 ? 1 : Math.max(going, g.on && now.taut >= 0.5 ? 1 : 0.06);
  lie.close = g.on ? clamp01(g.run) : 0;
  return lie;
}

export function drawSilverfish(s: ShapeBatch, g: Silverfish, m: GuestMind, now: Senses): void {
  const { angle, dash, x, y } = lieOf(g, m, now);
  at.set(x, y, angle);
  s.shade(x, y, 1.1, 0.35);
  const wave = (v: number): number => Math.sin(m.clock * 22 * (0.2 + 0.8 * dash) - v * 3.4) * (0.03 + 0.11 * dash) * (v + 0.9);
  for (let i = 0; i < 3; i++) {
    const o = i - 1;
    at.line(s, wave(0.9), 0.9, o * 0.5 + wave(1.5), 1.75 - Math.abs(o) * 0.2, 0.04, 0.012, SILVER, 0.95);
  }
  for (let i = 0; i < 6; i++) {
    const o = i < 3 ? -1 : 1;
    const v = -0.45 + (i % 3) * 0.26;
    const step = Math.sin(m.clock * 34 * dash + i * 2.2) * 0.12 * dash;
    at.limb(s, o * 0.24, v, o * 0.62, v + step + ((i % 3) - 1) * 0.16, 0.055, 0.025, DARK, 1.2);
  }
  for (let i = BACK.length - 1; i >= 0; i--) {
    const [v, r] = BACK[i] as (typeof BACK)[number];
    at.ball(s, wave(v), v, r * 0.94, i === 4 ? KNIT : i % 2 ? DARK : SILVER, 1.3, 0.8);
  }
  at.ball(s, wave(-0.1) + 0.04, -0.1, 0.14, BONE, 0.8, 0.5);
  const u = wave(-0.8);
  at.ball(s, u, -0.8, 0.27, SILVER, 1.3, 0.8);
  for (const o of [-1, 1]) {
    const feel = Math.sin(m.clock * (3 + 14 * dash) + o) * 0.12;
    at.line(s, u + o * 0.18, -0.95, o * 0.52 + feel, -1.45, 0.035, 0.022, SILVER, 0.95);
    at.line(s, o * 0.52 + feel, -1.45, o * 0.6 + feel * 2, -2, 0.022, 0.008, SILVER, 0.95);
    at.ball(s, u + o * 0.14, -0.88, 0.1, PALE, 0.3, 0.9, 0.25);
    at.ball(s, u + o * 0.14, -0.93, 0.055, DARK, 0, 0.9);
  }
}

/** The thread between you and it goes red as it comes, and crumbs of it fly. While the line is loose it can only wait, and there is nothing to fear. */
export function shineSilverfish(s: ShapeBatch, g: Silverfish, m: GuestMind, now: Senses): void {
  const { angle, close, dash, x, y } = lieOf(g, m, now);
  at.set(x, y, angle);
  const mouth = -1.12;
  if (g.on && m.left === 0) {
    const k = close * close;
    if (now.taut >= LINE.TAUT) {
      const [from, to] = [at.Y(-0.3, mouth), now.youY + 0.5];
      if (from > to) s.line(threadX(now, from), from, threadX(now, to), to, 0.1, 0.07, RED, 0.45 + 0.5 * k, 0.5);
      if (from > to) s.glowLine(threadX(now, from), from, threadX(now, to), to, 0.4, 0.25, RED, 0.2 + 0.25 * k);
      s.glow(at.X(0, mouth), at.Y(0, mouth), 0.5 + 0.5 * k, RED, 0.16 + 0.42 * k);
    }
    for (const o of [-1, 1]) s.glow(at.X(o * 0.15, -0.9), at.Y(o * 0.15, -0.9), 0.17, RED, 0.25 + 0.5 * k);
  }
  const bit = m.since.acts;
  const n = bit < 0.6 ? 12 : g.on && dash > 0.5 ? 6 : 0;
  for (let i = 0; i < n; i++) {
    const t = bit < 0.6 ? bit / 0.6 : (m.clock * 2.4 + i / n) % 1;
    const a = vary(g.id + i, Math.floor(m.clock * 2.4 + i / n)) - 0.5;
    const [fromX, fromY] = bit < 0.6 ? [now.youX, now.youY + 0.8] : [at.X(-0.2, mouth), at.Y(-0.2, mouth)];
    s.scrap(i % 3, fromX + a * 3.4 * t, fromY + (1.6 - 3 * t) * t + 0.3 * a, 0.09, m.clock * 9 + i, i + m.clock * 6, BONE, i, 1 - t);
  }
}
