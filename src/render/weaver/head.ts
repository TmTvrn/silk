/** The front of her: the shield, the jaws, the eyes, and what they give away. */
import { distance, ease } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, INK, PALE, RED } from "../palette.ts";
import type { Pair } from "./anatomy.ts";
import { BODY_SCALE, HIPS, LEG_COUNT, kindness, pairOf, sideOf, tiredness } from "./anatomy.ts";
import type { Posture } from "./posture.ts";
import type { Temper } from "./temper.ts";

type Place = (x: number, y: number) => [number, number];

const GROOVE: Rgb = [0.002, 0.002, 0.004];
/** Across her face, down it, and how big. She has eight. */
const EYES = [[0.21, 1.5, 0.165], [0.52, 1.3, 0.105], [0.19, 1.06, 0.06], [0.42, 0.86, 0.052]] as const;

/** One link of the shell, measured on her rather than in the shaft. */
function plate(s: ShapeBatch, at: Place, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, rim: number, gloss: number): void {
  const [ax, ay] = at(x0, y0);
  const [bx, by] = at(x1, y1);
  s.limb(ax, ay, bx, by, r0 * BODY_SCALE, r1 * BODY_SCALE, INK, rim, gloss);
}

/** The roots of the legs. */
export function drawHips(s: ShapeBatch, posture: Posture): void {
  const on: Place = (x, y) => posture.onBody(x, y);
  for (let i = 0; i < LEG_COUNT; i++) {
    const [hx, hy] = HIPS[pairOf(i)] as Pair;
    plate(s, on, sideOf(i) * hx * 0.5, hy * 0.7, sideOf(i) * hx, hy, 0.4, 0.3, 0.9, 0.3);
  }
}

/** Broad carapace, grooved outward from the middle, and the head in front of it. */
export function drawShield(s: ShapeBatch, posture: Posture): void {
  const on: Place = (x, y) => posture.onBody(x, y);
  plate(s, on, -0.28, -0.42, 0.28, -0.42, 0.78, 0.78, 1.0, 0.25);
  plate(s, on, -0.3, 0.12, 0.3, 0.12, 0.92, 0.92, 1.0, 0.45);
  for (let i = 0; i < LEG_COUNT; i++) {
    const o = sideOf(i);
    const [hx, hy] = HIPS[pairOf(i)] as Pair;
    const a = on(o * 0.1, -0.12);
    const b = on(o * hx * 0.86, hy * 0.92 - 0.04);
    s.line(a[0], a[1], b[0], b[1], 0.05, 0.02, GROOVE, 0.8);
    s.line(a[0], a[1] - 0.05, b[0], b[1] - 0.05, 0.016, 0.008, [0.11, 0.12, 0.14], 0.55);
  }
  plate(s, (x, y) => posture.onHead(x, y), 0, 0.66, 0, 1.2, 0.8, 0.74, 0.95, 0.16);
  const a = on(0, 0.2);
  const b = posture.onHead(0, 0.95);
  s.line(a[0], a[1], b[0], b[1], 0.045, 0.008, GROOVE, 0.7);
}

/** `stare` is what she is looking at. */
export function drawHead(s: ShapeBatch, sim: Sim, posture: Posture, temper: Temper, stare: Point, t: number): void {
  const at: Place = (x, y) => posture.onHead(x, y);
  drawJaws(s, at, gapeOf(sim, temper, t));
  drawEyes(s, sim, posture, temper, stare, at);
  drawHoods(s, at, temper.menace, kindness(sim));
  if (sim.windingUp === "spit") drawBead(s, at, sim.weaver.modeTime / sim.weaver.modeLength, t);
}

function gapeOf(sim: Sim, temper: Temper, t: number): number {
  const w = sim.weaver;
  const wind = sim.windingUp;
  if (wind === "spit") return 0.12 + 0.26 * (w.modeTime / w.modeLength);
  if (sim.clawing || w.mode === "stagger") return 0.3;
  if ((wind && wind !== "weave") || w.mode === "wake") return 0.18;
  if (w.mode === "bitten") return 0.16 + 0.12 * Math.sin(t * 19);
  return temper.jaw(t) * 0.2;
}

