import type { Cocoon } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD } from "../palette.ts";

/**
 * One of the other twenty-four, put away. A small face, and something warm
 * still going on inside. `near` is 0..1 as you come up to it.
 */
export function drawCocoon(s: ShapeBatch, c: Cocoon, t: number, near: number): void {
  const breath = Math.sin(t * 1.5 + c.id * 1.7);
  const turn = Math.sin(t * 0.7 + c.id * 2.3) * 0.1;
  const { y } = c;
  const x = c.x + turn * 0.5;
  // Hung by one thread, from out of sight.
  s.line(x, y + 0.9, c.x, y + 13, 0.032, 0.02, BONE, 0.75, 0.05, 0);
  if (c.open) {
    const dull: Rgb = [0.4, 0.37, 0.34];
    s.shade(x, y, 1.1, 0.35);
    s.limb(x, y + 0.75, x, y + 0.45, 0.16, 0.34, dull, 0.5, 0);
    for (const o of [-1, 1]) {
      s.limb(x + o * 0.2, y + 0.5, x + o * 0.46, y - 0.3, 0.2, 0.17, dull, 0.5, 0);
      s.limb(x + o * 0.46, y - 0.3, x + o * (0.3 + turn), y - 0.85, 0.17, 0.05, dull, 0.5, 0);
      s.line(x + o * 0.3, y - 0.8, x + o * 0.55 + turn, y - 1.4, 0.022, 0.012, BONE, 0.6);
    }
    s.glow(x, y - 0.1, 0.6, GOLD, 0.05);
    return;
  }
  const r = 0.62 * (1 + breath * 0.035);
  s.shade(x, y, 1.5, 0.45);
  s.glow(x, y, 2.3, GOLD, 0.13 + 0.05 * breath + 0.2 * near);
  const silk = mix3([0.66, 0.58, 0.47], GOLD, 0.12 + 0.2 * near);
  s.limb(x, y + 0.92, x, y + 0.5, 0.13, r * 0.78, silk, 0.6, 0.05, 0.1);
  s.limb(x, y + 0.42, x + turn, y - 0.42, r, r * 0.86, silk, 0.6, 0.05, 0.12 + 0.05 * breath + 0.14 * near);
  s.limb(x + turn, y - 0.5, x + turn * 1.5, y - 1.08, r * 0.78, 0.14, silk, 0.6, 0.05, 0.1);
  for (let i = 0; i < 7; i++) {
    const v = 0.62 - i * 0.26;
    const w = r * Math.sqrt(Math.max(0.05, 1 - Math.pow((v + 0.05) / 1.12, 2))) * 0.96;
    if (i === 1 || i === 2) continue;
    s.line(x - w, y + v - 0.05, x + turn * 0.4, y + v - 0.13, 0.026, 0.026, [0.26, 0.21, 0.16], 0.75);
    s.line(x + turn * 0.4, y + v - 0.13, x + w, y + v + 0.05, 0.026, 0.026, [0.26, 0.21, 0.16], 0.75);
  }
  // The face, where the wrapping stops. It looks round when it hears you.
  const fx = x + turn * 1.4;
  s.ball(fx, y + 0.28, 0.4, [0.13, 0.09, 0.07], 0.2, 0);
  s.ball(fx, y + 0.24, 0.33, [0.86, 0.79, 0.68], 0.5, 0.1, 0.14 + 0.1 * near);
  const awake = near > 0.35 && Math.sin(t * 0.9 + c.id) > -0.96;
  for (const o of [-1, 1]) {
    if (awake) s.ball(fx + o * 0.13, y + 0.27, 0.06, [0.02, 0.015, 0.02], 0, 0.8);
    else s.line(fx + o * 0.13 - 0.055, y + 0.25, fx + o * 0.13 + 0.055, y + 0.25, 0.022, 0.022, [0.05, 0.03, 0.03], 1);
  }
}
