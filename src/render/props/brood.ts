import type { Brood } from "../../sim/types.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, INK, RED } from "../palette.ts";

/** Her young, let down on threads. */
export function drawBrood(s: ShapeBatch, brood: readonly Brood[]): void {
  for (const b of brood) {
    s.line(b.x, b.y + 0.3, b.x + Math.sin(b.age) * 0.1, Math.max(31, b.y + 8), 0.022, 0.018, BONE, 0.5);
    const kick = Math.sin(b.age * 9);
    for (let i = 0; i < 8; i++) {
      const o = i < 4 ? -1 : 1;
      const p = i % 4;
      const a = 0.75 - p * 0.55 + kick * 0.09 * (p % 2 ? 1 : -1);
      const kx = b.x + o * (0.5 + Math.cos(a) * 0.32);
      const ky = b.y + Math.sin(a) * 0.62 + 0.24;
      s.limb(b.x + o * 0.2, b.y, kx, ky, 0.065, 0.045, INK, 1.2, 0.2);
      s.limb(kx, ky, kx + o * 0.2, ky - 0.62, 0.045, 0.012, INK, 1.2, 0.2);
    }
    s.ball(b.x, b.y + 0.38, 0.44, INK, 1.1, 0.7);
    s.ball(b.x, b.y - 0.12, 0.27, INK, 1.1, 0.6);
    for (const o of [-1, 1]) s.ball(b.x + o * 0.1, b.y - 0.24, 0.05, RED, 0, 0, 1.6);
  }
}
