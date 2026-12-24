/** Kitchens: the fans still turn, one of them only just. */
import { clamp01 } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { LEAF } from "../../engine/shapeBatch.ts";
import type { Life } from "./life.ts";
import { flame, habit, ring, TAU } from "./life.ts";
import { beat, blink, during, little } from "./little.ts";

const BLADE: Rgb = [0.052, 0.048, 0.046];
const STEAM: Rgb = [0.34, 0.35, 0.32];
const SPOON: Rgb = [0.34, 0.23, 0.15];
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
  wall({ s, t, calm, piece }, top, f, id) {
    const fan = FANS[f];
    if (!fan) return;
    const { x, r, rate } = fan;
    const y = top - 6.6;
    // A bearing has gone: once in every turn it catches.
    const go = t * rate * (0.4 + 0.6 * calm) + id;
    const a0 = rate ? go + Math.sin(go) * 0.16 : stuck(t + id * 3) * calm + f;
    // One of the finished one's blades points straight up.
    piece("fan", { x, y, angle: a0 - TAU / 4, size: r * 0.95, light: 0.8 }, () => {
      for (let i = 0; i < 5; i++) {
        const a = a0 + (i / 5) * TAU;
        const [c, k] = [Math.cos(a), Math.sin(a)];
        s.limb(x + c * r * 0.2, y + k * r * 0.2, x + c * r * 0.74, y + k * r * 0.74, r * 0.08, r * 0.23, BLADE, 0.35, 0.25);
      }
      s.ball(x, y, 0.5, [0.075, 0.07, 0.068], 0.6, 0.6);
      s.ball(x, y, 0.16, [0.14, 0.12, 0.1], 0.4, 0.8);
    });
    // The flue has a joint that never did fit.
    for (let i = 0; i < 2; i++) {
      const u = habit(t, 7.3, 5.2, i * 0.5 + f * 0.31);
      if (u >= 0) s.shade(7.9 - u * 1.7, top - 6.1 + u * 2.6, 0.35 + u * 1.3, 0.2 * Math.sin(u * 3.14) * calm, STEAM);
    }
  },

  /** The chef has one customer, and something has been simmering for him for sixty years. It wants a leaf. */
  room(m, foot, open, seen) {
    const { s, t, calm, mood } = m;
    flame(m, 1.12, foot + 4.24, 0.13, 1, open);
    // Embers settle: brighter, dimmer, brighter.
    const e = 0.75 + (Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3) * 0.4) * 0.25 * calm;
    s.glow(-3.2, foot + 2.9, 2.1, mood.warm, 0.3 * e * open * mood.lamps);

    const top = foot + 5.32;
    const lifted = during(seen, 1.1, 4.1, 0.35);
    const taste = during(seen, 1.9, 2.5, 0.3);
    const no = during(seen, 2.75, 3.2, 0.1);
    const salt = during(seen, 3.4, 3.9, 0.3);
    const [lx, ly] = [-3.5 + lifted * 0.1, foot + 6.12 + lifted * 0.95 + ring(seen - 4.36, 24, 7) * 0.05];
    for (let i = 0; i < 4; i++) {
      const u = habit(t, 3.2, 2.6, i * 0.25);
      if (u >= 0) s.shade(-3.3 + Math.sin(u * 4 + i) * 0.3, top + 0.9 + u * 1.7, 0.3 + u * 0.6, (0.06 + 0.22 * lifted) * Math.sin(u * Math.PI) * open, STEAM);
    }
    const x = -2.1 - taste * 0.2;
    // Round, and round; until he sees that somebody has come.
    const stir = t * 3.4;
    const busy = 1 - beat(seen, 0.6, 0.95) + beat(seen, 5, 5.4);
    const [sx, sy] = [-3.1 + Math.cos(stir) * 0.2 * busy + taste * 0.62, top + 0.62 + taste * 0.42 + Math.sin(stir) * 0.05 * busy];
    s.limb(-3.75, foot + 5.72, -2.85, foot + 5.72, 0.36, 0.36, TIN, 0.6, 0.6);
    for (const o of [-4.23, -2.37]) s.line(o - 0.13, foot + 5.94, o + 0.13, foot + 5.94, 0.06, 0.06, TIN, 1);
    little(s, {
      x, y: top, k: 1.05, dir: busy > 0.5 ? -0.9 : no > 0.05 ? Math.sin(seen * 15) * 0.6 * no : taste + salt > 0.2 ? -0.8 : 0, tilt: taste * 0.14,
      low: taste * 0.2 + during(seen, 4.5, 4.75, 0.15) * 0.35, wide: blink(t, 3) * (1 - during(seen, 2.2, 2.9) * 0.75),
      hands: [salt > 0.05 ? -3.2 : lx + 0.42, salt > 0.05 ? top + 1.35 : ly - 0.03, salt > 0.05 ? lx + 0.55 : sx, salt > 0.05 ? ly : sy + 0.2]
    });
    // The bowl of the spoon goes down into the pot, and comes up to where his mouth must be.
    const dip = sy - 0.3 + taste * 0.42;
    s.limb(sx + 0.02, sy + 0.22, sx - 0.2 + taste * 0.42, dip, 0.035, 0.03, SPOON, 0.4, 0.2, 0, open);
    if (taste > 0.1) s.ball(sx - 0.18 + taste * 0.42, dip, 0.085, SPOON, 0.4, 0.3);
    // He was given the hat by the last one.
    for (const [u, v, r] of [[-0.17, 1.24, 0.17], [0.15, 1.27, 0.18], [0, 1.36, 0.18]] as const) s.ball(x + u, top + v - during(seen, 4.5, 4.75, 0.15) * 0.3, r, [0.58, 0.55, 0.51], 0.3, 0.05);
    s.limb(x - 0.18, top + 1.04 - during(seen, 4.5, 4.75, 0.15) * 0.3, x + 0.18, top + 1.04 - during(seen, 4.5, 4.75, 0.15) * 0.3, 0.09, 0.09, [0.5, 0.47, 0.44], 0.3, 0.05);
    const fall = clamp01((seen - 3.75) / 0.4);
    if (salt > 0.05 && fall < 1) s.cutout(LEAF, -3.2 + Math.sin(fall * 4) * 0.08, top + 1.3 - fall * fall * 0.8, 0.2, seen * 3, 1.2 + fall, [0.2, 0.17, 0.08], salt, 0.2);
    // The lid goes on last, over his arm if need be.
    s.limb(lx - 0.62, ly + lifted * 0.34, lx + 0.66, ly, 0.07, 0.07, [0.3, 0.25, 0.22], 0.7, 1);
    s.ball(lx + 0.02, ly + 0.15 + lifted * 0.17, 0.1, [0.3, 0.25, 0.22], 0.7, 1);
  }
};
