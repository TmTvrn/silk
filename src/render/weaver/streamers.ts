/** Everything about her that is loose, on the way down: ends of silk, a hem, a handkerchief. It all goes up. */
import { clamp01 } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, NIB } from "../palette.ts";
import type { Posture } from "./posture.ts";

/** Where on her each comes from, how long it is, how thick, and how fast it flutters. */
const ENDS = [[-1.5, 0.1, 6.4, 0.05, 7.3], [1.55, 0.2, 5.2, 0.042, 9.1], [-0.95, 1.5, 4.4, 0.036, 11.2], [1.05, 1.4, 5.6, 0.05, 8.2], [-0.2, -0.6, 7.2, 0.034, 6.6]] as const;
const LINKS = 9;

/** `there` is how fast it is all going by, 0 to 1. */
export function drawStreamers(s: ShapeBatch, posture: Posture, there: number, t: number): void {
  if (there < 0.02) return;
  for (const [n, [ox, oy, long, r, rate]] of ENDS.entries()) {
    let [px, py] = posture.onBody(ox, oy);
    for (let i = 1; i <= LINKS; i++) {
      const u = i / LINKS;
      // A wave that runs up it, and is wider the further it is from anything that has hold of it.
      const x = px + Math.sin(t * rate - i * 0.95 + n) * 0.42 * u + Math.sign(ox) * 0.12 * (1 - u);
      const y = py + (long / LINKS) * there;
      s.line(px, py, x, y, r * (1.2 - u * 0.5) + 0.03, r * (1.1 - u * 0.5) + 0.03, NIB, 0.55 * there);
      s.cord(px, py, x, y, r * (1.2 - u * 0.6), r * (1.1 - u * 0.6), BONE, there, 0, i, 5, 1.3);
      [px, py] = [x, y];
    }
  }
}

export const falling = (sim: Sim): number => sim.phase === "fall" ? clamp01(sim.falling.speed / 14) : 0;
