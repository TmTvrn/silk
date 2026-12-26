/** What is broken across the shaft at the very bottom of it. */
import type { Rgb } from "../../engine/colour.ts";
import { KEY } from "../../engine/shapeBatch.ts";
import { WET } from "../../palette.ts";
import { wrap } from "../../../shared/math.ts";
import { EDGE, IRON, quirk } from "./ironwork.ts";
import type { Span } from "./span.ts";

const COPPER: Rgb = [0.15, 0.066, 0.036];
const CRUST: Rgb = [0.07, 0.115, 0.095];
const HANDLE: Rgb = [0.15, 0.095, 0.05];
const FELT: Rgb = [0.24, 0.13, 0.13];
const LINING: Rgb = [0.04, 0.024, 0.026];
const BRASS: Rgb = [0.24, 0.17, 0.08];
/** They were good umbrellas. */
const SILKS: readonly Rgb[] = [[0.05, 0.06, 0.085], [0.09, 0.05, 0.058], [0.06, 0.075, 0.062]];

/** Whatever was left behind, hung up where whoever left it would be sure to see it. */
export function lostProperty(w: Span): void {
  const { s, at } = w;
  w.along(1.9, (u, i) => {
    const what = Math.floor(quirk(w.id, i + 6) * 4);
    const a = w.hang(i, what > 1);
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const X = (x: number, d: number): number => u + x * c + d * n;
    const Y = (x: number, d: number): number => -0.16 + x * n - d * c;
    const limb = (x0: number, d0: number, x1: number, d1: number, r0: number, r1: number, of: Rgb, gloss = 0.4): void => at.limb(s, X(x0, d0), Y(x0, d0), X(x1, d1), Y(x1, d1), r0, r1, of, 1.2, gloss);
    if (what === 0) {
      // An umbrella, by its crook.
      limb(0.16, -0.2, 0.02, -0.3, 0.04, 0.045, HANDLE);
      limb(0.02, -0.3, 0, 0.3, 0.045, 0.036, HANDLE);
      limb(0, 0.28, 0, 0.9, 0.05, 0.16, SILKS[i % 3] ?? COPPER);
      limb(0, 0.9, 0, 1.26, 0.16, 0.02, SILKS[i % 3] ?? COPPER);
      for (const o of [-0.06, 0.05]) at.line(s, X(o * 0.4, 0.34), Y(o * 0.4, 0.34), X(o * 1.7, 0.92), Y(o * 1.7, 0.92), 0.012, 0.012, EDGE, 0.7);
      limb(0, 1.24, 0, 1.4, 0.022, 0.014, BRASS, 1);
    } else if (what === 1) {
      // One slipper, by the heel.
      at.line(s, u, -0.1, X(0, 0.22), Y(0, 0.22), 0.016, 0.016, EDGE, 0.9);
      limb(0, 0.28, 0.04, 0.86, 0.1, 0.16, FELT, 0);
      limb(-0.01, 0.34, 0.01, 0.52, 0.055, 0.075, LINING, 0);
      at.ball(s, X(0.07, 0.68), Y(0.07, 0.68), 0.075, EDGE, 0.8, 0);
    } else if (what === 2) {
      // Keys to rooms that have somebody else in them now.
      at.line(s, u, -0.1, X(0, 0.24), Y(0, 0.24), 0.014, 0.014, EDGE, 0.9);
      s.ring(at.X(X(0, 0.32), Y(0, 0.32)), at.Y(X(0, 0.32), Y(0, 0.32)), 0.1, 0.02, BRASS, 1);
      for (const o of [-1, 1]) s.cutout(KEY, at.X(X(o * 0.09, 0.62), Y(o * 0.09, 0.62)), at.Y(X(o * 0.09, 0.62), Y(o * 0.09, 0.62)), 0.27, o * 0.4, at.angle + a + o * 0.24, BRASS, 1, 1);
    }
  });
}

/** Cellar: a length of the hot pipe, that she has never got anybody in to see to. */
export function steamPipe(w: Span): void {
  const { s, at, clock, half, id } = w;
  lostProperty(w);
  at.limb(s, -half, 0, half, 0, 0.26, 0.26, COPPER, 0.9, 0.7);
  at.line(s, -half, 0.15, half, 0.15, 0.03, 0.03, EDGE, 0.7);
  at.line(s, -half, -0.17, half, -0.17, 0.05, 0.05, [0.04, 0.02, 0.016], 0.8);
  w.along(2.4, (u, i) => {
    // A flange, its bolts, and what has come out of it over the years.
    for (const o of [-0.075, 0.075]) at.limb(s, u + o, 0.31, u + o, -0.31, 0.065, 0.065, IRON, 1.3, 0.8);
    for (const v of [-0.22, 0, 0.22]) at.ball(s, u, v, 0.05, EDGE, 1, 1);
    at.limb(s, u + 0.2, -0.13, u + 0.34 + quirk(id, i) * 0.4, -0.18, 0.09, 0.04, CRUST, 0.6, 0);
    // It drips.
    const k = wrap(clock * 0.45 + quirk(id, i + 90), 1);
    const fall = Math.max(0, k - 0.7) / 0.3;
    at.ball(s, u, -0.36 - fall * fall * 2.4, 0.055 * Math.min(1, k * 1.8), WET, 1, 1.8, 0.15, 1 - fall);
  });
}
