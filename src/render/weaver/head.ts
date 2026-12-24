/** The front of her: her back, her hood and her jaws, and what they give away. Her eyes are in eyes.ts. */
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BROW, HOLLOW, HOOD, JAW, LID, TURNED } from "../engine/shaders/carapace.ts";
import { GOLD, PALE, RED } from "../palette.ts";
import type { Pair } from "./anatomy.ts";
import { HIPS, LEG_COUNT, kindness, pairOf, sideOf } from "./anatomy.ts";
import type { Posture } from "./posture.ts";
import type { Temper } from "./temper.ts";

type Place = (x: number, y: number) => [number, number];

/** Hair, or what does for it: black thread, stiff with age. */
const THREAD: Rgb = [0.012, 0.012, 0.018];
/** A pin somebody lost in her. */
const PIN: Rgb = [0.13, 0.15, 0.17];
/** Where they went in, and which way they lean. */
const PINS = [[-0.52, -0.42, -0.95, -0.98], [-0.36, -0.5, -0.5, -1.2], [0.62, 0.1, 1.0, -0.3]] as const;

/** One piece of her, drawn whole. (`x`, `y`) is its middle on whichever part of her `at` measures, `w` and `h` half its size, and `turn` how far it leans. */
function piece(s: ShapeBatch, kind: number, at: Place, x: number, y: number, w: number, h: number, turn: number, low: Rgb, b = 0, c = 0, d = 0): void {
  const [mx, my] = at(x, y);
  const [xx, xy] = at(x + w * Math.cos(turn), y + w * Math.sin(turn));
  const [yx, yy] = at(x - Math.abs(h) * Math.sin(turn), y + h * Math.cos(turn));
  s.drawn(kind, mx, my, xx - mx, xy - my, yx - mx, yy - my, low, b, c, d);
}

/** The roots of the legs: turned black wood, like the feet of a chest. */
export function drawHips(s: ShapeBatch, posture: Posture, low: Rgb): void {
  const on: Place = (x, y) => posture.onBody(x, y);
  piece(s, TURNED, on, 0, -1.02, 0.5, 0.34, Math.PI, low, 9, 0.38, 0.4);
  for (let i = 0; i < LEG_COUNT; i++) {
    const [hx, hy] = HIPS[pairOf(i)] as Pair;
    const x = sideOf(i) * hx;
    piece(s, TURNED, on, x * 0.86, hy * 0.92, 0.5, 0.42, Math.atan2(-x * 0.5, hy * 0.3), low, i, 0.31, 0.05);
  }
}

/** Her back, and the dark under the hood. */
export function drawShield(s: ShapeBatch, posture: Posture, low: Rgb): void {
  const on: Place = (x, y) => posture.onBody(x, y);
  piece(s, LID, on, 0, 0, 1.45, 1.25, 0, low);
  for (const [ax, ay, bx, by] of PINS) {
    const a = on(ax, ay);
    const m = on(ax * 0.35 + bx * 0.65 + 0.04, ay * 0.35 + by * 0.65);
    const b = on(bx, by);
    s.line(a[0], a[1], m[0], m[1], 0.014, 0.018, PIN, 1);
    s.line(m[0], m[1], b[0], b[1], 0.018, 0.02, PIN, 1);
    s.ball(b[0], b[1], 0.055, THREAD, 0, 0);
  }
  piece(s, HOLLOW, (x, y) => posture.onHead(x, y), 0, 1.44, 1.05, 0.68, 0, low);
}

/** Bristles along her temples, bent like old pins. They stir as she turns. */
function drawBristles(s: ShapeBatch, posture: Posture): void {
  const stir = posture.nodX.at * 0.8;
  const drop = posture.nodY.at * 0.6;
  for (let i = 0; i < 5; i++) {
    for (const o of [-1, 1]) {
      const odd = Math.sin(i * 7.3 + o * 2.1);
      const y = 0.42 + i * 0.2 + odd * 0.05;
      const out = 0.72 + i * 0.09;
      const long = 0.24 + 0.14 * Math.abs(odd);
      const [ax, ay] = posture.onHead(o * out, y);
      const [mx, my] = posture.onHead(o * (out + long) + stir * 0.4, y - 0.12 - odd * 0.05);
      const [bx, by] = posture.onHead(o * (out + long * 1.35) + stir, y + 0.06 + odd * 0.12 - drop);
      s.line(ax, ay, mx, my, 0.026, 0.016, THREAD, 1);
      s.line(mx, my, bx, by, 0.016, 0.006, THREAD, 1);
    }
  }
}

/** Everything that opens. `wide` is how far. */
export function drawJaws(s: ShapeBatch, sim: Sim, posture: Posture, temper: Temper, t: number, low: Rgb): void {
  const at: Place = (x, y) => posture.onHead(x, y);
  const gape = gapeOf(sim, temper, t);
  for (const o of [-1, 1]) {
    // It swings from the root, and the points all but meet where your line goes in.
    const x = o * (0.29 + gape * 0.55);
    piece(s, JAW, at, x, 2.12, o * 0.5, 0.5, -o * gape * 0.75, low, o);
  }
}

export function gapeOf(sim: Sim, temper: Temper, t: number): number {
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

/** The hood comes down over a stare, and lifts when there is nothing left to be angry about. Each half of the brow has a mind of its own. */
export function drawHoods(s: ShapeBatch, sim: Sim, posture: Posture, { menace }: Temper, low: Rgb): void {
  const at: Place = (x, y) => posture.onHead(x, y);
  const kind = kindness(sim);
  const down = -kind * 0.1;
  drawBristles(s, posture);
  piece(s, HOOD, at, 0, 0.85 + down * 0.5, 1.28, 0.98, 0, low, 0, 0, -0.1);
  for (const o of [-1, 1]) {
    const lean = menace * 0.2 - kind * 0.34 + (o > 0 ? 0.03 : -0.02);
    // Hinged at the temple.
    const x = o * (0.98 - 0.45 * Math.cos(lean));
    piece(s, BROW, at, x, 1.3 + down + 0.45 * Math.sin(lean), -o * 0.75, 0.42, -o * lean, low, -0.45, 0, o > 0 ? 0 : -0.15);
  }
  // What gets out from under it.
  if (menace > 0.05) for (const o of [-1, 1]) s.glow(...at(o * 0.3, 1.55), 1.1, RED, menace * 0.15);
}

/** A bead of silk swells in her jaws: hit it before it leaves. */
export function drawBead(s: ShapeBatch, sim: Sim, { x, y }: Point, t: number): void {
  if (sim.windingUp !== "spit") return;
  const k = sim.weaver.modeTime / sim.weaver.modeLength;
  s.glow(x, y, 0.8 + 1.9 * k, GOLD, 0.5 * k);
  s.ball(x, y, 0.12 + 0.36 * k + Math.sin(t * 40) * 0.02 * k, PALE, 0.3, 0.2, 0.7 + k);
}
