/**
 * The ballroom's chandelier. Its arms lie flat from wall to wall for one and two, and on three they are thrown up
 * like the ribs of an umbrella and there is a way round it. Three lamps down its middle count the bar for you.
 */
import { clamp, clamp01 } from "../../../../shared/math.ts";
import { ARENA } from "../../../../sim/tuning.ts";
import type { Chandelier } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import { mix3 } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { GOLD, INK, PALE, RED } from "../../../palette.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";

const W = ARENA.HALF_WIDTH;
const BRASS: Rgb = [0.4, 0.26, 0.1];
const GLASS: Rgb = [0.5, 0.55, 0.62];
const WAX: Rgb = [0.6, 0.52, 0.4];
const VELVET: Rgb = [0.22, 0.05, 0.08];

/** How far out each pair of arms goes, and how high its candle stands over the end of it. */
export const REACHES = [9.75, 6.9, 4.1] as const;
export const CANDLE = 0.95;
/** Where the lamps are on its stem, from the first of the bar. */
export const LAMPS = [1.55, 0.8, 0.05] as const;

/** How far its arms are thrown up, in radians, for them to be as wide as the game has it. */
export const liftOf = (g: Chandelier): number => Math.acos(clamp((g.x1 - g.x0) / 2 / W, 0.1, 1));

const beats = new WeakMap<GuestMind, { beat: number; at: number }>();
/** Seconds into the beat. */
export function intoBeat(g: Chandelier, m: GuestMind): number {
  const had = beats.get(m);
  if (had?.beat === g.beat) return m.clock - had.at;
  beats.set(m, { beat: g.beat, at: m.clock });
  return 0;
}
/** It gathers itself before the arms go, and shivers before they come down: 0 to 1. */
export const braced = (g: Chandelier, m: GuestMind): number => (g.beat === 0 ? 0 : clamp01((intoBeat(g, m) - 0.3) / 0.2));

export function drawChandelier(s: ShapeBatch, g: Chandelier, m: GuestMind, now: Senses): void {
  const a = liftOf(g);
  const { y } = g;
  const x = Math.sin(m.clock * 0.8) * 0.08 * now.sway + m.rock.at * 0.05;
  s.limb(x, y + 2, x, y + 15, 0.12, 0.1, VELVET, 0.8, 0.1);
  for (const reach of REACHES) for (const side of [-1, 1]) {
    const at = (r: number, off: number): [number, number] => [x + side * (r * Math.cos(a) - off * Math.sin(a)), y + r * Math.sin(a) + off * Math.cos(a)];
    const [p, q, r] = [at(0.3, 0.1), at(reach * 0.5, -0.45), at(reach, 0)];
    s.tube(...p, ...q, 0.16, 0.13, BRASS, 1.1, 0.8);
    s.tube(...q, ...r, 0.13, 0.1, BRASS, 1.1, 0.8);
    // What hangs from them is late.
    const swing = Math.sin(m.clock * 7 + reach) * 0.5 * Math.exp(-intoBeat(g, m) * 3) * now.sway;
    for (const k of [0.35, 0.6, 0.85, 1]) {
      const [dx, dy] = at(reach * k, -0.45 * Math.sin(Math.PI * k));
      s.line(dx, dy, dx + swing * 0.3, dy - 0.35, 0.02, 0.02, BRASS, 0.8);
      s.limb(dx + swing * 0.3, dy - 0.4, dx + swing * 0.6, dy - 0.85, 0.13, 0.02, GLASS, 1.4, 1);
    }
    s.limb(r[0], r[1], r[0], r[1] + 0.12, 0.3, 0.22, BRASS, 1, 0.8);
    s.limb(r[0], r[1] + 0.2, r[0], r[1] + CANDLE - 0.25, 0.11, 0.1, WAX, 0.7, 0.2, 0.15);
  }
  s.limb(x, y - 0.6, x, y + 2.1, 0.3, 0.2, BRASS, 1.1, 0.8);
  s.limb(x, y - 0.8, x, y - 1.5, 0.3, 0.03, GLASS, 1.4, 1);
  for (const lamp of LAMPS) s.ball(x, y + lamp, 0.34, BRASS, 1, 0.8);
}

/** Red, red, and gold for go. The candles count too, from the middle out: one pair, two pairs, all of them. */
export function shineChandelier(s: ShapeBatch, g: Chandelier, m: GuestMind, now: Senses): void {
  const t = intoBeat(g, m);
  const go = g.beat === 2;
  // It strikes with the beat and dies away; before the arms come down again the gold has already begun to turn.
  const struck = Math.exp(-t * 4);
  const turning = go ? braced(g, m) : 0;
  const light = go ? mix3(GOLD, RED, turning) : RED;
  const { y } = g;
  LAMPS.forEach((lamp, i) => {
    const on = i <= g.beat;
    if (!on) return void s.ball(0, y + lamp, 0.27, INK, 0, 0.6, 0, 0.9);
    const now1 = i === g.beat ? struck : 0;
    s.ball(0, y + lamp, 0.27, mix3(light, PALE, 0.1 + 0.4 * now1), 0, 0, 1 + now1, 1);
    s.glow(0, y + lamp, 0.7 + 1.3 * now1, light, 0.3 + 0.5 * now1);
  });
  const a = liftOf(g);
  REACHES.forEach((reach, pair) => { for (const side of [-1, 1]) {
    // The last to be lit is the outermost, and until it is its turn it only smoulders.
    const lit = REACHES.length - 1 - pair <= g.beat;
    const [x, top] = [side * reach * Math.cos(a), y + reach * Math.sin(a) + CANDLE];
    // The flames lie back from the way they have just been thrown.
    const lean = -side * struck * 0.25 * (g.beat === 1 ? 0 : 1) * now.sway + Math.sin(m.clock * 13 + reach * side) * 0.03;
    if (!lit) {
      s.ball(x, top + 0.03, 0.05, RED, 0, 0, 0.5);
      s.glow(x, top + 0.05, 0.35, RED, 0.2);
      continue;
    }
    const tall = 0.6 + 0.07 * Math.sin(m.clock * 17 + reach) + 0.3 * struck;
    s.limb(x, top, x + lean, top + tall, 0.14, 0.015, mix3(light, GOLD, 0.35), 0, 0, 1.3, 0.9);
    s.ball(x, top + 0.04, 0.05, PALE, 0, 0, 1.4);
    s.glow(x, top + 0.2, 1 + 0.8 * struck, light, 0.34 + 0.3 * struck);
  } });
  if (go) {
    // Where the way through is, and which way to go in it: the same mark that runs up your line.
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const k = (t * 1.9 + i / 3) % 1;
      const [x, up] = [side * (W + g.x1) / 2, y - 1.8 + 3.6 * k];
      const bright = Math.sin(k * Math.PI) * (1 - turning) * clamp01(t * 12);
      for (const arm of [-1, 1]) {
        s.line(x, up + 0.45, x + arm * 0.8, up, 0.07, 0.05, GOLD, 0.85 * bright, 0.8);
        s.glowLine(x, up + 0.45, x + arm * 0.8, up, 0.4, 0.4, GOLD, 0.2 * bright);
      }
    }
    return;
  }
  // Every point under it, and it is all points.
  const half = (g.x1 - g.x0) / 2;
  s.glowLine(-half, y - 0.9, half, y - 0.9, 0.8, 0.8, RED, 0.1 + 0.2 * struck);
}
