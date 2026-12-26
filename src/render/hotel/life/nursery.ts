/** Nursery: the mobiles go round over nobody, and the night lights breathe. */
import { clamp01 } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { MOON, STAR } from "../../engine/shapeBatch.ts";
import { CRADLES } from "../doorways/nursery.ts";
import type { Life, Moment } from "./life.ts";
import { flame, habit } from "./life.ts";
import { beat, blink, during, little } from "./little.ts";

const TINSEL: Rgb = [0.5, 0.5, 0.58];
const BLUSH: Rgb = [0.54, 0.42, 0.44];
const THREAD: Rgb = [0.5, 0.52, 0.62];
const WOOD: Rgb = [0.085, 0.06, 0.066];

const QUILT: Rgb = [0.36, 0.35, 0.48];
const LINEN: Rgb = [0.6, 0.57, 0.54];
const GLINT: Rgb = [0.6, 0.66, 0.62];
const BUNDLE: Rgb = [0.5, 0.47, 0.46];
const WAX: Rgb = [0.5, 0.45, 0.4];
const HOLLOW: Rgb = [0.02, 0.018, 0.028];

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

/** Under every blanket, somebody: breathing, all of them together; and then, when she stops to listen, not breathing at all. */
function brood(s: ShapeBatch, t: number, calm: number, top: number, f: number, id: number, night: number, hark: number): void {
  for (let k = -1; k <= 1; k++) {
    if ((k + f + 4) % 3 === 0 && hark < 0.02) continue;
    const [x, y] = [k * 5.6, top - 7.75];
    const b = Math.sin(t * 1.3 + (id + k) * 0.35) * 0.07 * calm * (1 - hark);
    s.limb(x - 0.5, y, x + 0.42, y, (0.3 + b) * night, (0.24 + b) * night, QUILT, 0.6, 0.05);
    if (hark < 0.03) continue;
    // They sit up a little to do it. There is always one who is late.
    for (let i = 0; i < 3; i++) {
      const late = (((i * 5 + id * 3 + k) % 4) + 4) % 4;
      const o = clamp01(hark * 2.2 - late * 0.3);
      if (o <= 0) continue;
      const [ex, ey] = [x - 0.58 + i * 0.58, y + 0.34 + late * 0.12 + 0.14 * o];
      const r = 0.08 + (3 - late) * 0.016;
      s.ball(ex, ey - 0.03, r * 2.9, HOLLOW, 0.4, 0.1);
      for (const u of [-1, 1]) s.limb(ex + u * r * 1.15 - r * 0.2, ey, ex + u * r * 1.15 + r * 0.2, ey, r * (0.3 + 0.6 * o), r * (0.3 + 0.6 * o) * o, GLINT, 0, 0, 1.2 * o);
      // In toward the middle of the shaft, and down, which is where the noise would be.
      for (const u of [-1, 1]) s.ball(ex + u * r * 1.15 - Math.sign(ex) * r * 0.3, ey - r * 0.24, r * 0.46, HOLLOW, 0, 0, 0, o);
    }
  }
}

/** Half way up. She said one of them was yours, and it is: turned down at the corner, and warmed. */
function madeUp(m: Moment, foot: number, open: number, seen: number): void {
  const { s, t, calm, mood } = m;
  const OUT = 5.2;
  const [x0, x1, y] = [-4.05, -1.05, foot + 1.3];
  const lit = 1 - beat(seen, OUT, OUT + 0.2);
  s.glow(-3.2, foot + 2.2, 3.4, mood.warm, 0.42 * lit * open);
  s.shade(-3, foot + 0.5, 2.1, 0.55);
  const pats = seen > 1.4 && seen < 3.6 ? Math.max(0, Math.sin((seen - 1.4) * 8.5)) : 0;
  // Behind it, she pats the pillow; looks round at you; and goes on patting. Then she comes along and sees to the light.
  const along = beat(seen, 3.9, 4.9);
  const looks = Math.max(during(seen, 2.4, 3, 0.15), beat(seen, OUT + 0.4, OUT + 0.7));
  const nx = x0 + 1.5 + along * 0.95;
  little(s, {
    x: nx, y: y + 0.12, k: 1.35, dir: looks > 0.5 ? 0 : along > 0 ? 0.85 : -0.8, walk: along * 1.3, low: -0.2 - during(seen, OUT - 0.3, OUT + 0.1) * 0.3,
    wide: blink(t, 5) * (1 + looks * 0.2), tilt: Math.sin(t * 1.1) * 0.02 * calm,
    ...(along > 0 ? {} : { hands: [x0 + 0.62, y + 0.82 - pats * 0.18, x0 + 0.98, y + 0.8 - pats * 0.12] as const })
  });
  // A cot, and nobody has ever been in it.
  for (const x of [x0, x1]) {
    s.limb(x, foot + 0.12, x, y + (x === x0 ? 1.5 : 0.95), 0.085, 0.075, WOOD, 0.9, 0.5);
    s.ball(x, y + (x === x0 ? 1.6 : 1.05), 0.13, WOOD, 1, 0.8);
  }
  s.limb(x0, y + 1.25, x0 + 0.02, y + 0.3, 0.07, 0.07, WOOD, 0.8, 0.4);
  s.limb(x0, y - 0.1, x1, y - 0.1, 0.13, 0.13, WOOD, 0.9, 0.4);
  s.limb(x0 + 0.25, y + 0.18, x1 - 0.2, y + 0.18, 0.22, 0.22, LINEN, 0.7, 0.05, 0.12);
  // The pillow, plumped, and plumped again.
  s.limb(x0 + 0.42, y + 0.52, x0 + 0.98, y + 0.5, 0.25 - pats * 0.07, 0.23 - pats * 0.05, LINEN, 0.8, 0.05, 0.2);
  s.limb(x0 + 1.55, y + 0.36, x1 - 0.22, y + 0.32, 0.27, 0.25, QUILT, 0.8, 0.05, 0.1);
  s.limb(x1 - 0.2, y + 0.3, x1 - 0.12, y - 0.42, 0.2, 0.13, QUILT, 0.6, 0.05);
  // The corner of it, folded back for you to get in by.
  s.limb(x0 + 1.32, y + 0.56, x0 + 1.72, y + 0.24, 0.12, 0.17, BLUSH, 0.8, 0.05, 0.12);
  for (let i = 0; i < 3; i++) s.cutout(STAR, x0 + 1.9 + i * 0.42, y + 0.36, 0.13, 0, i, TINSEL, 0.8, 0.5);
  // A candle at the foot of it, until lights out.
  const [cx, cy] = [-0.78, foot + 2.5];
  s.limb(cx, foot + 0.2, cx, cy - 0.3, 0.05, 0.05, WOOD, 0.8, 0.4);
  s.limb(cx - 0.24, cy - 0.28, cx + 0.24, cy - 0.28, 0.05, 0.05, WOOD, 0.9, 0.6);
  s.limb(cx, cy - 0.2, cx, cy + 0.24, 0.09, 0.08, WAX, 0.6, 0.1);
  if (lit > 0) flame(m, cx, cy + 0.36, 0.13, 6, lit * open);
}

