/**
 * The bottom of the lift, in the cellar, with her under it. You have only ever
 * seen the top of it, coming. It is a floor's worth of iron and other people's
 * luggage, the cable has gone, and it is her back that is holding it off you.
 */
import { clamp01 } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { GOLD, NIB, RED } from "../../palette.ts";
import { EDGE, IRON, WALL } from "./ironwork.ts";

/** How far below where the game has the lift she has it on her. */
export const UNDERSIDE = 1.2;
/** The two girders under the floor, and the buffers they carry. */
export const GIRDER = 0.42;
export const BUFFERS = [-5.8, 5.8] as const;
export const BARS = 9;

/** How it lies on her at this moment. */
export interface Weight {
  /** The underside of it, and how far that is off the level from one wall to the other. */
  y: number;
  lean: number;
  /** How far the broken cable has swung. */
  swing: number;
  /** She has not got it: 0 to 1. */
  slipping: number;
  t: number;
}

const FLOOR: Rgb = [0.052, 0.047, 0.05];
const BOARDS: Rgb = [0.075, 0.048, 0.033];

export function drawPinned(s: ShapeBatch, w: Weight, high: number): void {
  const { lean, y } = w;
  const at = (x: number): number => y + (lean * x) / 9.3;
  // Inside it is dark. The lamp went when the cable did.
  s.ribbon(0, y + 1.2, 0, high + 1, 9.6, 9.6, [0.012, 0.011, 0.016], 0.94, 0.94, 0);
  for (let i = 0; i < BARS; i++) {
    const x = -8.8 + (i * 17.6) / (BARS - 1);
    s.limb(x, at(x) + 1.4, x, high + 1, 0.13, 0.13, IRON, 1, 0.5);
  }
  s.limb(-9.3, at(-9.3) + 1.15, 9.3, at(9.3) + 1.15, 0.36, 0.36, BOARDS, 0.7, 0.2);
  s.line(-9.5, at(-9.5) + 0.44, 9.5, at(9.5) + 0.44, 0.52, 0.52, NIB, 0.9);
  s.limb(-9.4, at(-9.4) + GIRDER, 9.4, at(9.4) + GIRDER, 0.42, 0.42, FLOOR, 1.2, 0.6);
  s.line(-9.2, at(-9.2) + 0.09, 9.2, at(9.2) + 0.09, 0.04, 0.04, EDGE, 0.8);
  for (let i = 0; i < 13; i++) {
    const x = -8.7 + i * 1.45;
    s.ball(x, at(x) + 0.46, 0.11, IRON, 1.5, 1);
  }
  for (const x of BUFFERS) {
    s.limb(x, at(x) + 0.1, x, at(x) - 0.62, 0.26, 0.26, IRON, 1.3, 0.8);
    s.limb(x - 0.52, at(x) - 0.72, x + 0.52, at(x) - 0.72, 0.17, 0.17, IRON, 1.5, 1);
  }
  for (const d of [-1, 1]) s.limb(d * WALL, at(d * WALL) - 0.5, d * WALL, high + 1, 0.2, 0.2, IRON, 1, 0.4);
  cable(w, (x0, y0, x1, y1, r) => {
    s.line(x0, y0, x1, y1, r + 0.05, r + 0.05, NIB, 0.9);
    s.cord(x0, y0, x1, y1, r, r, [0.2, 0.19, 0.2], 1, 0, y0, 7);
  });
}

/** What was holding it up. It has come down in a loop over one side, and the end of it has burst like a brush. */
export function cable({ lean, swing, y }: Weight, piece: (x0: number, y0: number, x1: number, y1: number, r: number) => void): void {
  let [px, py] = [7.9, y + 1 + lean];
  let a = 0.1;
  for (let i = 0; i < 9; i++) {
    a += (i < 4 ? 0.02 : -0.13) + swing * 0.16;
    const [x, v] = [px + Math.sin(a) * 0.42, py - Math.cos(a) * 0.42];
    piece(px, py, x, v, 0.15);
    [px, py] = [x, v];
  }
  for (let i = -2; i <= 2; i++) piece(px, py, px + Math.sin(a + i * 0.42) * 0.62, py - Math.cos(a + i * 0.42) * 0.62, 0.035);
}

/** What will hurt you about it, and when: it shows red along the bottom while it has her. */
export function drawPress(s: ShapeBatch, { lean, slipping, t, y }: Weight): void {
  // The side that has gone, and that you are wanted on.
  const low = clamp01((Math.abs(lean) - 0.6) / 0.8);
  if (low > 0) {
    const d = lean > 0 ? -1 : 1;
    s.glowLine(d * 2, y - 0.05 + lean * d * 0.2, d * 9.4, y - 0.05 + lean * d, 0.3, 1.1, GOLD, 0.34 * low);
    s.line(d * 2, y + 0.05 + lean * d * 0.2, d * 9.4, y + 0.05 + lean * d, 0.03, 0.1, GOLD, 0.95 * low);
  }
  if (slipping < 0.02) return;
  const k = slipping * (0.75 + 0.25 * Math.sin(t * 15));
  for (const d of [-1, 1]) {
    s.glowLine(d * 3.4, y - 0.05 + lean * d * 0.37, d * 9.4, y - 0.05 + lean * d, 0.6, 0.8, RED, 0.24 * k);
    s.line(d * 3.4, y + 0.05 + lean * d * 0.37, d * 9.4, y + 0.05 + lean * d, 0.035, 0.05, RED, 0.8 * k);
  }
}
