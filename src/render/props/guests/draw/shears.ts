import { clamp01, smooth } from "../../../../shared/math.ts";
import { ARENA, GUESTS } from "../../../../sim/tuning.ts";
import type { Shears } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { INK, PALE, RED } from "../../../palette.ts";
import { Frame } from "../../frame.ts";
import type { GuestMind } from "../mind.ts";

const BRASS: Rgb = [0.42, 0.3, 0.12];
const SHELL: Rgb = [0.24, 0.1, 0.05];
const FELT: Rgb = [0.36, 0.05, 0.08];
const STEEL: Rgb = [0.46, 0.5, 0.56];

/** How far open they are, each way. */
export const WIDE = 0.8;
/** How long they are, from what they turn on: enough to go right round the thread. */
export const LONG = 1.95;
/** What they turn on, from the middle of her, toward her back and up. */
export const PIVOT = { x: -0.56, y: -0.26 } as const;
/** They close in four snaps, so that you can count them. */
const SNAPS = 4;

/** 1 wide open, 0 shut. They come together a notch at a time, and hold their breath in between. */
export function gape(blades: number): number {
  if (blades < 0) return clamp01(0.12 + 0.5 * smooth(clamp01(1 + blades / GUESTS.SHEARS.REST)));
  const t = clamp01(blades) * SNAPS;
  const n = Math.floor(t);
  const k = clamp01((t - n) * 2.2);
  return 1 - Math.min(SNAPS, n + k * k * (3 - 2 * k)) / SNAPS;
}
/** Where her rail begins and ends: as far as she goes, and no further than the walls. */
export const railOf = (g: Shears): readonly [number, number] => {
  const edge = ARENA.HALF_WIDTH - 0.25;
  return [Math.max(-edge, g.home - GUESTS.SHEARS.RAIL - 0.6), Math.min(edge, g.home + GUESTS.SHEARS.RAIL + 0.6)];
};

/** Which way she is facing, from -1 to 1. She never turns round in the middle of a cut, however much the thread sways. */
interface Turn { side: -1 | 1; since: number }
const turns = new WeakMap<GuestMind, Turn>();
export function facing(g: Shears, m: GuestMind): number {
  let t = turns.get(m);
  if (!t) turns.set(m, (t = { side: g.side, since: -9 }));
  if (g.side !== t.side && g.blades <= 0 && Math.abs(m.vx) > 2) {
    t.side = g.side;
    t.since = m.clock;
  }
  return t.side * (2 * smooth(clamp01((m.clock - t.since) / 0.2)) - 1);
}

const at = new Frame();

