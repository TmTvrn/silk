/** Where a tight line has got to in cutting something strung across the shaft, and what the cut looks like. The drawings and the puppets agree about it here. */
import { clamp, clamp01, lerp, vary } from "../../../../shared/math.ts";
import { LINE } from "../../../../sim/tuning.ts";
import type { Cloth, Sheet } from "../../../../sim/types.ts";
import { mix3 } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { BONE, GOLD, PALE } from "../../../palette.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";

/** How far above and below where the game has it a cloth reaches. */
export const TOP = 1.15;
export const HEM = -1.25;
/** Where each has been cut. It stays there when the line has gone. */
const cuts = new WeakMap<GuestMind, number>();

/** Where your line crosses it, now or when it last did any harm. */
export function cutAt(g: Sheet | Cloth, m: GuestMind, now: Senses): number {
  const had = cuts.get(m);
  const pulls = m.left === 0 && now.taut >= LINE.TAUT && now.youY < g.y;
  if (!pulls || g.cut <= 0) return had ?? (g.x0 + g.x1) / 2;
  const x = now.youX + (now.mouthX - now.youX) * clamp01((g.y - now.youY) / Math.max(1, now.mouthY - now.youY));
  const to = clamp(x, g.x0 + 0.4, Math.max(g.x0 + 0.4, g.x1 - 0.4));
  // The first touch decides, and after that it only follows.
  const at = had === undefined ? to : had + (to - had) * Math.min(1, now.dt * 5);
  cuts.set(m, at);
  return at;
}

/** Somebody else cut it, over there. */
export const cutBy = (m: GuestMind, x: number): void => void cuts.set(m, x);
export const wasCutAt = (m: GuestMind): number => cuts.get(m) ?? m.last.x;

/** How far along the cloth feels it. More than the widest it gapes, or the stitches beside the cut would fold over each other. */
export const PUCKERS = 2;
/** How much of that goes into lifting the hem. */
export const LIFTS = 0.25;
/** How far each side of the cut has drawn back, `v` of the way down the cloth: a long tear, widest at the hem. By the end it is wider than you are, so that there is no doubt who is winning. */
export function gape(cut: number, v: number): number {
  const c = clamp01(cut);
  if (c <= 0) return 0;
  const k = (v - (1 - c * 1.02)) / (c * 1.02);
  return k <= 0 ? 0 : (0.14 + 1.5 * c) * Math.pow(k, 0.8);
}

/** Gold, because it is an opening: hot where the line is, and along both sides of what it has done. */
export function shineCut(s: ShapeBatch, g: Sheet | Cloth, m: GuestMind, now: Senses): void {
  if (g.cut <= 0) return;
  const x = cutAt(g, m, now);
  const k = 1 - clamp01(m.left * 9);
  if (k <= 0) return;
  // Through: a flash of it, and then there is no edge to show.
  if (m.left > 0) return s.glowLine(x, g.y + TOP, x, g.y + HEM, 1.4, 1.8, GOLD, 0.7 * k);
  const cut = clamp01(g.cut);
  const y = (v: number): number => g.y + lerp(TOP, HEM, v);
  const top = 1 - cut;
  const hot = mix3(GOLD, PALE, 0.35);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const [a, b] = [top + (cut * i) / 7, top + (cut * (i + 1)) / 7];
      const [ax, bx] = [x + side * gape(cut, a), x + side * gape(cut, b)];
      const [ay, by] = [y(a) + LIFTS * gape(cut, a), y(b) + LIFTS * gape(cut, b)];
      s.line(ax, ay, bx, by, 0.045, 0.045, hot, 0.9 * k, 0.7);
      // Every thread that has gone sticks out into the gap, and shakes.
      const own = vary(m.id, i + (side > 0 ? 20 : 0));
      const [fx, fy] = [lerp(ax, bx, own), lerp(ay, by, own)];
      s.line(fx, fy, fx - side * (0.05 + 0.3 * own * own) * (0.4 + cut), fy - 0.22 * own + Math.sin(m.clock * 21 + i * 2.1) * 0.07, 0.016, 0.006, BONE, 0.8 * k, 0.2);
    }
  }
  s.glowLine(x, y(top), x, y(1), 0.35, 0.5 + 0.6 * cut, GOLD, (0.16 + 0.2 * cut) * k);
  s.glow(x, y(top), 0.75 + 0.15 * Math.sin(m.clock * 40), GOLD, 0.6 * k);
  s.ball(x, y(top), 0.09, PALE, 0, 0, 1.4, k);
}
