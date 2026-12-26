/**
 * What hangs about the edge of a hole in the wall. The hole itself, and the night beyond it, are the hotel's
 * (hotel/shaft/outside.ts): here is only the wallpaper that has not quite gone yet, and dust that has.
 */
import { vary } from "../../../../shared/math.ts";
import { ROW_HALF } from "../../../../sim/tuning.ts";
import type { Sky } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { CRUMB, LEAF } from "../../../engine/shapeBatch.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";

const PAPER: Rgb = [0.1, 0.098, 0.135];
const BACK: Rgb = [0.2, 0.185, 0.18];
const MOONLIT: Rgb = [0.5, 0.66, 1];

export function drawSky(s: ShapeBatch, g: Sky, m: GuestMind, now: Senses): void {
  const { side } = g;
  // Not at every row of it, or it would be a fringe.
  if (vary(g.id, 3) < 0.6) {
    const [x, y] = [side * 9.85, g.y + ROW_HALF * (vary(g.id, 4) - 0.5)];
    let [px, py] = [x, y];
    // A strip of it streams out into the shaft and snaps at the end. It comes to a point, or it would be taken for one of your family.
    for (let i = 1; i <= 7; i++) {
      const t = m.clock * 5 - i * 0.8;
      const [nx, ny] = [px - side * 0.2, py - 0.1 + 0.1 * Math.sin(t) * now.sway * (0.4 + i * 0.18)];
      s.tube(px, py, nx, ny, 0.34 - i * 0.044, 0.296 - i * 0.044, Math.sin(t) > 0 ? PAPER : BACK, 0.7, 0.05);
      [px, py] = [nx, ny];
    }
  }
  // What the wind takes off it goes out, and does not come back.
  for (let i = 0; i < 3; i++) {
    const k = (m.clock * (0.25 + 0.1 * i) + vary(g.id, i + 9)) % 1;
    s.cutout(i ? CRUMB : LEAF, side * (9 + k * 5), g.y + (vary(g.id, i + 20) - 0.5) * 2.6 + Math.sin(k * 7 + i) * 0.5 + k * 0.8, 0.09 + 0.05 * i, m.clock * 5 + i, m.clock * 2 + i, MOONLIT, 0.6 * Math.sin(k * Math.PI));
  }
}
