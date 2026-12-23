/** Nursery: the mobiles go round over nobody, the night lights breathe, and somebody has only just got up from the chair. */
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { MOON, STAR } from "../../engine/shapeBatch.ts";
import type { Life } from "./life.ts";
import { habit } from "./life.ts";

const TINSEL: Rgb = [0.5, 0.5, 0.58];
const BLUSH: Rgb = [0.54, 0.42, 0.44];
const THREAD: Rgb = [0.5, 0.52, 0.62];
const WOOD: Rgb = [0.085, 0.06, 0.066];

/** Three of them to a tile of rails: across, down, and how big. */
const MOBILES = [[-5.4, 4, 1], [5, 9.6, 0.9], [-4.6, 15.6, 0.7]] as const;

/** A chair on rockers, seen from the side: `y` is the floor, `a` how far it has tipped. */
function rocker(s: ShapeBatch, x: number, y: number, a: number): void {
  const [c, k] = [Math.cos(a), Math.sin(a)];
  // It rolls as it tips, so the middle of the curve is always what is on the floor.
  const at = (u: number, v: number): [number, number] => [x - a * 2.2 + u * c - v * k, y + 0.1 + u * k + v * c];
  const bar = (au: number, av: number, bu: number, bv: number, r: number): void => {
    const [ax, ay] = at(au, av);
    const [bx, by] = at(bu, bv);
    s.limb(ax, ay, bx, by, r, r * 0.9, WOOD, 0.9, 0.5);
  };
  for (let i = -3; i < 3; i++) bar(i * 0.3, i * i * 0.026, (i + 1) * 0.3, (i + 1) * (i + 1) * 0.026, 0.055);
  bar(-0.5, 0.08, -0.62, 2.5, 0.055);
  bar(0.5, 0.08, 0.46, 1.55, 0.05);
  bar(-0.55, 0.96, 0.52, 1.02, 0.08);
  bar(-0.6, 1.52, 0.52, 1.55, 0.05);
  for (const v of [1.5, 1.9, 2.3]) bar(-0.6, v, -0.72, v + 0.02, 0.05);
  // A shawl over the back of it.
  const [ux, uy] = at(-0.64, 2.42);
  const [lx, ly] = at(-0.72, 1.35);
  s.limb(ux, uy, lx - k * 0.6, ly, 0.14, 0.2, [0.4, 0.32, 0.35], 0.4, 0.05);
}

export const nursery: Life = {
  wall({ s, t, calm, mood }, top, f, id) {
    // Whoever they were left on for sleeps slowly.
    for (let k = -1; k <= 1; k++) if ((k + f + 4) % 3 === 0) {
      const b = Math.sin(t * 0.8 + id * 2.3);
      s.glow(k * 5.6, top - 7.9, 2.6, mood.warm, (0.13 + 0.035 * b * calm) * mood.lamps);
    }
    // One of the paper ones comes off its string.
    const u = habit(t, 31, 10, id * 0.53);
    if (u < 0) return;
    const sway = u * 16;
    s.cutout(STAR, Math.sin(id * 3.7) * 6 + Math.sin(sway) * 0.8 * calm, top - 2 - u * 9.4, 0.32, Math.sin(sway * 0.7) * 1.1, Math.cos(sway) * 0.5, BLUSH, Math.min(1, u * 9, (1 - u) * 6), 0.3);
  },

  hung({ s, t, calm }, top, id) {
    MOBILES.forEach(([x, y, k], j) => {
      const y0 = top - y;
      const tilt = Math.sin(t * 0.5 + j * 2 + id) * 0.07 * calm;
      const spin = t * 0.22 * (j % 2 ? -1 : 1) * (0.3 + 0.7 * calm) + j;
      s.line(x, top + 1, x, y0, 0.025, 0.025, THREAD, 0.5);
      const c = Math.cos(spin);
      const [ex, ey] = [2 * k * c, 2 * k * tilt];
      s.limb(x - ex, y0 - ey, x + ex, y0 + ey, 0.05, 0.05, [0.2, 0.17, 0.2], 0.7, 0.6);
      for (let i = -2; i <= 2; i++) {
        const l = 1.1 + ((i * i * 3) % 4) * 0.42;
        // Each hangs straight, a moment behind whatever it hangs from.
        const mx = x + (ex * i) / 2;
        const my = y0 + (ey * i) / 2;
        const lag = Math.sin(t * 0.9 + i * 1.3 + j) * 0.09 * calm;
        s.line(mx, my, mx + lag, my - l, 0.02, 0.02, THREAD, 0.5);
        s.cutout(i % 2 ? MOON : STAR, mx + lag * 1.3, my - l - 0.42 * k, 0.44 * k, spin * 1.7 + i * 1.1, lag * 2, i % 2 ? TINSEL : BLUSH, 1, 0.8);
      }
    });
  },

  room({ s, t, calm, mood }, foot, open, seen) {
    s.glow(-4.1, foot + 3.1, 1.6, mood.warm, (0.22 + 0.05 * Math.sin(t * 0.8) * calm) * open * mood.lamps);
    // It was rocking when the doors opened. It is not a draught.
    rocker(s, -1.7, foot + 0.42, 0.15 * Math.exp(-seen * 0.34) * Math.sin(seen * 2.5 + 1.2) * (0.5 + 0.5 * calm));
  }
};
