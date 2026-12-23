import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { INK, RED } from "../palette.ts";

/** One curved spine: dark at the root, hot at the point. */
export function drawQuill(s: ShapeBatch, x: number, y: number, a: number, len: number, bend: number, hot: number): void {
  const mx = x + Math.cos(a) * len * 0.55;
  const my = y + Math.sin(a) * len * 0.55;
  const tx = mx + Math.cos(a + bend) * len * 0.45;
  const ty = my + Math.sin(a + bend) * len * 0.45;
  s.tube(x, y, mx, my, 0.115, 0.07, INK, 1.5, 0.5);
  s.limb(mx, my, tx, ty, 0.07, 0.012, mix3(INK, RED, 0.25 + 0.5 * hot), 1.3, 0.4, 0.5 * hot);
  const ux = mx + (tx - mx) * 0.4;
  const uy = my + (ty - my) * 0.4;
  s.line(ux, uy, tx, ty, 0.03, 0.012, RED, 0.55 + 0.45 * hot, 0.7);
  s.glow(tx, ty, 0.2 + 0.16 * hot, RED, 0.28 + 0.5 * hot);
}