function drawJaws(s: ShapeBatch, at: Place, gape: number): void {
  for (const o of [-1, 1]) {
    plate(s, at, o * 0.25, 1.62, o * (0.31 + gape), 2.02, 0.29, 0.2, 1.1, 0.6);
    const a = at(o * (0.33 + gape), 2.06);
    const m = at(o * (0.3 + gape), 2.36);
    const b = at(o * (0.08 + gape * 0.6), 2.56);
    s.limb(a[0], a[1], m[0], m[1], 0.12, 0.08, [0.2, 0.17, 0.15], 0.9, 0.6, 0.05);
    s.limb(m[0], m[1], b[0], b[1], 0.08, 0.012, [0.42, 0.36, 0.3], 0.9, 0.6, 0.1);
  }
}

function drawEyes(s: ShapeBatch, sim: Sim, posture: Posture, temper: Temper, stare: Point, at: Place): void {
  const w = sim.weaver;
  const { menace } = temper;
  // Where it is, as her head sees it.
  const gx = stare.x - posture.x;
  const gy = stare.y - posture.y;
  const a = posture.roll + posture.head;
  const d = Math.max(6, distance(gx, gy));
  const lookX = ((gx * Math.cos(a) + gy * Math.sin(a)) / d) * 0.055;
  const lookY = ((gx * Math.sin(a) - gy * Math.cos(a)) / d) * 0.035;
  const doze = w.mode === "kept" ? ease((w.modeTime - 2.8) / 1.4) : 0;
  const shut = w.mode === "sleep" ? 0.93 : Math.max(temper.blink, temper.dim * 0.55, tiredness(sim) * 0.32 * (1 - menace), doze);
  const calm = mix3([0.72, 0.78, 0.74], [0.95, 0.82, 0.62], kindness(sim) * 0.7);
  const colour = mix3(calm, RED, menace);
  const power = (0.42 + menace * 0.75) * (1 - temper.dim * 0.8);
  for (const [ex, ey, r] of EYES) {
    for (const o of [-1, 1]) {
      const [x, y] = at(o * ex, ey);
      s.ball(x, y, r * 1.36, [0.004, 0.004, 0.006], 0.35, 0.5);
      if (shut > 0.9) {
        const p = at(o * ex - r * 0.7, ey);
        const q = at(o * ex + r * 0.7, ey);
        s.line(p[0], p[1], q[0], q[1], 0.014, 0.014, BONE, 0.35);
        continue;
      }
      const [ix, iy] = at(o * ex + lookX * (r / 0.15), ey + lookY);
      const open = 1 - shut;
      s.limb(ix - r * 0.35 * (1 - open), iy, ix + r * 0.35 * (1 - open), iy, r * open, r * open, colour, 0, 0, power);
      if (r > 0.09) s.ball(ix + 0.03, iy + r * 0.38, r * 0.24, PALE, 0, 0, 1.4 * open);
      if (menace > 0.05) s.glow(ix, iy, r * 4.4, RED, menace * 0.2);
    }
  }
}

/** A hood over each eye gives the stare a temper, or takes it away. */
function drawHoods(s: ShapeBatch, at: Place, menace: number, kind: number): void {
  const k = menace * 0.07 - kind * 0.05;
  for (const o of [-1, 1]) {
    plate(s, at, o * 0.1, 1.4 + k, o * 0.4, 1.24 + kind * 0.03, 0.055, 0.085, 1.2, 0.5);
    plate(s, at, o * 0.4, 1.24 + kind * 0.03, o * 0.68, 1.16 + kind * 0.1, 0.085, 0.05, 1.2, 0.5);
  }
}

/** A bead of silk swells in her jaws: hit it before it leaves. */
function drawBead(s: ShapeBatch, at: Place, k: number, t: number): void {
  const [x, y] = at(0, 2.42);
  s.glow(x, y, 0.8 + 1.9 * k, GOLD, 0.5 * k);
  s.ball(x, y, 0.12 + 0.36 * k + Math.sin(t * 40) * 0.02 * k, PALE, 0.3, 0.2, 0.7 + k);
}
