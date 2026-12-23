/** Linen: the washing breathes by itself (that is the draught, in the wall shader). Lint comes down. Somebody is asleep in a drawer. */
import type { Rgb } from "../../engine/colour.ts";
import { LEAF } from "../../engine/shapeBatch.ts";
import type { Life } from "./life.ts";
import { habit } from "./life.ts";

const COTTON: Rgb = [0.6, 0.63, 0.7];
const WRAP: Rgb = [0.66, 0.66, 0.68];

export const linen: Life = {
  wall({ s, t, calm }, top, _f, id) {
    // One bit of lint to a storey, now and then, and it takes its time.
    const u = habit(t, 23, 15, id * 0.43);
    if (u < 0) return;
    const sway = t * 0.9 + id;
    const x = Math.sin(id * 5.1) * 5.4 + Math.sin(sway) * 1.3 * calm;
    s.cutout(LEAF, x, top + 1 - u * 15, 0.26, 0.5 + Math.sin(sway * 1.3) * 0.7, Math.cos(sway) * 0.7, COTTON, 0.5 * Math.sin(u * Math.PI), 0.1);
  },

  room({ s, t, calm, mood }, foot, open) {
    // In, a rest; out, a longer one.
    const breath = Math.pow(0.5 + 0.5 * Math.sin(t * 1.15), 1.6) * (0.4 + 0.6 * calm);
    const y = foot + 2.24;
    s.limb(-3.5, y, -2.2, y - 0.02, 0.4 + breath * 0.07, 0.34 + breath * 0.05, WRAP, 0.4, 0.1);
    for (let i = 0; i < 4; i++) s.line(-3.4 + i * 0.42, y + 0.36 + breath * 0.06, -3.32 + i * 0.42, y - 0.24, 0.02, 0.02, [0.3, 0.3, 0.34], 0.6);
    s.ball(-3.92, foot + 2.6 + breath * 0.05, 0.46, [0.74, 0.72, 0.7], 0.3, 0.1);
    for (const o of [-0.16, 0.12]) s.line(-3.99 + o, foot + 2.58 + breath * 0.05, -3.87 + o, foot + 2.56 + breath * 0.05, 0.03, 0.03, [0.06, 0.05, 0.06], 1);
    // The turned-down edge of a blanket, tucked in under the chin.
    s.limb(-3.5, y - 0.14 + breath * 0.04, -1.7, y - 0.3, 0.2, 0.26, [0.52, 0.56, 0.66], 0.4, 0.05);

    // A bare bulb on a cord. It has never quite stopped since the last door shut.
    const a = Math.sin(t * 1.25) * 0.045 * calm;
    const [lx, ly] = [0.2 + Math.sin(a) * 3.2, foot + 8.7];
    s.line(0.1, foot + 11.9, lx, ly + 0.2, 0.03, 0.03, [0.1, 0.1, 0.12], 1);
    s.ball(lx, ly, 0.2, [mood.warm[0], mood.warm[1] * 1.2, mood.warm[2] * 1.5], 0, 0, 1.6 * open);
    s.glow(lx, ly, 1.7, mood.warm, 0.34 * open * mood.lamps);

    // She has only just put the iron down.
    for (let i = 0; i < 3; i++) {
      const u = habit(t, 5.4, 3.6, i * 0.3);
      if (u >= 0) s.shade(1.7 + Math.sin(t * 0.8 + i * 2) * 0.24 * u, foot + 3.9 + u * 2.6, 0.3 + u * 0.6, 0.16 * Math.sin(u * Math.PI) * open, [0.5, 0.52, 0.56]);
    }
  }
};
