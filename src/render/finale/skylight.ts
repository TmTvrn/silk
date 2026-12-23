import { smooth } from "../../shared/math.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { INK } from "../palette.ts";

/** Where the roof is, once `open` of the way is behind you. */
export const roofAt = (open: number): number => 13.4 + (1 - open) * 16;
/** The middle of the beam you catch hold of, the same way. */
export const beamAt = (open: number): number => roofAt(smooth(open)) - 2.5;

/** The top of the shaft, and the sky through what is left of it. `lit` is how much of it still gets in. */
export function drawSkylight(s: ShapeBatch, open: number, lit: number, won: boolean, light: Rgb): void {
  if (open < 0.01) return;
  const e = smooth(open);
  const y = roofAt(e);
  s.glow(0, y, 16, light, (won ? 0.24 : 0.2) * e * lit);
  s.glow(0, y + 1, 6, light, (won ? 0.55 : 0.4) * e * lit);
  // The old glazed roof of the shaft: a fan of ironwork, broken in the middle.
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (Math.PI * i) / 8;
    if (i === 4) continue;
    s.limb(Math.cos(a) * 2.0, y - 0.1 + Math.sin(a) * -2.0, Math.cos(a) * 11.4, y - 0.1 + Math.sin(a) * -7, 0.16, 0.22, INK, 0.9, 0.2);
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
  for (let i = -5; i <= 5; i++) s.ball(i * 2, by, 0.13, INK, 1.4, 0.8);
}
