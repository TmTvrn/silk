/** What is still drawn of a barrier that is modelled: its shadow and its heat under it, and over it where it hurts. */
import type { Barrier } from "../../../sim/types.ts";
import { RED } from "../../palette.ts";
import { eachEnd, giveWay } from "./barriers.ts";
import { beamOf } from "./beams.ts";
import { breakBarb, drawEmber, wireBarbs } from "./ironwork.ts";
import { lookOf } from "./puppet/looks.ts";
import type { Rigging } from "./rigging.ts";
import { LOOM, drawAir, drawSparks, drawWeft, groan, runOf, shuttleBarbs, shuttleTips } from "./slides.ts";
import type { Span } from "./span.ts";
import { drawHeat, drawOverWeb, hang } from "./webs.ts";

export function drawUnder(w: Span, n: Barrier, m: Rigging, floor: number): void {
  const { s, at, half } = w;
  if (n.kind === "web") {
    drawHeat(s, n, hang(n, m));
    return;
  }
  if (n.kind === "beam") giveWay(w, n, m);
  for (let u = 0.6 - half; u < half; u += 1.7) s.shade(at.X(u, 0), at.Y(u, 0), 1.7, 0.42);
  s.glowLine(at.X(-half, 0), at.Y(-half, 0), at.X(half, 0), at.Y(half, 0), 0.85, 0.85, RED, 0.07);
  if (n.kind === "slide" && floor === LOOM) drawWeft(s, n, runOf(n).v);
  else lookOf(floor).drawn?.(w);
}

export function drawOver(w: Span, n: Barrier, m: Rigging, floor: number): void {
  const { s, at, half, id } = w;
  if (n.kind === "web") {
    drawOverWeb(s, n, m);
    return;
  }
  const ember = (hot: number) => (x: number, y: number, a: number, len: number, hook = 0): void => {
    drawEmber(s, x, y, a, len, hot, hook);
  };
  if (n.kind === "beam") {
    giveWay(w, n, m);
    wireBarbs(at, half, beamOf(floor).girth, id, ember(0));
    eachEnd(w, n, () => undefined, (d, x, y) => {
      breakBarb(x, y, d, ember(1));
    });
    return;
  }
  const { heat, strain, v } = runOf(n);
  at.y += groan(m, strain, w.sway);
  if (floor === LOOM) {
    shuttleBarbs(w, v, ember(0.4));
    shuttleTips(w, (d, x, y, a, len) => {
      drawEmber(s, x, y, a, len, heat(d));
    });
  } else {
    wireBarbs(at, half, beamOf(floor).girth, id, ember(0.35));
    for (const d of [-1, 1]) breakBarb(at.x + d * half, n.y, d, ember(heat(d)));
  }
  drawSparks(s, n, strain, m.clock);
  drawAir(s, n, v);
}
