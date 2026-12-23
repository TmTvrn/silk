/** What is in the way: beams, slides and her webs, each to its own file. */
import type { Barrier } from "../../sim/types.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { drawBeam } from "./beams.ts";
import { WALL, drawBracket, drawBreak } from "./ironwork.ts";
import { drawSlide } from "./slides.ts";
import { drawWeb } from "./webs.ts";

export function drawBarriers(s: ShapeBatch, barriers: readonly Barrier[], floor: number, t: number): void {
  for (const n of barriers) {
    if (n.kind === "slide") drawSlide(s, n, floor, t);
    else if (n.kind === "web") drawWeb(s, n, t);
    else drawFixedBeam(s, n, floor, t);
  }
}

function drawFixedBeam(s: ShapeBatch, n: Barrier, floor: number, t: number): void {
  drawBeam(s, n, floor, Math.sin(t * 1.3 + n.id) * 0.06, 0);
  for (const d of [-1, 1]) {
    const x = d < 0 ? n.x0 : n.x1;
    // Held by the wall at one end, or snapped off short of it.
    if (Math.abs(x) > WALL - 0.05) drawBracket(s, d, n.y);
    else drawBreak(s, x, n.y, d, n.id, t);
  }
}
