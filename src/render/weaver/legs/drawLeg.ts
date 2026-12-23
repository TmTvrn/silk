import { distance } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { RED } from "../../palette.ts";
import type { Pair } from "../anatomy.ts";
import { drawFoot } from "./foot.ts";
import type { Leg } from "./leg.ts";

/** Whether the end of it is a weapon, how big it is, and the light that comes from under it. `index` is which leg it is: no two were turned alike. */
export interface LegLook {
  claw: number;
  side: number;
  size: number;
  low: Rgb;
  index?: number;
}

/** The drawings of a leg in shaders/shell.ts, one to a piece. */
const THIGH = 2;
const SHIN = 3;
const NEEDLE = 4;
const KNUCKLE = 5;
/** The paper each is drawn on is this much to either side. */
const PAPER = 0.42;
/** What a claw is when she means it: hot all through. */
const CLAW: Rgb = [RED[0] * 1.7, RED[1] * 1.7, RED[2] * 1.7];
/** How far each bone is bowed, for its length. */
export const BOW = { thigh: 0.035, shin: 0.05, needle: -0.06 } as const;

/** What it keeps the light off: sharp and close where the foot meets the wall, and loose where the knee stands away from it. */
export function castLeg(s: ShapeBatch, l: Leg, size: number): void {
  const up = l.state === "plant" ? 0.06 : 0.42;
  const [kx, ky] = l.knee;
  const [ax, ay] = l.ankle;
  s.cast(l.x + up * 0.5, l.y - up, ax + 0.3, ay - 0.5, 0.18 * size, 0.36 * size, 0.5, 0.8);
  s.cast(ax + 0.3, ay - 0.5, kx + 0.6, ky - 1, 0.36 * size, 0.66 * size, 0.4, 0.5);
}

export function drawLeg(s: ShapeBatch, l: Leg, o: LegLook): void {
  const { claw, side, low, index = side > 0 ? 4 : 0 } = o;
  const { hip, knee, ankle } = l;
  // Coming toward you, it is a little bigger.
  const k = o.size * (1.1 - 0.1 * Math.abs(l.bulge));
  const own = index + 1;
  const [kx, ky] = knee;
  const bone = (kind: number, [ax, ay]: Pair, [bx, by]: Pair, bow: number, glow: Rgb, tone: number): void => {
    const off = bow * side * l.bulge * distance(bx - ax, by - ay);
    s.shell(ax, ay, bx, by, PAPER * k, PAPER * k, glow, kind, off, Math.abs(off) + 0.1 * k, own, tone);
  };
  bone(SHIN, knee, ankle, BOW.shin, low, 0.5);
  bone(THIGH, hip, knee, BOW.thigh, low, 0.5);
  // Out of the crook of it, which is where a knuckle points.
  const a = distance(hip[0] - kx, hip[1] - ky) || 1;
  const b = distance(ankle[0] - kx, ankle[1] - ky) || 1;
  const ox = (kx - hip[0]) / a + (kx - ankle[0]) / b;
  const oy = (ky - hip[1]) / a + (ky - ankle[1]) / b;
  s.shell(kx, ky, kx + ox * 0.01, ky + oy * 0.01, 0.3 * k, 0.3 * k, low, KNUCKLE, 0, 0, own);
  bone(NEEDLE, ankle, [l.x, l.y], BOW.needle, CLAW, claw);
  if (claw < 0.5) drawFoot(s, l, side, k);
  if (claw > 0.05) s.glowLine(ankle[0], ankle[1], l.x, l.y, 0.62, 0.3, RED, claw * 0.5);
}
