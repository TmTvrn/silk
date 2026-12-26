/** A draught, and whoever is blowing it: a copper face let into the wall. You see the wind by what it has picked up on the way. */
import { clamp01, vary, wrap } from "../../../../shared/math.ts";
import { ARENA, GUESTS } from "../../../../sim/tuning.ts";
import type { Draught } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { LEAF, TUFT } from "../../../engine/shapeBatch.ts";
import { INK, PALE } from "../../../palette.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";

const W = ARENA.HALF_WIDTH;
const COPPER: Rgb = [0.4, 0.2, 0.12];
const GREEN: Rgb = [0.17, 0.36, 0.33];
const BRASS: Rgb = [0.42, 0.28, 0.1];
const IRON: Rgb = [0.07, 0.075, 0.095];
const AIR: Rgb = [0.6, 0.72, 0.9];
const LINT: Rgb = [0.72, 0.68, 0.62];
/** How far in from the middle of the shaft its lips are. */
export const LIPS = W - 1.3;

/** How hard it is blowing, 0.6 to 1: it does its best when there is somebody in the air to blow at. */
export function puffOf(g: Draught, m: GuestMind, now: Senses): number {
  const near = now.taut === 0 && !now.youLost && Math.abs(now.youY - g.y) < GUESTS.DRAUGHT.HALF_HEIGHT + 1 ? 1 : 0;
  return 0.62 + 0.38 * near * m.alert;
}

export function drawDraught(s: ShapeBatch, g: Draught, m: GuestMind, now: Senses): void {
  const { side, y } = g;
  const x = side * (W + 0.1);
  const puff = puffOf(g, m, now) + 0.04 * Math.sin(m.clock * 24);
  s.limb(x + side * 0.6, y - 1.5, x + side * 0.6, y + 1.5, 0.7, 0.7, IRON, 1, 0.4);
  for (let i = 0; i < 6; i++) {
    const a = 0.6 + i * 0.75;
    s.limb(x + side * 0.3, y, x + side * (0.3 + 1.25 * Math.sin(a)), y + 1.25 * Math.cos(a), 0.3, 0.16, BRASS, 1, 0.7);
  }
  s.ball(x, y + 0.25, 0.95, GREEN, 1.1, 0.6);
  s.ball(x - side * 0.35, y - 0.3, 0.42 + 0.22 * puff, COPPER, 1.2, 0.6);
  s.limb(x - side * 0.7, y + 0.45, x - side * 1.15, y + 0.2, 0.2, 0.14, COPPER, 1.2, 0.6);
  s.ball(side * LIPS, y - 0.35, 0.26, COPPER, 1.2, 0.6);
  s.ball(side * (LIPS - 0.12), y - 0.35, 0.13, INK);
  s.ball(x - side * 0.5, y + 0.55, 0.27, PALE, 0.4, 0.6);
  s.ball(x - side * 0.6, y + 0.55 + 0.06 * Math.sign(now.youY - y), 0.12, INK);
  s.limb(x - side * 0.2, y + 0.95, x - side * 0.8, y + 0.75, 0.1, 0.07, BRASS, 1, 0.7);
}

/** Everything that is going across, from the lips outward. It opens like a fan, and is as tall as the wind is. */
export function shineDraught(s: ShapeBatch, g: Draught, m: GuestMind, now: Senses): void {
  const { side } = g;
  const { HALF_HEIGHT } = GUESTS.DRAUGHT;
  const puff = puffOf(g, m, now) * (1 - clamp01(m.left * 2));
  const t = m.clock;
  /** How far across it is, 0 at the lips, and at what height a thing that will end up at `v` is by then. */
  const height = (u: number, v: number, i: number): number =>
    g.y - 0.35 * (1 - u) + v * HALF_HEIGHT * (1 - Math.exp(-u * 5)) + 0.35 * Math.sin(u * 7 - t * 2.4 + i) * u * now.sway;
  const across = LIPS + W;
  const X = (u: number): number => side * (LIPS - u * across);

  for (let i = 0; i < 20; i++) {
    const speed = 0.85 + 0.6 * vary(g.id, i);
    const run = t * speed + vary(g.id, i + 40) * 9;
    const u = wrap(run, 1.35);
    // Every time across it takes another way.
    const v = vary(g.id + i, Math.floor(run / 1.35)) * 2 - 1;
    const long = 0.16 + 0.14 * vary(g.id, i + 70);
    const strong = (0.3 + 0.34 * vary(g.id, i + 90)) * (0.35 + 0.9 * puff);
    for (let k = 0; k < 5; k++) {
      const [a, b] = [u - long * (1 - k / 5), u - long * (1 - (k + 1) / 5)];
      if (a < 0 || b > 1) continue;
      s.ribbon(X(a), height(a, v, i), X(b), height(b, v, i), 0.09, 0.1, AIR, strong * Math.sin((k / 5) * Math.PI), strong * Math.sin(((k + 1) / 5) * Math.PI));
    }
  }
  for (let i = 0; i < 14; i++) {
    const run = t * (0.42 + 0.22 * vary(g.id, i + 120)) * (0.6 + 0.4 * puff) + vary(g.id, i + 140) * 7;
    const u = wrap(run, 1.15);
    if (u > 1) continue;
    const v = (vary(g.id + i, Math.floor(run / 1.15) + 50) * 2 - 1) * 0.92;
    const fade = Math.min(1, u * 8, (1 - u) * 8);
    const [x, y] = [X(u), height(u, v, i) + 0.25 * Math.sin(t * 5 + i * 2)];
    // Feathers, out of somebody's pillow, and lint, out of everybody's pockets.
    if (i % 3 === 0) {
      const a = side * 0.4 * Math.sin(t * 4 + i) + (side > 0 ? Math.PI : 0);
      s.cutout(LEAF, x, y, 0.42, t * 3 + i, a, LINT, fade, 0.2, 0.12);
      s.line(x - Math.cos(a) * 0.32, y - Math.sin(a) * 0.32, x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, 0.018, 0.012, PALE, 0.8 * fade);
    } else s.cutout(TUFT, x, y, 0.17 + 0.1 * vary(g.id, i), t * 2 + i, t * 3 + i, LINT, 0.9 * fade, 0.1, 0.1);
  }
  s.glow(side * (LIPS - 0.5), g.y - 0.35, 1.1, AIR, 0.16 * puff);
}
