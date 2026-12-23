import { distance } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { INK, PALE, RED } from "../../palette.ts";
import type { Pair } from "../anatomy.ts";
import { drawFoot } from "./foot.ts";
import type { Leg } from "./leg.ts";

/** Whether the end of it is a weapon, how big it is, and the light that comes from under it. */
export interface LegLook {
  claw: number;
  side: number;
  size: number;
  low: Rgb;
}

/** Thickness along each bone, from one joint to the next. A thigh swells; a shin only tapers. */
const THIGH = [0.27, 0.385, 0.39, 0.33, 0.25] as const;
const SHIN = [0.24, 0.235, 0.205, 0.17, 0.13] as const;
const FOOT = [0.125, 0.1, 0.075, 0.05] as const;
/** How much of each bone the kneecap covers. */
const CAP = 0.055;
/** The band of paler joint between them. */
const BAND: Rgb = [0.075, 0.072, 0.085];
const NEEDLE: Rgb = [0.3, 0.28, 0.26];

const between = ([ax, ay]: Pair, [bx, by]: Pair, u: number): Pair => [ax + (bx - ax) * u, ay + (by - ay) * u];

/** One bone, bowed a little like bone rather than pipe. */
function bone(s: ShapeBatch, [x0, y0]: Pair, [x1, y1]: Pair, girth: readonly number[], bow: number, k: number, low: Rgb, hair: number, along: number): void {
  const n = girth.length - 1;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const step = distance(dx, dy) / n;
  let px = x0;
  let py = y0;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const b = 4 * u * (1 - u) * bow;
    const x = x0 + dx * u - dy * b;
    const y = y0 + dy * u + dx * b;
    s.shell(px, py, x, y, (girth[i - 1] as number) * k, (girth[i] as number) * k, low, 1, 0.5, hair * k, along + (i - 1) * step);
    px = x;
    py = y;
  }
}

/** The knee: a cap over the end of either bone, a ring of paler skin where it meets them, and the light on it. */
function knee(s: ShapeBatch, a: Pair, [kx, ky]: Pair, b: Pair, k: number, low: Rgb): void {
  s.shell(a[0], a[1], kx, ky, 0.255 * k, 0.265 * k, low, 1, 0.5, 0.1, 1);
  s.shell(kx, ky, b[0], b[1], 0.265 * k, 0.245 * k, low, 1, 0.5, 0.1, 2);
  for (const [x, y] of [a, b]) {
    const dx = x - kx;
    const dy = y - ky;
    const r = (0.25 * k) / (Math.sqrt(dx * dx + dy * dy) || 1);
    s.line(x + dy * r, y - dx * r, x - dy * r, y + dx * r, 0.024, 0.024, BAND, 0.75);
  }
  s.ball(kx - 0.06 * k, ky + 0.13 * k, 0.045 * k, PALE, 0, 0, 0.34, 0.5);
}

/** What it keeps the light off: sharp and close where the foot meets the wall, and loose where the knee stands away from it. */
export function castLeg(s: ShapeBatch, l: Leg, size: number): void {
  const up = l.state === "plant" ? 0.06 : 0.42;
  const [kx, ky] = l.knee;
  const [ax, ay] = l.ankle;
  s.cast(l.x + up * 0.5, l.y - up, ax + 0.3, ay - 0.5, 0.26 * size, 0.46 * size, 0.5, 0.8);
  s.cast(ax + 0.3, ay - 0.5, kx + 0.6, ky - 1, 0.46 * size, 0.8 * size, 0.4, 0.5);
}

export function drawLeg(s: ShapeBatch, l: Leg, o: LegLook): void {
  const { claw, side, low } = o;
  const { hip, ankle } = l;
  // Coming toward you, it is a little bigger.
  const k = o.size * (1.1 - 0.1 * Math.abs(l.bulge));
  const b = side * l.bulge;
  const above = between(l.knee, hip, CAP);
  const below = between(l.knee, ankle, CAP);
  bone(s, hip, above, THIGH, 0.035 * b, k, low, 0.15, 0);
  bone(s, below, ankle, SHIN, 0.05 * b, k, low, 0.2, 7);
  knee(s, above, l.knee, below, k, low);
  drawNeedle(s, ankle, [l.x, l.y], -0.05 * b, k, claw);
  if (claw < 0.5) drawFoot(s, l, side, k);
  if (claw > 0.05) s.glowLine(ankle[0], ankle[1], l.x, l.y, 0.62, 0.3, RED, claw * 0.5);
}

/** The last joint: ink at the ankle, horn at the point, and red when she means it. */
function drawNeedle(s: ShapeBatch, [x0, y0]: Pair, [x1, y1]: Pair, bow: number, k: number, claw: number): void {
  const n = FOOT.length - 1;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const tip = mix3(NEEDLE, RED, claw);
  let px = x0;
  let py = y0;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const b = 4 * u * (1 - u) * bow;
    const x = x0 + dx * u - dy * b;
    const y = y0 + dy * u + dx * b;
    const horn = Math.max(claw * 0.9, 0) * u + (1 - claw) * u * u * 0.8;
    const end = i === n ? 0.05 - claw * 0.035 : (FOOT[i] as number);
    s.tube(px, py, x, y, (FOOT[i - 1] as number) * k, end * k, mix3(INK, tip, horn), 1.1, 0.5, horn * (0.05 + claw * 2.2));
    px = x;
    py = y;
  }
}
