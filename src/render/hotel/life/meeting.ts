/**
 * The last landing before two of the guests meet. The staff know how it goes, and
 * have got ready for it: whatever that floor keeps in its room, this is standing
 * in front of it, to one side, and only here.
 */
import type { Rgb } from "../../engine/colour.ts";
import type { Moment } from "./life.ts";
import { flame, habit, ring } from "./life.ts";
import { beat, blink, during, little } from "./little.ts";

type Scene = (m: Moment, foot: number, open: number, seen: number) => void;

const BRASS: Rgb = [0.5, 0.34, 0.12];
const COTTON: Rgb = [0.62, 0.64, 0.7];
const STRIPE: Rgb = [0.24, 0.32, 0.54];
const HOLE: Rgb = [0.03, 0.03, 0.045];
const PEWTER: Rgb = [0.44, 0.47, 0.54];
const TIN: Rgb = [0.36, 0.3, 0.25];
const WOOD: Rgb = [0.24, 0.15, 0.09];

/** A good sheet, held up to the light; and somebody at home in one of the holes. */
const linen: Scene = ({ calm, s, t }, foot, _open, seen) => {
  const x = 3;
  const up = beat(seen, 0.2, 0.9);
  const top = foot + 1.5 + up * 2.1;
  const wave = (i: number): number => Math.sin(t * 1.6 + i * 0.9) * 0.07 * calm;
  little(s, { x, y: foot + 0.42, k: 1.6, low: -0.5 * up, wide: 0 });
  for (let i = 0; i < 7; i++) s.limb(x - 1.2 + i * 0.4, top, x - 1.2 + i * 0.4 + wave(i), foot + 0.8, 0.24, 0.27, COTTON, 0.5, 0.05);
  s.line(x - 1.4, foot + 1.35, x + 1.4, foot + 1.35, 0.09, 0.09, STRIPE, 0.8);
  for (const [u, v, r] of [[-0.75, 0.75, 0.22], [0.1, 0.42, 0.3], [0.85, 0.7, 0.17], [-0.3, 0.2, 0.13]] as const) s.ball(x + u, foot + 0.9 + (top - foot - 0.9) * v, r, HOLE, 0, 0);
  // Out he looks. He was not doing anything.
  const out = during(seen, 1.8, 3.6) + during(seen, 4.4, 9);
  const [hx, hy] = [x + 0.1, foot + 0.9 + (top - foot - 0.9) * 0.42];
  if (out > 0.05) {
    s.ball(hx, hy, 0.23 * out, PEWTER, 1, 0.9);
    for (const o of [-1, 1]) {
      s.line(hx + o * 0.08, hy + 0.12, hx + o * (0.4 + 0.05 * Math.sin(t * 9 + o)), hy + 0.5 * out, 0.02, 0.012, PEWTER, 0.9);
      s.ball(hx + o * 0.09, hy + 0.04, 0.04 * out * blink(t, 5), HOLE, 0, 0.9);
    }
  }
  // Whoever is behind it has only the top of a head to show.
  for (const o of [-1, 1]) s.limb(x + o * 1.15, top + 0.06, x + o * 1.02, top - 0.12, 0.1, 0.08, HOLE, 1, 0.4);
};

