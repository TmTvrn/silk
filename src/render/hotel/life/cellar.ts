/** Cellar: the fires are never let out, and nobody upstairs has been cold in sixty years. They cannot be said to have noticed. */
import { clamp01 } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { Mood } from "../../engine/mood.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { KEY } from "../../engine/shapeBatch.ts";
import { BURROW, DOOR, GAUGE, PANES } from "../paint/cellarage.ts";
import { FIRE } from "../doorways/cellar.ts";
import type { Life } from "./life.ts";
import { TAU, habit, ring } from "./life.ts";
import { beat, blink, during, little } from "./little.ts";

/** One to each painted storey: how big, how high its middle is over the ledge, and how well it burns. The one in the middle has none. As in floors/cellar.ts. */
export const BOILERS = [{ r: 4.1, y: 5.3, lit: 0.72 }, null, { r: 4.3, y: 5.5, lit: 0.6 }] as const;

const STEAM: Rgb = [0.3, 0.29, 0.28];
const NEEDLE: Rgb = [0.035, 0.025, 0.025];
const LID: Rgb = [0.05, 0.05, 0.06];
const WATER: Rgb = [0.3, 0.36, 0.36];
const BRASS: Rgb = [0.2, 0.145, 0.075];
const WOOL: Rgb = [0.4, 0.2, 0.18];
const HEEL: Rgb = [0.42, 0.37, 0.3];
const THREAD: Rgb = [0.5, 0.47, 0.42];
const PIN: Rgb = [0.5, 0.5, 0.52];

/** Seconds in which it gets up steam, and blows some of it off. */
const HEAD = 11;

/** One bulb on a flex, so that whoever came to clear it could see what they were about. That was the spring before the war. */
function lamp(s: ShapeBatch, t: number, calm: number, top: number, mood: Mood): void {
  const a = Math.sin(t * 0.9) * 0.09 * calm;
  const [x, y] = [-2.2 + Math.sin(a) * 4.2, top - Math.cos(a) * 4.2];
  s.line(-2.2, top, x, y, 0.03, 0.03, NEEDLE, 0.9);
  s.glow(x, y - 1.8, 4.6, mood.warm, 0.2 * mood.lamps);
  s.glow(x, y - 0.3, 1.3, mood.warm, 0.34 * mood.lamps);
  s.limb(x - 0.5, y, x + 0.5, y, 0.12, 0.12, BRASS, 0.9, 0.9);
  s.limb(x, y + 0.34, x, y + 0.06, 0.14, 0.42, BRASS, 0.9, 0.9);
  s.ball(x, y - 0.18, 0.2, [mood.warm[0], mood.warm[1], mood.warm[2]], 0, 0, 1.3 * mood.lamps);
}

/** Somebody moved into the heap once, and has never been asked for the rent. Up for a look round, and down again quicker than it came. */
function lodger(s: ShapeBatch, t: number, foot: number, id: number, duel: number): void {
  const u = habit(t, 7.4, 5.2, id * 0.37);
  if (u < 0) return;
  const up = clamp01(u / 0.12) * (1 - beat(u, 0.93, 1)) * (1 - duel);
  if (up < 0.05) return;
  const looks = during(u, 0.2, 0.42, 0.05) - during(u, 0.5, 0.72, 0.05);
  little(s, { x: BURROW.x, y: foot + BURROW.y - 1.35 + up * 0.62, k: 0.95, gaze: looks, dir: looks * 0.4, tilt: looks * 0.1, wide: blink(t, id) * up });
}

