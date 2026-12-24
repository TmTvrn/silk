import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Frame } from "../frame.ts";
import { EDGE, IRON } from "./ironwork.ts";

const LEATHER: Rgb = [0.085, 0.05, 0.036];
const STRAP: Rgb = [0.17, 0.115, 0.07];
const SHROUD: Rgb = [0.3, 0.27, 0.235];
const CAP: Rgb = [0.1, 0.04, 0.045];
const BARS = 14;

const at = new Frame();

/** The lift itself, with its lamp still lit, somebody's luggage, and the boy who worked it. */
export function drawCage(s: ShapeBatch, y: number, glow: Rgb, swing: number, lever: number, t: number, floor: number): void {
  s.shade(0, y - 4, 9, 0.6);
  s.glow(0, y - 5, 8, glow, 0.32);
  drawAttendant(s, 2.6, y - 8.9, swing, lever, t);
  // What they had packed. It slides about.
  drawCase(s, -5.6, y - 9.05, 1.55, 1.5, swing * 0.05, true);
  drawCase(s, -5.4 + swing * 0.3, y - 7.5, 1.05, 0.72, swing * 0.12, false);
  drawCase(s, 7.5 + swing * 0.2, y - 9.05, 1.2, 1.15, -swing * 0.06, true);
  s.limb(-3.2, y - 8.8, -3.2, y - 8.1, 0.62, 0.62, [0.12, 0.09, 0.085], 1, 0.2);
  s.limb(-3.75, y - 7.75, -2.65, y - 7.75, 0.16, 0.16, [0.15, 0.115, 0.105], 1, 0.2);

  // The lamp.
  at.set(0, y - 1.2, swing);
  at.line(s, 0, 0, 0, -2.3, 0.035, 0.035, EDGE, 1);
  at.limb(s, -0.3, -2.42, 0.3, -2.42, 0.13, 0.13, IRON, 1.2, 0.8);
  s.glow(at.X(0, -2.8), at.Y(0, -2.8), 3, glow, 0.7);
  at.ball(s, 0, -2.76, 0.4, glow, 0.2, 0, 1.3);

  const low = Math.max(y - 10, floor - 1);
  for (let i = 0; i <= BARS; i++) {
    const x = -9.4 + (i * 18.8) / BARS;
    s.limb(x, y - 1, x, low, 0.065, 0.065, IRON, 1.2, 0.4);
    if (i === BARS) break;
    for (let k = 0; k < 3; k++) {
      const v = y - 1.6 - k * 2.6;
      if (v < low) break;
      s.line(x, v, x + 18.8 / BARS, v - 2.6, 0.036, 0.036, IRON, 1);
      s.line(x + 18.8 / BARS, v, x, v - 2.6, 0.036, 0.036, IRON, 1);
      s.ball(x + 9.4 / BARS, v - 1.3, 0.075, [0.1, 0.085, 0.06], 1.1, 1);
    }
  }
  s.limb(-9.5, y - 9.6, 9.5, y - 9.6, 0.5, 0.5, IRON, 1, 0.3);
}

function drawCase(s: ShapeBatch, x: number, y: number, w: number, h: number, angle: number, strapped: boolean): void {
  at.set(x, y, angle);
  const r = Math.min(0.2, h * 0.3);
  for (let i = 0; i < 3; i++) {
    const v = r + ((h - 2 * r) * i) / 2;
    at.limb(s, -w + r, v, w - r, v, r + (h - 2 * r) * 0.27, r + (h - 2 * r) * 0.27, LEATHER, 0.8, 0.3);
  }
  at.line(s, -w, h * 0.62, w, h * 0.62, 0.03, 0.03, [0.03, 0.02, 0.016], 0.9);
  if (strapped) for (const o of [-0.5, 0.5]) at.limb(s, o * w, 0.04, o * w, h - 0.04, 0.075, 0.075, STRAP, 0.7, 0.4);
  for (const o of [-0.86, 0.86]) at.ball(s, o * w, h * 0.62, 0.075, EDGE, 0.8, 1);
  at.limb(s, -0.2, h + 0.14, 0.2, h + 0.14, 0.05, 0.05, LEATHER, 1.1, 0.4);
}

/** Put to bed at his post, with his cap on. */
export function drawAttendant(s: ShapeBatch, x: number, y: number, swing: number, lever: number, t: number): void {
  at.set(x, y, swing * 0.18 - 0.12 * (lever - 0.7));
  const breath = Math.sin(t * 1.1) * 0.012;
  s.wound(at.X(0, 0.3), at.Y(0, 0.3), at.X(0, 2.5), at.Y(0, 2.5), 0.42, 0.62 + breath, SHROUD, 0.7, 0.4, 0, 7);
  s.wound(at.X(0, 2.4), at.Y(0, 2.4), at.X(0.03, 3.5), at.Y(0.03, 3.5), 0.6 + breath, 0.42, SHROUD, 0.7, 1.7, 0, 7);
  // It is on straight. She would have seen to that.
  at.limb(s, -0.34, 3.9, 0.34, 3.9, 0.2, 0.2, CAP, 0.9, 0.4);
  at.limb(s, -0.4, 3.74, 0.5, 3.72, 0.07, 0.07, [0.03, 0.026, 0.03], 1.2, 1.2);
  at.ball(s, 0, 3.92, 0.075, [0.3, 0.22, 0.11], 1, 1.2);
  // One hand was still on the lever.
  const a = 1.05 - lever * 0.62;
  const kx = x + 1.3 + Math.sin(a) * 1.5;
  const ky = y + 0.2 + Math.cos(a) * 1.5;
  s.wound(at.X(0.45, 2.2), at.Y(0.45, 2.2), kx, ky, 0.2, 0.17, SHROUD, 0.7, 0.8, 0, 7);
  s.limb(x + 1.3, y + 0.2, kx, ky, 0.075, 0.065, IRON, 1.2, 0.6);
  s.ball(x + 1.3, y + 0.16, 0.24, IRON, 1.2, 0.6);
  s.ball(kx, ky + 0.05, 0.16, [0.16, 0.11, 0.055], 1, 1.2);
}