/** Two things that ring, on one shelf, and somebody small who has got between them. */
const kitchens: Scene = ({ calm, s, t }, foot, _open, seen) => {
  const y = foot + 5.7;
  s.limb(1, y - 0.12, 4.2, y - 0.12, 0.1, 0.1, WOOD, 1, 0.1);
  const u = habit(seen, 4.2, 1.4, 0.72);
  const rung = u >= 0 ? ring(u * 1.4, 40, 2.2) * calm : 0;
  const answers = u > 0.3 ? ring((u - 0.3) * 1.4, 46, 2) * calm : 0;
  // The bell from the desk.
  s.limb(1.05, y + 0.07, 1.85, y + 0.07, 0.06, 0.06, WOOD, 1);
  s.ball(1.45 + rung * 0.06, y + 0.3, 0.33, BRASS, 1.1, 1);
  s.ball(1.45 + rung * 0.1, y + 0.68, 0.07, BRASS, 1, 1);
  // And the kettle, which has to have the last word.
  const kx = 3.65 + answers * 0.05;
  s.limb(kx, y + 0.3, kx, y + 0.42, 0.42, 0.36, TIN, 1, 0.9);
  s.limb(kx - 0.36, y + 0.36, kx - 0.72, y + 0.72, 0.1, 0.06, TIN, 1, 0.9);
  s.ball(kx, y + 0.86 + Math.abs(answers) * 0.16, 0.08, HOLE, 1, 0.8);
  for (const [a, b] of [[-0.3, 0.05], [0.05, 0.3]] as const) s.line(kx + a, y + 0.95 + (a < 0 ? 0 : 0.14), kx + b, y + 0.95 + (a < 0 ? 0.14 : 0), 0.035, 0.035, HOLE, 1);
  if (u > 0.3) s.shade(kx - 0.8 - u * 0.5, y + 0.8 + u, 0.15 + u * 0.35, 0.35 * (1 - u), [0.5, 0.52, 0.5]);
  // Hands over its ears, such as they are.
  const loud = u >= 0 ? during(u * 1.4, 0, 1.1, 0.12) : 0;
  const [x, floor] = [2.4, y];
  little(s, { x, y: floor, k: 0.85, low: loud * 0.6, wide: blink(t, 8) * (1 - loud * 0.95), heed: 1, hands: [x - 0.28, floor + 0.3 + loud * 0.3, x + 0.28, floor + 0.3 + loud * 0.3] });
};

/** One lamp, let down for a new candle. There is somebody on the end of it who has not been asked. */
const ballroom: Scene = (m, foot, open, seen) => {
  const { calm, s, t } = m;
  const tip = 0.2 + Math.sin(t * 1.5) * 0.1 * calm;
  const [x, y] = [2.2, foot + 4.7];
  const at = (u: number): [number, number] => [x + Math.cos(tip) * u, y - Math.sin(tip) * u];
  s.line(x, y + 7, x, y, 0.035, 0.035, [0.1, 0.09, 0.1], 1);
  const [[ax, ay], [bx, by]] = [at(-1.4), at(1.4)];
  s.limb(ax, ay, bx, by, 0.07, 0.07, BRASS, 1, 0.9);
  s.ball(x, y, 0.16, BRASS, 1, 1);
  for (const u of [-1.3, -0.6, 0.6, 1.3]) {
    const [cx, cy] = at(u);
    s.limb(cx, cy, cx, cy + 0.3, 0.07, 0.07, COTTON, 0.5);
    flame(m, cx, cy + 0.34, 0.1, u * 3, open);
  }
  // In a coat, with the hat on. He looks at you, and then at the light, which he prefers.
  const [hx, hy] = at(1.25);
  const swing = Math.sin(t * 1.5 - 0.7) * 0.22 * calm;
  const [gx, gy] = [hx + swing, hy - 1.5];
  for (const o of [-0.14, 0.14]) s.limb(gx + o, gy + 0.35, hx + o * 0.7, hy, 0.05, 0.045, WOOD, 1);
  s.limb(gx, gy + 0.3, gx + swing * 0.7, gy - 0.5, 0.24, 0.32, [0.3, 0.22, 0.15], 1, 0.1);
  s.ball(gx, gy + 0.62, 0.22, WOOD, 1, 0.3);
  s.limb(gx - 0.33, gy + 0.8, gx + 0.33, gy + 0.8, 0.045, 0.045, HOLE, 1);
  s.limb(gx, gy + 0.86, gx, gy + 1.02, 0.2, 0.17, HOLE, 1);
  const looks = during(seen, 1.2, 2.6);
  for (const o of [-0.08, 0.08]) s.ball(gx + o, gy + 0.62 + 0.05 * (1 - looks), 0.045 * blink(t, 1), [0.9, 0.85, 0.7], 0, 0, 0.6);
  // The new candle will have to wait.
  little(s, { x: 1.3, y: foot + 0.42, k: 1.3, dir: 0.6, heed: 1, wide: blink(t, 4), hands: [1, foot + 1.1, 1.85, foot + 1.75 + Math.sin(t * 5) * 0.05 * calm] });
  s.limb(1.85, foot + 1.75, 1.88, foot + 2.15, 0.06, 0.06, COTTON, 0.5);
};

