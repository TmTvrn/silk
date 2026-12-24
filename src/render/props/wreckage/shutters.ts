import { clamp01, wrap } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { GOLD } from "../../palette.ts";
import { EDGE, IRON } from "./ironwork.ts";

const SLAT: Rgb = [0.05, 0.036, 0.03];
const STEAM: Rgb = [0.5, 0.34, 0.24];

/** The dumbwaiter: shut, and hot inside, and breathing. */
export function drawShutters(s: ShapeBatch, y: number, glow: Rgb, heat: number, t: number, floor: number): void {
  for (let i = 0; i < 9; i++) {
    const v = y - 1.7 - i * 1.16;
    if (v < floor - 1.4) break;
    s.limb(-9.3, v, 9.3, v, 0.6, 0.6, SLAT, 0.5, 0.25);
    // Dents, each from a different dinner.
    const d = Math.sin(i * 12.9) * 5.4;
    s.limb(d - 0.5, v + 0.08, d + 0.4, v + 0.02, 0.16, 0.1, [0.03, 0.022, 0.02], 0.1, 0);
    s.line(d - 0.55, v - 0.1, d + 0.4, v - 0.09, 0.016, 0.016, EDGE, 0.35);
  }
  // A handle nobody would touch.
  for (const o of [-1, 1]) s.limb(o * 0.55, y - 3.5, o * 0.55, y - 3.2, 0.08, 0.08, IRON, 1.3, 1);
  s.limb(-0.55, y - 3.2, 0.55, y - 3.2, 0.1, 0.1, IRON, 1.3, 1);
  drawSwelter(s, y, glow, heat, t, floor);
}

/** What comes out of it: the light between the slats as it swells, and steam from a vent that lets go every so often. */
export function drawSwelter(s: ShapeBatch, y: number, glow: Rgb, heat: number, t: number, floor: number): void {
  for (let i = 0; i < 9; i++) {
    const v = y - 2.28 - i * 1.16;
    if (v < floor - 2) break;
    const breath = heat * (0.86 + 0.14 * Math.sin(t * 1.9 - i * 0.7));
    s.glowLine(-7.4, v, 7.4, v, 0.1 + 0.16 * breath, 0.1 + 0.16 * breath, glow, (0.56 - i * 0.03) * breath);
    s.line(-7.5, v, 7.5, v, 0.02 + 0.045 * breath, 0.02 + 0.045 * breath, mix3(glow, GOLD, 0.5), 0.75 * breath, 0.6);
  }
  for (const o of [-1, 1]) {
    const k = wrap(t * 0.3 + (o > 0 ? 0.5 : 0), 1);
    for (let i = 0; i < 4; i++) {
      const u = clamp01((k - i * 0.045) / 0.5);
      if (u <= 0 || u >= 1) continue;
      s.glow(o * (6.6 - u * 1.1 - i * 0.12), y - 0.9 + u * (2.3 + i * 0.35), 0.35 + 1.1 * u, STEAM, 0.16 * Math.sin(u * Math.PI));
    }
  }
}
