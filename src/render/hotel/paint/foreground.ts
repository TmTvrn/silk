import { runJob } from "../../../shared/job.ts";
import type { Relief } from "../../engine/relief.ts";
import { bake } from "./bake.ts";
import { Pad } from "./pad.ts";
import { strand } from "./surfaces.ts";

/** Out-of-focus cables and webbing close to the lens. */
export function paintForeground(px: number): Relief {
  const p = new Pad(26, 60, px, 53, { h: 0, a: 0, e: 0 }, false);
  p.line([[1.1, -1], [2.0, 30], [1.1, 61]], 0.5, { h: 0.2, a: 0.05 }, 0.9);
  p.line([[25.2, -1], [24.2, 26], [25.2, 61]], 0.34, { h: 0.2, a: 0.05 }, 0.8);
  // Only at the sides. Whatever went across would go across her, or you.
  p.wrap(() => {
    strand(p, -1, 12, 1.6, 15, 0.8, 0.1, 0.3);
    strand(p, 24.4, 40, 27, 37, 0.8, 0.1, 0.3);
  });
  const r = runJob(bake(p, 0, 0));
  // Cheap separable blur on coverage: these are far inside the focal plane.
  const { cols: w, rows: h, data } = r;
  const rad = Math.round(px * 0.22);
  for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
    const src = data.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let k = -rad; k <= rad; k++) {
          const xx = Math.min(w - 1, Math.max(0, x + dx * k));
          const yy = (y + dy * k + h) % h;
          s += src[(yy * w + xx) * 4 + 3] as number;
        }
        data[(y * w + x) * 4 + 3] = s / (rad * 2 + 1);
      }
  }
  return r;
}
