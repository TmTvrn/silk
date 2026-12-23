/** The front of her: the shield, the jaws, and what they give away. Her eyes are in eyes.ts. */
import type { Sim } from "../../sim/sim.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE } from "../palette.ts";
import type { Pair } from "./anatomy.ts";
import { BODY_SCALE, HIPS, LEG_COUNT, kindness, pairOf, sideOf } from "./anatomy.ts";
import type { Posture } from "./posture.ts";
import type { Temper } from "./temper.ts";

type Place = (x: number, y: number) => [number, number];

const GROOVE: Rgb = [0.002, 0.002, 0.004];
const SHEEN: Rgb = [0.11, 0.12, 0.14];

/** One link of the shell, measured on her rather than in the shaft. */
function plate(s: ShapeBatch, at: Place, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, rim: number, gloss: number, low: Rgb): void {
  const [ax, ay] = at(x0, y0);
  const [bx, by] = at(x1, y1);
  s.plate(ax, ay, bx, by, r0 * BODY_SCALE, r1 * BODY_SCALE, low, rim, gloss);
}

/** The roots of the legs. */
export function drawHips(s: ShapeBatch, posture: Posture, low: Rgb): void {
  const on: Place = (x, y) => posture.onBody(x, y);
  for (let i = 0; i < LEG_COUNT; i++) {
    const [hx, hy] = HIPS[pairOf(i)] as Pair;
    plate(s, on, sideOf(i) * hx * 0.5, hy * 0.7, sideOf(i) * hx, hy, 0.4, 0.3, 0.9, 0.3, low);
  }
}

/** Broad carapace, grooved outward from the middle, and the head in front of it. */
export function drawShield(s: ShapeBatch, posture: Posture, low: Rgb): void {
  const on: Place = (x, y) => posture.onBody(x, y);
  plate(s, on, -0.28, -0.42, 0.28, -0.42, 0.78, 0.78, 1.0, 0.25, low);
  plate(s, on, -0.3, 0.12, 0.3, 0.12, 0.92, 0.92, 1.0, 0.45, low);
  for (let i = 0; i < LEG_COUNT; i++) {
    const o = sideOf(i);
    const [hx, hy] = HIPS[pairOf(i)] as Pair;
    const a = on(o * 0.1, -0.12);
    const b = on(o * hx * 0.86, hy * 0.92 - 0.04);
    s.line(a[0], a[1], b[0], b[1], 0.05, 0.02, GROOVE, 0.8);
    s.line(a[0], a[1] - 0.05, b[0], b[1] - 0.05, 0.016, 0.008, SHEEN, 0.55);
  }
  plate(s, (x, y) => posture.onHead(x, y), 0, 0.66, 0, 1.2, 0.8, 0.74, 0.95, 0.16, low);
  const a = on(0, 0.2);
  const b = posture.onHead(0, 0.95);
  s.line(a[0], a[1], b[0], b[1], 0.045, 0.008, GROOVE, 0.7);
  drawWhiskers(s, posture);
}

/** Fine hairs along the brow and down the cheeks, that stir as she turns. */
function drawWhiskers(s: ShapeBatch, posture: Posture): void {
  const stir = posture.nodX.at * 0.8;
  const drop = posture.nodY.at * 0.6;
  for (let i = 0; i < 5; i++) {
    for (const o of [-1, 1]) {
      const y = 0.72 + i * 0.17;
      const [ax, ay] = posture.onHead(o * (0.86 - i * 0.035), y);
      const [bx, by] = posture.onHead(o * (1.1 + (i % 2) * 0.09) + stir, y + 0.16 - drop);
      s.line(ax, ay, bx, by, 0.018, 0.005, SHEEN, 0.8);
    }
  }
}

/** Everything that opens. `wide` is how far. */
export function drawJaws(s: ShapeBatch, sim: Sim, posture: Posture, temper: Temper, t: number, low: Rgb): void {
  const at: Place = (x, y) => posture.onHead(x, y);
  const gape = gapeOf(sim, temper, t);
  for (const o of [-1, 1]) {
    plate(s, at, o * 0.25, 1.62, o * (0.31 + gape), 2.02, 0.29, 0.2, 1.1, 0.6, low);
    const a = at(o * (0.33 + gape), 2.06);
    const m = at(o * (0.3 + gape), 2.36);
    const b = at(o * (0.08 + gape * 0.6), 2.56);
    s.limb(a[0], a[1], m[0], m[1], 0.12, 0.08, [0.2, 0.17, 0.15], 0.9, 0.6, 0.05);
    s.limb(m[0], m[1], b[0], b[1], 0.08, 0.012, [0.42, 0.36, 0.3], 0.9, 0.6, 0.1);
  }
}

function gapeOf(sim: Sim, temper: Temper, t: number): number {
  const w = sim.weaver;
  const wind = sim.windingUp;
  if (wind === "spit") return 0.12 + 0.28 * (w.modeTime / w.modeLength);
  if (w.mode === "spit") return 0.42 * Math.exp(-w.modeTime * 7);
  if (sim.clawing || w.mode === "stagger") return 0.3;
  if (w.mode === "dropped") return 0.16 + 0.07 * Math.sin(t * 5.4);
  if ((wind && wind !== "weave") || w.mode === "wake") return 0.18;
  if (w.mode === "bitten") return 0.16 + 0.12 * Math.sin(t * 19);
  return temper.jaw(t) * 0.2;
}

/** A hood over each eye gives the stare a temper, or takes it away. */
export function drawHoods(s: ShapeBatch, sim: Sim, posture: Posture, { menace }: Temper, low: Rgb): void {
  const at: Place = (x, y) => posture.onHead(x, y);
  const kind = kindness(sim);
  const k = menace * 0.07 - kind * 0.05;
  for (const o of [-1, 1]) {
    plate(s, at, o * 0.1, 1.4 + k, o * 0.4, 1.24 + kind * 0.03, 0.055, 0.085, 1.2, 0.5, low);
    plate(s, at, o * 0.4, 1.24 + kind * 0.03, o * 0.68, 1.16 + kind * 0.1, 0.085, 0.05, 1.2, 0.5, low);
  }
}

/** A bead of silk swells in her jaws: hit it before it leaves. */
export function drawBead(s: ShapeBatch, sim: Sim, posture: Posture, t: number): void {
  if (sim.windingUp !== "spit") return;
  const k = sim.weaver.modeTime / sim.weaver.modeLength;
  const [x, y] = posture.onHead(0, 2.42);
  s.glow(x, y, 0.8 + 1.9 * k, GOLD, 0.5 * k);
  s.ball(x, y, 0.12 + 0.36 * k + Math.sin(t * 40) * 0.02 * k, PALE, 0.3, 0.2, 0.7 + k);
}