export const nursery: Life = {
  wall({ s, t, calm, mood, night, hark }, top, f, id) {
    if (night > 0.02) brood(s, t, calm, top, f, id, night, hark);
    // Whoever they were left on for sleeps slowly.
    for (let k = -1; k <= 1; k++) if ((k + f + 4) % 3 === 0) {
      const b = Math.sin(t * 0.8 + id * 2.3);
      s.glow(k * 5.6, top - 7.9, 2.6, mood.warm, (0.1 + 0.03 * b * calm) * mood.lamps);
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

  /** The night nurse: twenty-four asleep, and here is somebody at the door with a light. She sees to the light. */
  room(m, foot, open, seen, nth) {
    if (nth > 0) return madeUp(m, foot, open, seen);
    const { s, t, calm } = m;
    const OUT = 3.7;
    // Somebody asleep in each, breathing; or nobody, and the blanket thrown over the side.
    CRADLES.forEach(([cx, down, k], i) => {
      const cy = foot - down;
      if (m.freed.includes(i)) {
        s.limb(cx - 0.4 * k, cy - 0.03, cx + 0.4 * k, cy - 0.03, 0.13 * k, 0.13 * k, HOLLOW, 0, 0);
        s.limb(cx + 0.3 * k, cy + 0.04, cx + 0.44 * k, cy - (i < 18 ? 0.62 : 0.3) * k, 0.13 * k, 0.2 * k, BLUSH, 0.6, 0.05);
        return;
      }
      const breath = 0.02 * Math.sin(t * 1.1 + i * 1.7) * calm;
      s.limb(cx - 0.2 * k, cy + 0.06 * k, cx + 0.26 * k, cy + 0.04 * k, (0.2 + breath) * k, 0.15 * k, BUNDLE, 0.7, 0.05);
    });
    // The candle stands in front of the nearest of them.
    s.limb(-4.1, foot + 2.1, -4.1, foot + 2.92, 0.12, 0.11, WAX, 0.6, 0.1);
    const rock = 0.17 * Math.exp(-Math.max(0, seen - 0.9) * 0.5) * Math.sin(Math.min(seen, 0.9) * 2 + Math.max(0, seen - 0.9) * 2.9) * (0.5 + 0.5 * calm);
    rocker(s, -1.7, foot + 0.42, rock);
    const lit = 1 - beat(seen, OUT, OUT + 0.16);
    const puff = during(seen, OUT - 0.35, OUT + 0.1, 0.12);
    if (lit > 0) flame(m, -4.1 - puff * 0.06, foot + 3.04, 0.13, 6, lit * open * (1 - puff * 0.4));
    for (let i = 0; i < 3; i++) {
      const u = clamp01((seen - OUT - i * 0.25) / 2.2);
      if (u > 0 && u < 1) s.shade(-4.1 + Math.sin(u * 5 + i) * 0.16, foot + 3.2 + u * 2.2, 0.12 + u * 0.4, 0.3 * Math.sin(u * Math.PI), [0.3, 0.3, 0.38]);
    }
    // Down off the chair; across, on the tips of all eight; and up on to the table.
    const down = clamp01((seen - 1.35) / 0.4);
    const across = beat(seen, 1.85, 2.6);
    const up = clamp01((seen - 2.7) / 0.42);
    const seat = foot + 1.5;
    const x = -1.72 - rock * 3 * (1 - down) - down * 0.75 - across * 0.6 - up * 0.42;
    const y = down < 1 ? seat - (seat - foot - 0.42) * down * down + Math.sin(down * Math.PI) * 0.35 : foot + 0.42 + up * 1.72 + Math.sin(up * Math.PI) * 0.4;
    const turned = during(seen, 0.85, 1.3) + beat(seen, OUT + 0.7, OUT + 1);
    little(s, {
      x, y, k: 1.15, dir: turned > 0.5 ? 0 : -0.85, walk: across * 0.7, low: during(seen, 1.2, 1.35, 0.1) * 0.5 + during(seen, 1.75, 1.9, 0.1) * 0.6 + during(seen, 2.6, 2.7, 0.08) * 0.6 - during(seen, 1.95, 2.5) * 0.4 - puff * 0.3,
      tilt: puff * 0.22, wide: blink(t, 6) * (puff > 0.3 ? 0.4 : 1 + during(seen, 0.85, 1.3) * 0.25)
    });
  }
};
