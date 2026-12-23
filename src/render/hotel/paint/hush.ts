/** The middle of the shaft is where you and she are, so the wall behind it keeps its voice down. */
import type { Job } from "../../../shared/job.ts";
import type { Ctx, Pad } from "./pad.ts";

/** What is blurred away: anything much smaller than this, in world units. */
const COARSE = 0.6;
/** How far each side of the middle it is quietest, and where the wall is itself again. */
const NEAR = 3.4;
const FAR = 8.4;

/** One canvas out of focus, kept to the middle. It wraps, because the wall does. */
function middle(p: Pad, from: Ctx): HTMLCanvasElement {
  const canvas = (w: number, h: number): Ctx => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    const x = c.getContext("2d") as Ctx;
    x.imageSmoothingQuality = "medium";
    return x;
  };
  const rows = Math.round(p.uh / COARSE);
  const small = canvas(p.uw / COARSE, rows);
  small.drawImage(from.canvas, 0, 0, small.canvas.width, rows);
  // It is out of focus: a few texels are plenty.
  const scale = p.s / 8;
  const out = canvas(p.uw * scale, p.uh * scale);
  const [w, h] = [out.canvas.width, out.canvas.height];
  // One row of each neighbour goes in with it, or the seam would be sharp.
  const joined = canvas(small.canvas.width, rows + 2);
  for (const dy of [1 - rows, 1, 1 + rows]) joined.drawImage(small.canvas, 0, dy);
  out.drawImage(joined.canvas, 0, -h / rows, w, h + (2 * h) / rows);
  const g = out.createLinearGradient(0, 0, w, 0);
  for (const [x, a] of [[-FAR, 0], [-(NEAR + FAR) / 2, 0.5], [-NEAR, 1], [NEAR, 1], [(NEAR + FAR) / 2, 0.5], [FAR, 0]] as const) g.addColorStop(0.5 + x / p.uw, `rgba(0,0,0,${a})`);
  out.globalCompositeOperation = "destination-in";
  out.fillStyle = g;
  out.fillRect(0, 0, w, h);
  return out.canvas;
}

/** Draws the small and the bright toward what is round them, by `k`: large shapes stay as they were. */
export function* hush(p: Pad, k: number): Job<void> {
  for (const [c, much] of [[p.C, k], [p.H, k * 0.6]] as const) {
    const soft = middle(p, c);
    yield;
    c.save();
    c.globalAlpha = much;
    c.drawImage(soft, 0, 0, p.uw, p.uh);
    c.restore();
    yield;
  }
}
