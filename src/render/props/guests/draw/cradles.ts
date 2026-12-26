import type { Cradles } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { BONE, INK, PALE } from "../../../palette.ts";
import { Frame } from "../../frame.ts";
import { cradleAt, CRADLES, wokenBy } from "../cradling.ts";
import type { GuestMind } from "../mind.ts";

const WICKER: Rgb = [0.36, 0.23, 0.12];
const STRAW: Rgb = [0.56, 0.4, 0.22];
const WOOD: Rgb = [0.24, 0.09, 0.04];
const QUILTS: readonly Rgb[] = [[0.24, 0.34, 0.55], [0.58, 0.3, 0.27], [0.56, 0.36, 0.13]];
const SKINS: readonly Rgb[] = [[0.7, 0.62, 0.5], [0.54, 0.42, 0.54]];
const at = new Frame();

/** Cradles from wall to wall, each on a cord of its own, and the ones you have rocked out of your way. */
export function drawCradles(s: ShapeBatch, g: Cradles, m: GuestMind): void {
  const woken = wokenBy(m);
  for (let i = 0; i < CRADLES; i++) {
    const { size, turn, x, y } = cradleAt(g, m, i);
    at.set(x, g.y + y, turn, size);
    const quilt = QUILTS[i % 3] as Rgb;
    const skin = SKINS[i % 2] as Rgb;
    if (m.left === 0) {
      const [kx, ky] = [x, g.y + y + 1.7];
      for (const side of [-1, 1]) s.line(at.X(side * 1.02, 0.1), at.Y(side * 1.02, 0.1), kx, ky, 0.028, 0.028, BONE, 0.7);
      // Dark from there up, or eight cords would be taken for silk.
      s.line(kx, ky, kx, ky + 48, 0.025, 0.025, INK, 0.7);
    }
    // The hood behind, whoever is in it, the quilt, and then the basket in front.
    at.limb(s, 0.42, 0.3, 0.72, 0.3, 0.52, 0.3, WICKER, 1.1);
    at.ball(s, 0.36, 0.44 + 0.03 * Math.sin(m.clock * 1.8 + i * 1.7) + (woken > 0 ? 0.12 : 0), 0.33, skin);
    at.limb(s, 0.16, 0.68, 0.56, 0.68, 0.14, 0.14, i % 2 ? PALE : quilt);
    const open = i === 5 || woken > ((i * 7) % CRADLES) * 0.05;
    for (const side of [-1, 1]) {
      if (open) at.ball(s, 0.36 + side * 0.13, 0.46, 0.075, INK, 0, 1);
      else at.line(s, 0.36 + side * 0.13 - 0.08, 0.43, 0.36 + side * 0.13 + 0.08, 0.43, 0.024, 0.024, INK, 1);
    }
    at.limb(s, -0.75, 0.12, -0.05, 0.14, 0.2, 0.22, quilt);
    at.limb(s, -0.72, -0.18, 0.72, -0.18, 0.32, 0.32, WICKER, 1.1);
    for (let k = 0; k < 3; k++) at.line(s, -0.95 + k * 0.06, -0.02 - k * 0.17, 0.95 - k * 0.06, -0.02 - k * 0.17, 0.028, 0.028, STRAW, 0.6);
    at.limb(s, -1, 0.1, 1, 0.1, 0.075, 0.075, STRAW, 1);
    at.limb(s, -0.7, 0.05, -0.62, -0.28, 0.16, 0.14, quilt);
    at.limb(s, -1.1, -0.52, -0.5, -0.8, 0.07, 0.055, WOOD, 1.2, 0.6);
    at.limb(s, -0.5, -0.8, 0.5, -0.8, 0.055, 0.055, WOOD, 1.2, 0.6);
    at.limb(s, 0.5, -0.8, 1.1, -0.52, 0.055, 0.07, WOOD, 1.2, 0.6);
  }
}
