/** She has eight, and they do not all shut at once. */
import { distance, ease } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, PALE, RED } from "../palette.ts";
import { kindness, tiredness } from "./anatomy.ts";
import type { Attention } from "./attention.ts";
import type { Posture } from "./posture.ts";
import type { Temper } from "./temper.ts";

/** Across her face, down it, and how big: the great pair, the pair beside it, and four she hardly uses. */
const EYES = [[0.21, 1.5, 0.165], [0.52, 1.3, 0.105], [0.19, 1.06, 0.06], [0.42, 0.86, 0.052]] as const;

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
  const calm = mix3([0.72, 0.78, 0.74], [0.95, 0.82, 0.62], kind * 0.7);
  const colour = mix3(calm, RED, menace);
  const power = (0.42 + menace * 0.75) * (1 - temper.dim * 0.8);
  for (let i = 0; i < EYES.length; i++) {
    const [ex, ey, r] = EYES[i] as (typeof EYES)[number];
    for (const o of [-1, 1]) {
      const [x, y] = posture.onHead(o * ex, ey);
      s.ball(x, y, r * 1.36, [0.004, 0.004, 0.006], 0.35, 0.5);
      const shut = w.mode === "sleep" ? 0.93 : Math.max(temper.lid(i * 2 + (o > 0 ? 1 : 0)), heavy);
      if (shut > 0.9) {
        const p = posture.onHead(o * ex - r * 0.75, ey - r * 0.1);
        const q = posture.onHead(o * ex, ey + r * 0.18);
        const e = posture.onHead(o * ex + r * 0.75, ey - r * 0.1);
        s.line(p[0], p[1], q[0], q[1], 0.014, 0.018, BONE, 0.35);
        s.line(q[0], q[1], e[0], e[1], 0.018, 0.014, BONE, 0.35);
        continue;
      }
      const [ix, iy] = posture.onHead(o * ex + lookX * (r / 0.15), ey + lookY);
      const open = 1 - shut;
      s.limb(ix - r * 0.35 * shut, iy, ix + r * 0.35 * shut, iy, r * open, r * open, colour, 0, 0, power);
      // Darker toward the bottom of it, and wet.
      if (r > 0.09) {
        s.ball(ix - lookX * 0.5, iy - r * 0.3 * open, r * 0.5 * open, mix3(colour, [0.02, 0.02, 0.03], 0.55), 0, 0, power * 0.3, 0.5 * (1 - menace * 0.6));
        s.ball(ix + 0.03, iy + r * 0.38 * open, r * 0.25, PALE, 0, 0, 1.4 * open);
      }
      if (menace > 0.05) s.glow(ix, iy, r * 4.4, RED, menace * 0.2);
    }
  }
}

/** How far she has let them shut for good. */
function dozing({ weaver: { mode, modeTime: t } }: Sim): number {
  // One more look at you, on the way down.
  if (mode === "fall") return ease((t - 0.5) / 0.55);
  // And one before the silk gets that far.
  return mode === "kept" ? ease((t - 2.8) / 1.4) * (1 - 0.62 * ease((t - 7.2) / 0.5) * ease((8.7 - t) / 0.4)) : 0;
}
