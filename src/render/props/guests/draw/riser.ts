import { clamp, vary } from "../../../../shared/math.ts";
import type { Riser } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { GOLD, INK, PALE } from "../../../palette.ts";
import { Frame } from "../../frame.ts";
import type { GuestMind } from "../mind.ts";
import type { Senses } from "../../senses.ts";

const FUR: Rgb = [0.5, 0.42, 0.32];
const GOWN: Rgb = [0.32, 0.33, 0.46];
const KNIT: Rgb = [0.5, 0.27, 0.2];
const WING: Rgb = [0.8, 0.68, 0.5];
const at = new Frame();

/** Somebody you let out, asleep, in a nightgown and a scarf, going up. (x, y) is her hem. */
export function drawRiser(s: ShapeBatch, g: Riser, m: GuestMind): void {
  const { clock: t } = m;
  const beat = t * (g.shy > 0 || g.outside > 0 ? 12 : 6.5);
  const drift = clamp(m.vx / 9, -1, 1);
  const open = 0.8 + 0.2 * Math.cos(beat);
  at.set(g.x, g.y - 0.15 - 0.14 * Math.sin(beat), 0.05 * Math.sin(t * 0.9) - 0.16 * drift);
  const [x, y] = [at.X(0, 1.75), at.Y(0, 1.75)];
  for (const side of [-1, 1]) {
    s.wing(x, y - 0.3, side * 1.5 * open, -1.1, side * 0.35, 0.95, true, 0, Math.sin(beat - 0.5) * 0.4, m.id + 1, WING, 1);
    s.wing(x, y, side * 2.1 * open, 1.5, side * -0.35, 1.25, false, 0, Math.sin(beat) * 0.4, m.id, WING, 1);
  }
  // Three flounces, each a little behind the last.
  for (let i = 0; i < 3; i++) {
    const sway = 0.07 * Math.sin(t * 1.4 - i * 0.9) * (i + 1) - drift * 0.1 * i;
    at.limb(s, sway - 0.16 - i * 0.08, 1.6 - i * 0.5, sway - 0.28 - i * 0.12, 1.2 - i * 0.5, 0.3, 0.32, GOWN, 1);
    at.limb(s, sway + 0.16 + i * 0.08, 1.6 - i * 0.5, sway + 0.28 + i * 0.12, 1.2 - i * 0.5, 0.3, 0.32, GOWN, 1);
    at.line(s, sway - 0.5 - i * 0.14, 1.0 - i * 0.5, sway + 0.5 + i * 0.14, 1.0 - i * 0.5, 0.05, 0.05, PALE, 0.8);
  }
  for (const side of [-1, 1]) {
    at.ball(s, side * 0.24, -0.22 + 0.06 * Math.sin(t * 2.2 + side), 0.14, [0.6, 0.3, 0.28]);
    at.limb(s, side * 0.34, 1.75, side * 0.75, 1.5, 0.15, 0.2, GOWN);
    at.limb(s, side * 0.75, 1.5, side * 0.92, 1.78, 0.09, 0.09, FUR);
    at.line(s, side * 0.15, 2.7, side * 0.75, 3.1 + 0.05 * Math.sin(t * 1.9 + side), 0.05, 0.02, FUR, 1);
  }
  at.ball(s, 0, 2.42, 0.42, FUR, 1);
  for (const side of [-1, 1]) {
    // Asleep, and smiling.
    at.line(s, side * 0.09, 2.4, side * 0.19, 2.34, 0.03, 0.03, INK, 1);
    at.line(s, side * 0.19, 2.34, side * 0.29, 2.4, 0.03, 0.03, INK, 1);
    at.line(s, 0, 2.2, side * 0.1, 2.24, 0.022, 0.018, INK, 1);
  }
  at.limb(s, -0.3, 2.02, 0.3, 2.02, 0.16, 0.16, KNIT, 1);
  let [u, v] = [0.25, 1.9];
  for (let i = 0; i < 4; i++) {
    const [u1, v1] = [u + 0.36, v - 0.2 + 0.16 * Math.sin(t * 3.1 - i)];
    at.limb(s, u, v, u1, v1, 0.13, 0.12, KNIT);
    [u, v] = [u1, v1];
  }
  at.limb(s, -0.94, 1.86, -0.94, 2.16, 0.06, 0.06, PALE, 0.6, 0.2, 0.3);
  at.limb(s, -0.94, 2.24, -0.94, 2.4, 0.07, 0.02, GOLD, 0, 0, 1.5);
}

/** Gold, for something worth holding on to: it is about her like breath, and falls off her as dust. */
export function shineRiser(s: ShapeBatch, g: Riser, m: GuestMind, now: Senses): void {
  const { clock: t } = m;
  const slow = 0.5 + 0.5 * Math.sin(t * 2);
  const held = now.toYou(g.x, g.y) < 0.9 && g.shy <= 0 ? 1 : 0;
  s.glow(g.x, g.y + 1.2, 4 + 0.4 * slow, GOLD, 0.13 + 0.05 * slow + 0.08 * held);
  s.glow(g.x, g.y, 1.2, GOLD, (0.16 + 0.2 * slow) * m.alert * (1 - held));
  for (let i = 0; i < 12; i++) {
    const u = (t * (0.3 + 0.2 * vary(i, 1)) + vary(i, 2)) % 1;
    const x = g.x + (vary(i, 3) - 0.5) * 3 + 0.3 * Math.sin(t * 2 + i);
    s.glow(x, g.y + 2.2 - u * (3.4 + 3 * held), 0.12, i % 3 ? GOLD : PALE, 0.9 * Math.sin(u * Math.PI));
  }
}