/** A table for one, laid in the spring. It is dusted, and the candle is lit again. */
const garden: Scene = (m, foot, open, seen) => {
  const { s, t } = m;
  const [x, y] = [2.6, foot + 2.1];
  s.limb(x, foot + 0.4, x, y, 0.1, 0.08, HOLE, 1);
  for (let i = 0; i < 7; i++) s.limb(x - 1.2 + i * 0.4, y, x - 1.25 + i * 0.417, y - 0.85 - (i % 2) * 0.12, 0.23, 0.22, COTTON, 0.5, 0.05);
  s.limb(x - 1.35, y + 0.04, x + 1.35, y + 0.04, 0.08, 0.08, [0.72, 0.73, 0.76], 0.6, 0.1);
  // A plate, a card with his name on it, and lettuce.
  s.limb(x - 0.45, y + 0.16, x + 0.25, y + 0.16, 0.05, 0.05, [0.8, 0.8, 0.8], 1, 0.8);
  for (const u of [-0.3, -0.1, 0.1]) s.ball(x + u, y + 0.27 + (u === -0.1 ? 0.08 : 0), 0.15, [0.2, 0.34, 0.14], 0.8, 0.2);
  s.limb(x - 0.95, y + 0.18, x - 0.95, y + 0.42, 0.17, 0.17, [0.82, 0.76, 0.6], 0.3, 0);
  s.line(x - 1.05, y + 0.38, x - 0.85, y + 0.38, 0.025, 0.025, HOLE, 1);
  s.line(x - 1.05, y + 0.27, x - 0.9, y + 0.27, 0.025, 0.025, HOLE, 1);
  s.limb(x + 0.8, y + 0.1, x + 0.8, y + 0.62, 0.08, 0.07, COTTON, 0.5);
  flame(m, x + 0.8, y + 0.68, 0.13, 3, open);
  // Whoever waits on it bows. It might be him. It is you.
  const bow = during(seen, 1.1, 2) + during(seen, 5.5, 6.4);
  little(s, { x: x - 2, y: foot + 0.42, k: 1.35, dir: 0.3 * bow, tilt: -0.5 * bow, low: 0.35 * bow, wide: blink(t, 6) * (1 - 0.7 * bow), hands: [x - 2.5, foot + 1.15, x - 1.55, foot + 1.2] });
  s.limb(x - 1.72, foot + 1.18, x - 1.4, foot + 1, 0.11, 0.14, COTTON, 0.4);
};

/** Somebody is sitting on the lid, so as not to wake them. */
const cellar: Scene = ({ calm, mood, s, t }, foot, open, seen) => {
  const [x, y] = [3, foot + 0.5];
  const boils = during(seen, 1.3, 2.4) + during(seen, 4.2, 6);
  const shake = Math.sin(t * 47) * 0.04 * boils * calm;
  s.glow(x, y, 1.5, mood.warm, 0.4 * open);
  s.limb(x + shake, y + 0.65, x + shake, y + 0.95, 0.85, 0.72, TIN, 1, 0.9);
  s.limb(x + shake - 0.7, y + 0.75, x + shake - 1.35, y + 1.5, 0.18, 0.1, TIN, 1, 0.9);
  const lid = y + 1.68 + Math.abs(shake) * 3;
  s.limb(x - 0.55, lid, x + 0.55, lid, 0.09, 0.09, TIN, 1, 1);
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.9 + i / 4) % 1;
    s.shade(x - 1.45 - u * 0.7, y + 1.6 + u * 1.5, 0.15 + u * 0.45, 0.4 * (0.25 + boils) * (1 - u), [0.5, 0.52, 0.5]);
  }
  little(s, { x: x + shake, y: lid + 0.06, k: 1.15, low: 0.3 + boils * 0.4, wide: blink(t, 7) * (1 + 0.25 * boils), hands: [x - 0.5, lid + 0.08, x + 0.5, lid + 0.08] });
};