export const cellar: Life = {
  wall({ s, t, calm, duel, mood }, top, f, id) {
    const b = BOILERS[f];
    if (!b) {
      lamp(s, t, calm, top, mood);
      return lodger(s, t, top - 12.3, id, duel);
    }
    const { r } = b;
    // Banked, while she is busy: it would be right behind her face.
    const lit = b.lit * (1 - 0.45 * duel);
    const y = top - 13 + b.y;
    // It breathes: the whole of the fire, slowly, and here and there in it something quicker.
    const breath = Math.sin(t * 0.8 + id * 1.9) * 0.6 + Math.sin(t * 2.1 + id) * 0.4;
    const fire = y + DOOR.up * r;
    s.glow(0, fire - 0.3, r * 0.75, mood.warm, lit * (0.34 + 0.12 * breath * calm) * mood.lamps);
    for (let i = 0; i < 5; i++) {
      const u = habit(t, 3.1 + i * 0.7, 1.7, i * 0.37 + id * 0.21);
      if (u >= 0) s.ball(Math.sin(i * 2.4) * r * 0.17, fire - r * (0.13 - 0.03 * Math.cos(i * 1.7)), 0.1, [mood.warm[0], mood.warm[1] * 0.75, mood.warm[2] * 0.6], 0, 0, 0.9 * lit * Math.sin(u * Math.PI) * mood.lamps, lit);
    }
    // Up, by jerks, toward the end of the scale; and then something gives, and it thinks better of it.
    const head = habit(t, HEAD, HEAD, id * 0.41 + f * 0.3);
    const up = head < 0.8 ? head / 0.8 + Math.sin(head * 60) * 0.012 : 1 - beat(head, 0.8, 0.93);
    const [gy, gr] = [y + GAUGE.up * r, GAUGE.r * r];
    const a = Math.PI * (1.2 - 0.16 - up * 0.98 * (0.5 + b.lit * 0.7));
    s.limb(-Math.cos(a) * gr * 0.2, gy - Math.sin(a) * gr * 0.2, Math.cos(a) * gr * 0.78, gy + Math.sin(a) * gr * 0.78, 0.06, 0.022, NEEDLE, 0.8, 0.5);
    s.ball(0, gy, 0.1, BRASS, 0.8, 1);
    if (head > 0.79) for (let i = 0; i < 4; i++) {
      const u = clamp01((head - 0.79 - i * 0.02) / 0.15);
      if (u > 0 && u < 1) s.shade(-1.7 - u * (2 + i * 0.5), y + r * 0.92 + u * (0.6 + i * 0.35), 0.3 + u * 1.1, 0.3 * Math.sin(u * Math.PI) * (0.4 + 0.6 * calm), STEAM);
    }
    // Both its lids, for a moment. It has been up since five. And it does not look on at a quarrel.
    const doze = habit(t, 8.3, 0.5, id * 0.57);
    const shut = Math.max(doze < 0 ? 0 : Math.sin(doze * Math.PI), duel * 0.96);
    if (shut > 0.05) for (const o of [-1, 1]) {
      const [ex, ey, er] = [o * PANES.out * r, y + PANES.up * r, PANES.r * r];
      s.limb(ex - er * 0.35, ey + er * (1 - shut * 0.9), ex + er * 0.35, ey + er * (1 - shut * 0.9), er * shut, er * shut, LID, 0.8, 0.4);
    }
    // One joint of the pipe, and one drop at a time.
    const u = habit(t, 4.6, 1.9, id * 0.33);
    const x = f === 1 ? 6.6 : -6.4;
    if (u >= 0) {
      const swells = clamp01(u / 0.6);
      const falls = clamp01((u - 0.6) / 0.4);
      s.limb(x, top - 6.6 - falls * falls * 6 + 0.1 * falls, x, top - 6.7 - falls * falls * 6, 0.03 + 0.05 * swells, 0.07 * swells + 0.01, WATER, 0.9, 1.6, 0.05);
    }
  },

  /** She has one small chair, and it is not hers this evening. Somebody is getting on with the mending. */
  room({ s, t, calm, mood }, foot, open, seen) {
    const e = 0.8 + (Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.7) * 0.4) * 0.2 * calm;
    s.glow(FIRE.x, foot + FIRE.y, 3.4, mood.warm, 0.34 * e * open * mood.lamps);
    s.glow(-2.4, foot + 2.2, 2.6, mood.warm, 0.09 * e * open * mood.lamps);
    // In, and through, and pulled up tight; until there is somebody to try it against.
    const looks = beat(seen, 0.9, 1.3);
    const measures = during(seen, 1.7, 3.3, 0.4);
    const sighs = during(seen, 3.5, 4.3, 0.3);
    const sews = 1 - during(seen, 0.9, 4.6, 0.3);
    const pull = Math.max(0, Math.sin(t * 2.5)) * sews;
    const [x, y] = [-2.55, foot + 1.98];
    const [wx, wy] = [x + 0.55 + measures * 1.05, y + 0.62 + measures * 0.9];
    little(s, {
      x, y, k: 1.2, dir: looks > 0.5 && seen < 4.6 ? 0.55 : 0.75, gaze: measures > 0.4 ? 1 : 0.5, heed: looks * 0.6 * (1 - sighs) - 0.6 * sews, low: 0.25 + sighs * 0.35 - measures * 0.3,
      wide: blink(t, 9) * (1 - 0.35 * sews - 0.5 * sighs + 0.2 * measures), hands: [wx - 0.12, wy + 0.1, wx + 0.3 + pull * 0.5 * sews, wy + 0.16 + pull * 0.6]
    });
    // A stocking. There were going to be sixteen of them.
    const sway = Math.sin(t * 1.7) * 0.05 * calm + ring(seen - 1.9, 6, 2) * 0.1;
    s.limb(wx + 0.08, wy, wx + 0.1 + sway, wy - 0.72, 0.15, 0.13, WOOL, 0.6, 0);
    s.limb(wx + 0.1 + sway, wy - 0.72, wx + 0.42 + sway * 1.4, wy - 0.84, 0.14, 0.11, WOOL, 0.6, 0);
    s.ball(wx + 0.12 + sway, wy - 0.76, 0.11, HEEL, 0.5, 0);
    s.limb(wx - 0.06, wy + 0.07, wx + 0.22, wy + 0.07, 0.05, 0.05, HEEL, 0.5, 0);
    if (sews > 0.2) {
      const [nx, ny] = [wx + 0.36 + pull * 0.55, wy + 0.2 + pull * 0.62];
      s.line(wx + 0.1, wy - 0.3, nx, ny, 0.02, 0.02, THREAD, 0.9 * sews);
      s.line(nx, ny, nx + 0.12, ny + 0.24, 0.022, 0.012, PIN, sews);
    }
    // One key, on a nail by the fire, to be kept warm for whoever asks.
    s.cutout(KEY, 4.2, foot + 5.1, 0.34, Math.sin(t * 0.7) * 0.7, Math.sin(t * 0.7) * 0.06 * calm, BRASS, open, 0.8);
  },

  /** Down through everything, a thread, with nobody on it; and a while after that, another. */
  hung({ s, t, calm }, top, id) {
    for (let i = 0; i < 2; i++) {
      const u = habit(t, 19, 12, i * 0.47 + id * 0.29);
      if (u < 0) continue;
      const x = Math.sin(id * 3.3 + i * 2.6) * 5.6;
      const y = top + 3 - u * 44;
      let [px, py] = [x, y];
      for (let k = 1; k <= 14; k++) {
        const nx = x + Math.sin(u * TAU * 2 + k * 0.34) * 0.5 * calm + Math.sin(k * 0.7 + i) * 0.16;
        const ny = y - k * 0.18;
        s.line(px, py, nx, ny, 0.026, 0.026, THREAD, 0.42 * Math.min(1, u * 8, (1 - u) * 8));
        [px, py] = [nx, ny];
      }
    }
  }
};
