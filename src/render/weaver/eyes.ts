/** She has eight, and they do not all shut at once. */
import { distance, ease } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import { mix3 } from "../engine/colour.ts";
import { EYE } from "../engine/shaders/carapace.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, RED } from "../palette.ts";
import { kindness, tiredness } from "./anatomy.ts";
import type { Attention } from "./attention.ts";
import type { Posture } from "./posture.ts";
import type { Temper } from "./temper.ts";

/** Across her face, down it, and how big: the great pair, the pair beside it, and four she hardly uses, away in the corners. */
const EYES = [[0.27, 1.6, 0.215], [0.63, 1.62, 0.085], [0.8, 1.78, 0.042], [0.57, 1.86, 0.038]] as const;

export function drawEyes(s: ShapeBatch, sim: Sim, posture: Posture, temper: Temper, { on }: Attention): void {
  const w = sim.weaver;
  const { menace } = temper;
  // Where it is, as her head sees it.
  const gx = on.x - posture.x;
  const gy = on.y - posture.y;
  const a = posture.roll + posture.head.at;
  const d = Math.max(6, distance(gx, gy));
  const lookX = ((gx * Math.cos(a) + gy * Math.sin(a)) / d) * 0.062;
  const lookY = ((gx * Math.sin(a) - gy * Math.cos(a)) / d) * 0.04;
  const doze = dozing(sim);
  const kind = kindness(sim);
  const heavy = Math.max(temper.dim * 0.55, tiredness(sim) * 0.32 * (1 - menace), doze);
  const calm = mix3([0.74, 0.86, 0.88], [0.95, 0.82, 0.62], kind * 0.7);
  // A little deeper than her claws: burning this bright, RED would turn to gold.
  const colour = mix3(calm, [RED[0], RED[1] * 0.4, RED[2] * 0.6], menace);
  const power = (0.8 + menace * 0.15) * (1 - temper.dim * 0.8);
  for (let i = 0; i < EYES.length; i++) {
    const [ex, ey, r] = EYES[i] as (typeof EYES)[number];
    for (const o of [-1, 1]) {
      const shut = w.mode === "sleep" || w.mode === "heaves" ? 0.93 : w.mode === "basks" && o > 0 === sim.larva.x < w.x ? 0.7 : Math.max(temper.lid(i * 2 + (o > 0 ? 1 : 0)), heavy);
      const open = shut > 0.9 ? 0 : 1 - shut;
      // No two the same.
      const big = r * (o > 0 ? 0.93 : 1.04) * 1.35;
      const [x, y] = posture.onHead(o * ex + lookX * (0.5 + r * 2.4) * open, ey + lookY * open);
      const [xx, xy] = posture.onHead(o * ex + lookX * (0.5 + r * 2.4) * open + big, ey + lookY * open);
      s.drawn(EYE, x, y, xx - x, xy - y, xy - y, x - xx, open ? colour : BONE, open, open ? power : 0.6, i * 2 + o);
    }
  }
}

/** How far she has let them shut for good. */
export function dozing({ weaver: { mode, modeTime: t } }: Sim): number {
  // One more look at you, on the way down.
  if (mode === "fall") return ease((t - 0.5) / 0.55);
  // And one before the silk gets that far.
  return mode === "kept" ? ease((t - 2.8) / 1.4) * (1 - 0.62 * ease((t - 7.2) / 0.5) * ease((8.7 - t) / 0.4)) : 0;
}