export function drawShears(s: ShapeBatch, g: Shears, m: GuestMind): void {
  if (m.left === 0) {
    const [a, b] = railOf(g);
    s.limb(a, g.y, b, g.y, 0.07, 0.07, BRASS, 1.1, 0.8);
    for (const x of [a, b]) s.ball(x, g.y, 0.17, BRASS, 1.1, 0.8);
  }
  const way = facing(g, m);
  at.set(g.x, g.y + m.rock.at * 0.05, m.left * 8 * g.side, way || 1, 1);
  s.shade(g.x, g.y, 1.3, 0.4);
  // Round from her chest to her tail, and the shears on the end of it.
  const curl = [[-0.3, 1.02, 0.34], [-0.78, 0.98, 0.33], [-1.12, 0.7, 0.31], [-1.25, 0.32, 0.27], [-1.16, -0.04, 0.2]] as const;
  for (let i = 0; i < 3; i++) {
    at.limb(s, -0.2 - i * 0.26, 0.8, -0.44 - i * 0.28, 0.5, 0.07, 0.05, SHELL, 1.2);
    at.limb(s, -0.44 - i * 0.28, 0.5, -0.35 - i * 0.3, 0.05, 0.05, 0.03, SHELL, 1.2);
  }
  for (let i = curl.length - 1; i >= 0; i--) {
    const [u, v, r] = curl[i] as (typeof curl)[number];
    at.ball(s, u, v + Math.sin(m.clock * 2 - i) * 0.02, r, i === 0 ? FELT : SHELL, 1.2, 0.7);
  }
  const open = gape(g.blades) * WIDE;
  for (const o of [-1, 1]) {
    const a = o * open;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    at.limb(s, PIVOT.x, PIVOT.y, PIVOT.x + c * LONG, PIVOT.y + n * LONG, 0.17, 0.03, STEEL, 1.2, 1);
    at.limb(s, PIVOT.x, PIVOT.y, PIVOT.x - c * 0.6 + n * 0.2, PIVOT.y - n * 0.6 - o * c * 0.2, 0.1, 0.09, STEEL, 1.2, 1);
    at.ball(s, PIVOT.x - c * 0.7 + n * 0.28, PIVOT.y - n * 0.7 - o * c * 0.28, 0.23, [0.5, 0.1, 0.05], 1.1, 0.8);
  }
  at.ball(s, PIVOT.x, PIVOT.y, 0.09, BRASS, 1, 1);
  const nod = Math.sin(m.clock * 1.7) * 0.03;
  at.ball(s, 0.38, 1.1 + nod, 0.29, SHELL, 1.2, 0.7);
  at.ball(s, 0.22, 1.42 + nod, 0.2, FELT, 1);
  for (let i = 0; i < 3; i++) at.line(s, 0.12 + i * 0.1, 1.5, i * 0.18 - 0.05, 1.82, 0.02, 0.05, PALE, 0.9);
  at.ball(s, 0.5, 1.13 + nod, 0.13, PALE, 0.3, 0.9, 0.2);
  at.ball(s, 0.56, 1.08 + nod, 0.06, INK, 0, 0.9);
  at.limb(s, 0, 0.95, 0.3, 0.75, 0.08, 0.05, FELT, 1);
  at.limb(s, 0.3, 0.75, 0.46, 0.55, 0.05, 0.06, SHELL, 1);
}

/** The gap between the blades is the time you have: it is red, and a row of stitches from tip to tip is snipped off with every notch. */
export function shineShears(s: ShapeBatch, g: Shears, m: GuestMind): void {
  if (m.left > 0) return;
  const cut = m.since.acts;
  if (cut < 0.22) {
    const k = 1 - cut / 0.22;
    s.line(g.x - 1.6 * k, g.y + PIVOT.y, g.x + 1.6 * k, g.y + PIVOT.y, 0.09 * k, 0.02, PALE, k, 1);
    s.glow(g.x, g.y + PIVOT.y, 1.5, RED, 0.7 * k);
  }
  if (g.blades <= 0) return;
  const open = gape(g.blades) * WIDE;
  const k = 1 - gape(g.blades);
  const side = facing(g, m) < 0 ? -1 : 1;
  const x = g.x + PIVOT.x * side;
  const y = g.y + PIVOT.y;
  for (const o of [-1, 1]) {
    const a = o * open;
    const [ex, ey] = [x + Math.cos(a) * LONG * side, y + Math.sin(a) * LONG];
    s.line(x, y, ex, ey, 0.03, 0.06, RED, 0.5 + 0.5 * k, 0.8);
    s.glow(ex, ey, 0.24 + 0.2 * k, RED, 0.25 + 0.3 * k);
  }
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = open * ((2 * (i + 0.5)) / n - 1);
    const [c, v] = [Math.cos(a) * side, Math.sin(a)];
    // The light in the gap, and the stitches across the end of it.
    s.line(x + c * 0.3, y + v * 0.3, x + c * LONG * 0.94, y + v * LONG * 0.94, 0.02, (LONG * open) / n, RED, 0.1 + 0.22 * k, 0.6);
    if (i % 2 === 0) s.line(x + c * LONG, y + v * LONG - 0.75 * (open / n) * LONG, x + c * LONG, y + v * LONG + 0.75 * (open / n) * LONG, 0.055, 0.055, RED, 0.95, 0.8);
  }
  s.glow(g.x, y, 0.5 + 0.3 * k, RED, 0.12 + 0.24 * k);
}
