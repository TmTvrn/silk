/** What is in the way: beams, slides and her webs, each to its own file. */
import { WEB } from "../../../sim/tuning.ts";
import type { Barrier } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import { beamOf, drawBeam } from "./beams.ts";
import { WALL, drawBracket, drawBreak } from "./ironwork.ts";
import { Rigging } from "./rigging.ts";
import { drawSlide } from "./slides.ts";
import { Span } from "./span.ts";
import { TornWebs, drawWeb } from "./webs.ts";

export class BarrierLife {
  private readonly torn = new TornWebs();
  private readonly now: Senses;
  private readonly minds = new Memories((n: Barrier) => new Rigging(n), (m) => {
    if (m.web && this.hole && m.x0 <= this.hole.x && m.x1 >= this.hole.x && Math.abs(m.y - this.hole.y) < 1.5) this.torn.tear(m, this.hole.x);
  });
  /** Where you have just gone through one. */
  private hole: { x: number; y: number } | null = null;
  private span: Span | null = null;

  constructor(now: Senses) {
    this.now = now;
  }
  clear(): void {
    this.minds.clear();
    this.torn.clear();
    this.hole = null;
  }
  tear(x: number, y: number): void {
    this.hole = { x, y };
  }

  update(barriers: readonly Barrier[], scrollSpeed: number): void {
    this.minds.update(barriers, (n, m) => {
      m.update(n, this.now, n.kind === "web" && n.age >= WEB.SET_TIME);
    });
    this.hole = null;
    this.torn.update(this.now.dt, scrollSpeed);
  }

  draw(s: ShapeBatch, barriers: readonly Barrier[], view: View): void {
    const { floor, sway } = this.now;
    const w = (this.span ??= new Span(s));
    w.sway = sway;
    for (const n of barriers) {
      if (!view.shows(n.y, n.kind === "web" ? 7 : 2)) continue;
      const m = this.minds.of(n);
      if (n.kind === "web") {
        drawWeb(s, n, m);
        continue;
      }
      w.half = (n.x1 - n.x0) / 2;
      w.id = n.id;
      w.clock = m.clock;
      w.heavy = m.heavy;
      w.light = m.light;
      w.at.set((n.x0 + n.x1) / 2, n.y, 0);
      if (n.kind === "slide") drawSlide(w, n, m, floor);
      else drawFixed(w, n, m, floor);
    }
    this.torn.draw(s);
  }
}

/** Held by the wall at one end, or at both, or snapped off short of it. */
function drawFixed(w: Span, n: Barrier, m: Rigging, floor: number): void {
  const { s, at, half } = w;
  // Knocked, it gives a little at the end nobody has hold of.
  const loose = n.x0 > 0.05 - WALL ? -1 : n.x1 < WALL - 0.05 ? 1 : 0;
  const give = m.bob.at * 0.05 * w.sway;
  at.set((n.x0 + n.x1) / 2, n.y + (loose ? give : 0), (loose * give) / half);
  drawBeam(w, floor, 0);
  const { grain } = beamOf(floor);
  for (const d of [-1, 1]) {
    const x = d < 0 ? n.x0 : n.x1;
    if (Math.abs(x) > WALL - 0.05) drawBracket(s, d, n.y);
    else drawBreak(s, at.X(d * half, 0), at.Y(d * half, 0), d, n.id, m.clock, 1, grain);
  }
}
