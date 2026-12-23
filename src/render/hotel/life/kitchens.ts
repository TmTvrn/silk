/** Kitchens: the fans still turn, one of them only just. Something has been simmering for sixty years. */
import type { Rgb } from "../../engine/colour.ts";
import type { Life } from "./life.ts";
import { flame, habit, ring, TAU } from "./life.ts";

const BLADE: Rgb = [0.052, 0.048, 0.046];
const STEAM: Rgb = [0.34, 0.35, 0.32];
const TIN: Rgb = [0.2, 0.17, 0.15];

/** Each painted storey's fan: where it is, how big, how fast. As in floors/kitchens.ts. */
export const FANS = [{ x: -1.6, r: 3.1, rate: 0.55 }, { x: 1.8, r: 2.5, rate: 0 }, { x: -2.4, r: 3.1, rate: -0.34 }] as const;

/** It tries, every few seconds; it gets a third of the way to the next blade, thinks better of it, and falls back. */
function stuck(t: number): number {
  const u = habit(t, 6.4, 2.6, 0);
  if (u < 0) return 0;
  const push = u < 0.16 ? Math.sin((u / 0.16) * 1.57) : Math.exp(-(u - 0.16) * 5) * Math.cos((u - 0.16) * 9);
  return push * 0.34;
}

export const kitchens: Life = {
  wall({ s, t, calm }, top, f, id) {
    const fan = FANS[f];
    if (!fan) return;
    const { x, r, rate } = fan;
    const y = top - 6.6;
    // A bearing has gone: once in every turn it catches.
    const go = t * rate * (0.4 + 0.6 * calm) + id;
    const a0 = rate ? go + Math.sin(go) * 0.16 : stuck(t + id * 3) * calm + f;
    for (let i = 0; i < 5; i++) {
      const a = a0 + (i / 5) * TAU;
      const [c, k] = [Math.cos(a), Math.sin(a)];
      s.limb(x + c * r * 0.2, y + k * r * 0.2, x + c * r * 0.74, y + k * r * 0.74, r * 0.08, r * 0.23, BLADE, 0.35, 0.25);
    }
    s.ball(x, y, 0.5, [0.075, 0.07, 0.068], 0.6, 0.6);
    s.ball(x, y, 0.16, [0.14, 0.12, 0.1], 0.4, 0.8);
    // The flue has a joint that never did fit.
    for (let i = 0; i < 2; i++) {
      const u = habit(t, 7.3, 5.2, i * 0.5 + f * 0.31);
      if (u >= 0) s.shade(7.9 - u * 1.7, top - 6.1 + u * 2.6, 0.35 + u * 1.3, 0.2 * Math.sin(u * 3.14) * calm, STEAM);
    }
  },

  room(m, foot, open) {
    const { s, t, calm, mood } = m;
    flame(m, 1.12, foot + 4.24, 0.13, 1, open);
    // Embers settle: brighter, dimmer, brighter.
    const e = 0.75 + (Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3) * 0.4) * 0.25 * calm;
    s.glow(-3.2, foot + 2.9, 2.1, mood.warm, 0.3 * e * open * mood.lamps);
    // The lid lifts, twice or three times, and is let down again.
    const u = (t % 6.8) - 4.6;
    const hop = Math.max(0, ring(u, 13, 1.7)) * 0.2 * calm;
    s.limb(-3.75, foot + 5.72, -2.85, foot + 5.72, 0.36, 0.36, TIN, 0.6, 0.6);
    s.line(-4.36, foot + 5.94, -4.1, foot + 5.94, 0.06, 0.06, TIN, 1);
    s.line(-2.5, foot + 5.94, -2.24, foot + 5.94, 0.06, 0.06, TIN, 1);
    s.limb(-3.95, foot + 6.12 + hop * 1.5, -2.65, foot + 6.12 + hop, 0.07, 0.07, [0.3, 0.25, 0.22], 0.7, 1);
    s.ball(-3.3, foot + 6.27 + hop * 1.25, 0.1, [0.3, 0.25, 0.22], 0.7, 1);
    for (let i = 0; i < 3; i++) {
      const v = habit(t, 6.8, 3, i * 0.12 + 0.3);
      if (v >= 0) s.shade(-3.1 + Math.sin(v * 4 + i) * 0.3, foot + 6.3 + v * 1.7, 0.3 + v * 0.6, 0.24 * Math.sin(v * 3.14) * open, STEAM);
    }
  }
};
