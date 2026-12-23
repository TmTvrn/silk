/** Ballroom: the glass trembles, and one of the mirrors remembers an evening. */
import { clamp01 } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { DROP, LEAF } from "../../engine/shapeBatch.ts";
import { CANDLES } from "../doorways/ballroom.ts";
import type { Life } from "./life.ts";
import { flame, habit } from "./life.ts";

const GHOST: Rgb = [0.4, 0.42, 0.44];
const CUT: Rgb = [0.5, 0.52, 0.56];
/** The strings of glass in the shaft: how far each hangs. As in floors/ballroom.ts. */
export const STRINGS = [5, 7.6, 10.2, 6.3, 8.9] as const;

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

  room(m, foot, open) {
    const { s, t, calm } = m;
    CANDLES.forEach(([x, y], i) => flame(m, x, foot + y, 0.11, i * 3, open));
    // One wing slides off the heap, now and then, and has to be swept up again.
    const u = habit(t, 9, 2.4, 0.4);
    if (u < 0) return;
    const fall = u * u;
    s.cutout(LEAF, 2.5 - u * 2.3, foot + 1.75 - fall * 1.5 + Math.sin(u * 9) * 0.1 * calm, 0.36, 0.4 + u * 2.4, 0.5 + u * 1.6, [0.66, 0.6, 0.62], Math.min(1, (1 - u) * 6), 0.4);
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
