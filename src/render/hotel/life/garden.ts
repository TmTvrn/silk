/** Winter Garden: it is raining on the other side of the glass, in fits and starts. The tree is not finished dying. */
import { clamp01, smooth } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { LEAF } from "../../engine/shapeBatch.ts";
import type { Life } from "./life.ts";
import { habit, ring } from "./life.ts";
import { beat, blink, during, little } from "./little.ts";

const DRY: Rgb = [0.2, 0.15, 0.1];
const WATER: Rgb = [0.6, 0.86, 0.8];
/** The panes the rain finds its way down, across the wall. */
const RUNS = [-8.3, -4.7, -0.6, 3.4, 6.9] as const;

/** How high the seat of the bench is, and the end of the twig in the pot beside it. As in doorways/garden.ts. */
const SEAT = 1.44;
const TWIG = { x: 4.02, y: 3.55 };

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

  /** It has been saving its last leaf until somebody was looking. Somebody would like to put it back. */
  room({ s, t, calm }, foot, open, seen) {
    for (let i = 0; i < 3; i++) {
      const v = habit(t, 4.6, 2.8, i * 0.34);
      if (v >= 0) s.line(-2.7 + i * 2.6, foot + 10.6 - v * 7.6, -2.7 + i * 2.6, foot + 11.6 - v * 7.6, 0.03, 0.01, WATER, 0.36 * Math.sin(v * Math.PI) * open, 0.6, 0);
    }
    const [OFF, CAUGHT] = [1, 3.3];
    const u = clamp01((seen - OFF) / (CAUGHT - OFF));
    const sway = u * 8.5;
    const falling = (k: number): number => 1.05 + smooth(k) * 1.6 + Math.sin(k * 8.5) * 0.85 * (1 - k * 0.4) * (0.5 + 0.5 * calm);
    // Along the bench to where the leaf is, which is never where it is going to be.
    const run = beat(seen, 1.3, 2);
    const over = beat(seen, 3.8, 4.5);
    const away = beat(seen, 5.7, 6.4);
    const x = 3.4 + (falling(Math.max(0, u - 0.12)) - 3.4) * run + over * 0.62 - away * 0.8;
    const y = foot + SEAT;
    const catches = during(seen, CAUGHT, CAUGHT + 0.12, 0.12);
    // There is a twig in the pot at the end that has not got one.
    const tie = beat(seen, 4.5, 5.1);
    const inHand = [x + over * 0.3, y + 1.42 - catches * 0.2] as const;
    const at = u < 1
      ? [falling(u), foot + 6.2 - smooth(u) * (4.78 - SEAT)] as const
      : [inHand[0] + (TWIG.x - inHand[0]) * tie, inHand[1] + (foot + TWIG.y - inHand[1]) * tie] as const;
    const quiver = (seen < OFF ? Math.sin(t * 3 + seen * 9) * 0.14 : ring(seen - 5.5, 7, 1.4) * 0.3) * calm;
    s.cutout(LEAF, at[0], at[1], 0.36, u < 1 ? Math.sin(sway) * 0.9 : 0.2, (u < 1 ? Math.cos(sway) * 0.6 * u - 0.9 : 1.3 - tie * 2) + quiver, DRY, open, 0.3);
    const arms = (u < 1 ? run : 1) * (1 - beat(seen, 5.3, 5.6));
    const wide = u < 1 ? 0.5 : 0.1;
    little(s, {
      x, y, k: 1.4, dir: seen < 1.2 ? -0.5 : u < 1 ? Math.max(-0.8, Math.min(0.8, (at[0] - x) * 2)) : over > 0 && away < 0.9 ? 0.7 : 0, gaze: seen > 6.5 ? 0 : (at[0] - x) * 0.6, heed: u < 1 || tie > 0 ? 1 : 0,
      walk: x * 1.1, low: catches * 0.7 - during(seen, 4.5, 5.4) * 0.8 + during(seen, 6.8, 7, 0.16) * 0.35, wide: blink(t, 5) * (1.2 - 0.2 * u),
      hands: arms > 0.05 ? [
        x - 0.5 + (at[0] - wide - x + 0.5) * arms * (u < 1 ? run * 0.6 : 1), y + 0.8 + (at[1] - y - 0.9) * arms * (u < 1 ? 0.3 : 1),
        x + 0.5 + (at[0] + wide - x - 0.5) * arms * (u < 1 ? run * 0.6 : 1), y + 0.8 + (at[1] - y - 0.9) * arms * (u < 1 ? 0.3 : 1)
      ] : undefined
    });
  }
};
