/** Winter Garden: it is raining on the other side of the glass, in fits and starts. The tree is not finished dying. */
import { smooth } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { LEAF } from "../../engine/shapeBatch.ts";
import type { Life } from "./life.ts";
import { habit } from "./life.ts";

const DRY: Rgb = [0.2, 0.15, 0.1];
const WATER: Rgb = [0.6, 0.86, 0.8];
/** The panes the rain finds its way down, across the wall. */
const RUNS = [-8.3, -4.7, -0.6, 3.4, 6.9] as const;

export const garden: Life = {
  wall({ s, t, calm }, top, f, id) {
    RUNS.forEach((x, i) => {
      const u = habit(t, 9 + i * 1.7, 5.4, i * 0.23 + id * 0.17);
      if (u < 0) return;
      // It waits at every bar until there is enough of it, and then goes.
      const step = u * 4;
      const at = (Math.floor(step) + smooth(Math.max(0, (step % 1) * 1.8 - 0.8))) / 4;
      const y = top - 0.4 - ((f * 3 + i * 5) % 3) * 3.25 - at * 6.5;
      const k = 0.26 * Math.sin(u * Math.PI);
      s.line(x, y, x + Math.sin(y * 2.4) * 0.1, y + 1.5, 0.035, 0.012, WATER, k, 0.6, 0);
      s.ball(x, y, 0.075, WATER, 0.4, 2, 0, k * 2);
    });
    // There cannot be many left.
    const u = habit(t, 27, 9, id * 0.61);
    if (u < 0) return;
    const sway = u * 13;
    s.cutout(LEAF, (f % 2 ? 4 : -4) + Math.sin(sway) * 1.7 * (0.3 + 0.7 * calm), top - 4 - u * 11 + Math.cos(sway * 2) * 0.24, 0.4, 0.5 + Math.sin(sway) * 0.9, Math.cos(sway) * 0.8, DRY, Math.min(1, u * 8, (1 - u) * 5), 0.2);
  },

  room({ s, t, calm }, foot, open, seen) {
    // It has been saving this one until somebody was looking.
    const u = Math.min(1, Math.max(0, seen - 1.1) / 4.2);
    const drop = u * u * (3 - 2 * u);
    const sway = u * 9;
    const x = 1.05 + Math.sin(sway) * 0.9 * (1 - u * 0.5) * (0.4 + 0.6 * calm);
    const hang = seen < 1.1 ? Math.sin(t * 3) * 0.12 * calm : 0;
    s.cutout(LEAF, x, foot + 6.2 - drop * 5.8, 0.34, u < 1 ? Math.sin(sway) * 0.9 : 1.1, -0.9 + hang + Math.cos(sway) * 0.6, DRY, open, 0.3);
    for (let i = 0; i < 3; i++) {
      const v = habit(t, 4.6, 2.8, i * 0.34);
      if (v >= 0) s.line(-2.7 + i * 2.6, foot + 10.6 - v * 7.6, -2.7 + i * 2.6, foot + 11.6 - v * 7.6, 0.03, 0.01, WATER, 0.36 * Math.sin(v * Math.PI) * open, 0.6, 0);
    }
  }
};