/** His slippers, put out to be cleaned: as many as there is room for. One pair has been mended, by somebody with scissors. */
const loom: Scene = ({ s, t }, foot, _open, seen) => {
  const wool: Rgb = [0.46, 0.06, 0.07];
  const on = Math.min(4, Math.floor(Math.max(0, seen - 0.8) * 1.1));
  for (let i = 0; i < 5; i++) {
    const [x, y] = [0.2 + i * 0.85, foot + 0.55];
    for (const o of [0, 0.32]) {
      s.limb(x + o, y, x + o + 0.05, y + 0.32, 0.13, 0.12, i === 3 ? STRIPE : wool, 1);
      s.ball(x + o + 0.05, y + 0.34, 0.09, HOLE, 0, 0);
    }
  }
  // He is counting them. There will be some left over.
  const x = 0.35 + (on + beat((Math.max(0, seen - 0.8) * 1.1) % 1, 0, 0.35) - 1) * 0.85;
  little(s, { x: Math.max(0.35, x), y: foot + 1.05, k: 1.05, dir: 0.7, walk: x * 2, heed: -1, wide: blink(t, 9), hands: [x - 0.2, foot + 1.3, x + 0.6, foot + 1.05] });
};

/** An O, off the sign, waiting for a bulb. It is just the size to sleep in; until it comes on. */
const roof: Scene = ({ calm, s, t }, foot, open, seen) => {
  const [x, y, r] = [2.2, foot + 2.1, 1.45];
  const lit = during(seen, 2.2, 2.9, 0.05) + during(seen, 5.4, 6.1, 0.05);
  for (let i = 0; i < 18; i++) {
    const [a, b] = [(i / 18) * Math.PI * 2, ((i + 1) / 18) * Math.PI * 2];
    s.limb(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r, 0.2, 0.2, [0.34, 0.12, 0.1], 1, 0.5);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const [bx, by] = [x + Math.cos(a) * r, y + Math.sin(a) * r];
    s.ball(bx, by, 0.1, [0.5, 0.42, 0.3], 0.5, 0.8, lit * 1.4);
    if (lit > 0) s.glow(bx, by, 0.6, [1, 0.72, 0.35], 0.6 * lit * open);
  }
  // In his coat, along the bottom of it. He pulls the hat down.
  const up = lit;
  const breath = Math.sin(t * 1.3) * 0.03 * calm;
  const [hx, hy] = [x + 0.72 - up * 0.6, y - 0.62 + up * 0.75];
  s.limb(x - 0.5 + up * 0.4, y - 0.95, hx, hy - 0.2, 0.27 + breath, 0.22, [0.3, 0.22, 0.15], 1, 0.1);
  s.ball(hx, hy, 0.2, WOOD, 1, 0.3);
  s.limb(hx - 0.3, hy + 0.14 + up * 0.28, hx + 0.3, hy + 0.14 + up * 0.28, 0.045, 0.045, HOLE, 1);
  s.limb(hx, hy + 0.2 + up * 0.28, hx, hy + 0.36 + up * 0.28, 0.18, 0.15, HOLE, 1);
  if (up > 0.1) for (const o of [-0.08, 0.08]) s.ball(hx + o, hy + 0.04, 0.055, [0.9, 0.85, 0.7], 0, 0, 0.7);
};

const SCENES: readonly (Scene | undefined)[] = [undefined, linen, kitchens, ballroom, garden, cellar, undefined, loom, roof];

export const meeting = (floor: number, ...at: Parameters<Scene>): void => SCENES[floor]?.(...at);
