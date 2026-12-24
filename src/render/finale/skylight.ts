import { clamp01, smooth } from "../../shared/math.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { INK } from "../palette.ts";

/** Where the roof is, once `open` of the way is behind you. */
export const roofAt = (open: number): number => 13.4 + (1 - open) * 16;
/** The middle of the beam you catch hold of, the same way. */
export const beamAt = (open: number): number => roofAt(smooth(open)) - 2.5;

/** The sky before the sun is in it, with it, and once she has had it covered. Before, it is dim enough that you and your line stand out against it. */
const HELD: Rgb = [0.13, 0.17, 0.25];
const MORNING: Rgb = [0.2, 0.47, 0.88];
const SHUT: Rgb = [0.05, 0.056, 0.088];
const SUN: Rgb = [2, 1.62, 1.1];
/** Panes that never fell out: along which rib, how far up it, and how big. */
const PANES = [[1, 5.1, 1.2], [2, 3.1, 0.8], [3, 4.7, 1], [5, 2.7, 0.7], [6, 4.9, 1.1], [7, 3.5, 1.3]] as const;

/** The top of the shaft, and the sky through what is left of it. `lit` is how much of it still gets in. */
export function drawSkylight(s: ShapeBatch, open: number, lit: number, won: boolean, light: Rgb, painted: boolean): void {
  if (open < 0.01) return;
  const e = smooth(open);
  const y = roofAt(e);
  // How far the morning has come: the light says so by going from cold to warm.
  const day = won ? clamp01((light[0] - light[2] + 0.16) / 0.56) : 0;
  const sky = mix3(SHUT, mix3(HELD, MORNING, day), lit);
  for (const x of [-7, 0, 7]) s.shade(x, y + 5, 7.6, 0.9 * e, sky);
  // It comes in under the eaves too, all along.
  s.shade(0, y - 1.4, 13, 0.34 * e, mix3(sky, light, 0.15 * lit));

  // Straight down through the hole, and off to the sides where the ribs let it.
  for (const [i, lean] of [-0.42, -0.17, 0.05, 0.3].entries()) {
    const w = i % 2 ? 1.5 : 0.9;
    const reach = 19 + (i % 3) * 5;
    s.ribbon(lean * 2.4, y + 1.2, lean * 2.4 + lean * reach, y + 1.2 - reach, w * 0.6, w * 2.6, light, (0.05 + 0.055 * day) * e * lit, 0);
  }
  s.glow(0, y, 16, light, (0.045 + 0.045 * day) * e * lit);
  s.glow(0, y + 1, 6, light, (0.05 + 0.07 * day) * e * lit);
  if (day > 0) {
    s.glow(0.2, y + 0.9, 3, SUN, 0.34 * day * lit);
    s.ball(0.2, y + 0.9, 0.86, SUN, 0, 0, 1.6, day * lit);
  }

  if (!painted) drawIron(s, open, y, light, e * lit);
}

/** The same, for as long as the painted one is not there. */
function drawIron(s: ShapeBatch, open: number, y: number, light: Rgb, shine: number): void {
  // The old glazed roof of the shaft: a fan of ironwork, broken in the middle.
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (Math.PI * i) / 8;
    if (i === 4) continue;
    s.limb(Math.cos(a) * 2.0, y - 0.1 + Math.sin(a) * -2.0, Math.cos(a) * 11.4, y - 0.1 + Math.sin(a) * -7, 0.16, 0.22, INK, 0.9, 0.2);
  }
  for (const [rib, r, size] of PANES) {
    // A corner of glass in the angle of the iron, and the light running down the broken edge of it.
    const a = (Math.PI * rib) / 8;
    const [px, py] = [Math.cos(a) * r, y + Math.sin(a) * r * 0.66];
    const o = rib < 4 ? -1 : 1;
    s.line(px, py + size * 0.5, px + o * size * 0.8, py + 0.1, 0.03, 0.02, light, 0.7 * shine, 0.7);
    s.line(px + o * size * 0.8, py + 0.1, px + o * size * 0.3, py - size * 0.4, 0.02, 0.035, light, 0.5 * shine, 0.7);
  }
  for (const r of [2.0, 6.2]) {
    for (let i = 0; i < 16; i++) {
      const a0 = (Math.PI * i) / 16;
      const a1 = (Math.PI * (i + 1)) / 16;
      s.limb(Math.cos(a0) * r, y + Math.sin(a0) * r * (r > 3 ? 0.62 : 1), Math.cos(a1) * r, y + Math.sin(a1) * r * (r > 3 ? 0.62 : 1), 0.14, 0.14, INK, 0.9, 0.2);
    }
  }
  const by = beamAt(open);
  s.limb(-11, by, 11, by, 0.34, 0.34, INK, 1.2, 0.4);
  for (const o of [-1, 1]) s.line(0, by + 0.27, o * 9, by + 0.27, 0.05, 0.03, light, 0.75 * shine, 0.8, 0);
  for (let i = -5; i <= 5; i++) s.ball(i * 2, by, 0.13, INK, 1.4, 0.8);
}
