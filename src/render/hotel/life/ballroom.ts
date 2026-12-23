/** Ballroom: the glass trembles, and one of the mirrors remembers an evening. */
import { clamp01 } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { DROP, LEAF } from "../../engine/shapeBatch.ts";
import { CANDLES } from "../doorways/ballroom.ts";
import type { Life } from "./life.ts";
import { flame, habit } from "./life.ts";
import { beat, blink, during, little } from "./little.ts";

const GHOST: Rgb = [0.4, 0.42, 0.44];
const ROSE: Rgb = [0.72, 0.6, 0.65];
const ASH: Rgb = [0.62, 0.61, 0.68];
const SOOT: Rgb = [0.09, 0.07, 0.09];
const CUT: Rgb = [0.5, 0.52, 0.56];
/** The strings of glass in the shaft: how far each hangs. As in floors/ballroom.ts. */
export const STRINGS = [5, 7.6, 10.2, 6.3, 8.9] as const;

/** A moth's: the long one, the round one under it, and the eye that was meant to frighten somebody. */
function wing(s: ShapeBatch, x: number, y: number, a: number, side: number, c: Rgb, alpha: number): void {
  for (const [turn, l] of [[a - 1, 0.62], [a, 0.98]] as const) {
    s.cutout(LEAF, x + side * Math.cos(turn) * l * 0.8, y + Math.sin(turn) * l * 0.8, l, 0.2, side > 0 ? turn : Math.PI - turn, c, alpha, 0.3);
  }
  const [ex, ey] = [x + side * Math.cos(a) * 0.95, y + Math.sin(a) * 0.95];
  s.ball(ex, ey, 0.17, SOOT, 0, 0.2, 0, alpha);
  s.ball(ex, ey, 0.09, CUT, 0, 0.4, 0, alpha);
}

export const ballroom: Life = {
  wall(m, top, f, id) {
    const { s, t, calm } = m;
    // Two on each side; the same ones have been lit for a very long time.
    for (const side of [-1, 1]) if ((f + (side > 0 ? 1 : 0)) % 2 === 0) for (const o of [-1, 1]) flame(m, side * 5 + o * 0.62, top - 6.1, 0.12, id * 7 + side + o * 2, 0.8);

    // They are not in the room. They are only in the glass.
    const u = habit(t, 24, 9, id * 0.41);
    if (u < 0 || f === 0) return;
    const k = clamp01(Math.sin(u * Math.PI) * 1.6) * 0.17;
    const turn = u * 9 * (0.4 + 0.6 * calm);
    const [x, y] = [Math.sin(u * 5.4) * 1.7, top - 9.6 + Math.abs(Math.sin(turn * 1.5)) * 0.14];
    for (const o of [-1, 1]) {
      const px = x + o * Math.cos(turn) * 0.5;
      s.shade(px, y + 2.5, 0.42, k * 1.3, GHOST);
      s.shade(px, y + 1.2, 0.8, k, GHOST);
      s.shade(px - Math.sin(turn) * 0.24, y - 0.1, o > 0 ? 1.25 : 0.8, k, GHOST);
    }
  },

  /** The sweeper has always wanted to know what they were for. */
  room(m, foot, open, seen) {
    const { s, t, calm } = m;
    CANDLES.forEach(([x, y], i) => flame(m, x, foot + y, 0.11, i * 3, open));

    const LEAP = 2.35;
    const u = clamp01((seen - LEAP) / 0.85);
    const flat = during(seen, LEAP + 0.85, 4.1, 0.12);
    const ready = during(seen, LEAP - 0.45, LEAP, 0.12);
    const back = beat(seen, 5.2, 6.2);
    const x = 1.9 - u * 3.9 + back * 2.9;
    const air = Math.sin(u * Math.PI) * 1.9;
    const y = foot + 0.5 + air;
    // Two good ones, off the top of the heap. A try; another; and then a run at it.
    const on = beat(seen, 0.3, 0.8);
    const beats = u > 0 && u < 1 ? Math.sin(seen * 24) * 0.7 * (0.4 + 0.6 * calm) : Math.sin((seen - 1) * 9) * during(seen, 1, 1.9) * 0.55;
    const off = beat(seen, LEAP + 0.85, 4.3);
    for (const o of [-1, 1]) {
      const a = 0.9 + beats + ready * 0.6 - flat * 0.6;
      wing(s, x + o * (0.34 + off * 0.6), y + 0.95 - off * 0.8, a * on, o, o > 0 ? ROSE : ASH, on);
    }
    const sad = during(seen, 4.7, 5.6, 0.3);
    little(s, {
      x, y, k: 1.35, dir: back > 0.01 ? 0.8 : flat > 0.4 || seen > LEAP + 1 ? 0 : -0.6, walk: back * 1.4, heed: u > 0 && u < 1 ? 0.8 : -sad,
      low: ready * 0.8 + flat * 1.35 - (u > 0 && u < 0.6 ? 0.5 : 0) + sad * 0.3, tilt: (u > 0 && u < 1 ? 0.3 - u * 0.5 : 0), wide: (1 - flat * 0.92) * blink(t, 4) * (1 + air * 0.12),
      hands: off > 0.1 ? undefined : [x - 0.62, y + 1.1 + beats * 0.3, x + 0.62, y + 1.1 + beats * 0.3]
    });
    for (let i = 0; i < 3; i++) if (flat > 0) s.shade(x + (i - 1) * (0.5 + (seen - LEAP) * 0.5), foot + 0.6 + (seen - LEAP) * 0.2, 0.5, 0.18 * flat, [0.3, 0.26, 0.28]);
  },

  hung({ s, t, calm }, top, id) {
    // A glint goes along the glass, from one string to the next.
    STRINGS.forEach((l, i) => {
      const u = habit(t, 11, 1.5, 0.1 * i + id * 0.3);
      const a = Math.sin(t * 0.8 + i * 1.3) * 0.05 * calm;
      s.cutout(DROP, 3.2 + i * 1.15 + Math.sin(a) * 0.3, top - l - 0.34, 0.34, t * 0.3 * (0.3 + 0.7 * calm) + i * 1.7, a, CUT, 1, 2);
      if (u >= 0) s.glow(3.2 + i * 1.15, top - 0.8 - u * (l - 0.8), 0.42, [0.8, 0.86, 1], 0.34 * Math.sin(u * Math.PI));
    });
  }
};
