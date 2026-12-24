/** What is in the way: beams, slides and her webs, each to its own file. */
import { WEB } from "../../../sim/tuning.ts";
import type { Barrier } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import { beamOf, drawBeam } from "./beams.ts";
import { WALL, drawBracket, drawBreak } from "./ironwork.ts";
import { drawOver, drawUnder } from "./overlay.ts";
import { Rigging } from "./rigging.ts";
import { drawSlide } from "./slides.ts";
import { Span } from "./span.ts";
import { TornWebs, drawWeb } from "./webs.ts";

export class BarrierLife {
  private readonly torn = new TornWebs();
  private readonly now: Senses;
  /** There are real ones for those that come from now on. */
  modelled = false;
  /** Told how far the shaft is from where the game has it, just before the picture is taken. */
  follow: (lag: number) => void = () => undefined;
  private readonly minds = new Memories((n: Barrier) => {
    const m = new Rigging(n);
    m.modelled = this.modelled;
    return m;
  }, (m) => {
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

  /** Whoever shows, with the span it takes up set ready. */
  private each(barriers: readonly Barrier[], view: View, w: Span, show: (n: Barrier, m: Rigging) => void): void {
    w.sway = this.now.sway;
    for (const n of barriers) {
      if (!view.shows(n.y, reach(n))) continue;
      const m = this.minds.of(n);
      w.half = (n.x1 - n.x0) / 2;
      w.id = n.id;
      w.clock = m.clock;
      w.heavy = m.heavy;
      w.light = m.light;
      w.at.set((n.x0 + n.x1) / 2, n.y, 0);
      show(n, m);
    }
  }

  /** Has everything that shows and is modelled put together. What was here before that could be done changes over out of sight. */
  pose(barriers: readonly Barrier[], view: View, to: Fitter): void {
    const w = this.span;
    if (!w) return;
    for (const n of barriers) if (!view.shows(n.y, reach(n))) this.minds.of(n).modelled = this.modelled;
    this.each(barriers, view, w, (n, m) => {
      if (m.modelled) to.barrier(w, n, m, this.now.floor);
    });
    this.torn.each(true, to.torn);
  }
  unmodel(): void {
    this.modelled = false;
    this.minds.clear();
    this.torn.clear();
    this.follow = () => undefined;
  }

  draw(s: ShapeBatch, barriers: readonly Barrier[], view: View): void {
    const { floor } = this.now;
    this.follow(s.offsetY);
    const w = (this.span ??= new Span(s));
    this.each(barriers, view, w, (n, m) => {
      if (m.modelled) drawUnder(w, n, m, floor);
      else if (n.kind === "web") drawWeb(s, n, m);
      else if (n.kind === "slide") drawSlide(w, n, m, floor);
      else drawFixed(w, n, m, floor);
    });
    this.torn.draw(s);
  }
  /** What shines on those that are modelled, once they are in the picture. */
  drawOver(barriers: readonly Barrier[], view: View): void {
    const w = this.span;
    if (!w) return;
    this.each(barriers, view, w, (n, m) => {
      if (m.modelled) drawOver(w, n, m, this.now.floor);
    });
  }
}
const reach = (n: Barrier): number => (n.kind === "web" ? 7 : 2);

/** Who puts the real ones together. */
export interface Fitter {
  barrier: (w: Span, n: Barrier, m: Rigging, floor: number) => void;
  torn: (x0: number, y0: number, x1: number, y1: number, left: number) => void;
}

/** Knocked, it gives a little at the end nobody has hold of. */
export function giveWay(w: Span, n: Barrier, m: Rigging): void {
  const loose = n.x0 > 0.05 - WALL ? -1 : n.x1 < WALL - 0.05 ? 1 : 0;
  const give = m.bob.at * 0.05 * w.sway;
  w.at.set((n.x0 + n.x1) / 2, n.y + (loose ? give : 0), (loose * give) / w.half);
}
/** Each end of it: held by the wall, or snapped off short of it. */
export function eachEnd({ at, half }: Span, n: Barrier, held: (d: number) => void, broken: (d: number, x: number, y: number) => void): void {
  for (const d of [-1, 1]) {
    if (Math.abs(d < 0 ? n.x0 : n.x1) > WALL - 0.05) held(d);
    else broken(d, at.X(d * half, 0), at.Y(d * half, 0));
  }
}

function drawFixed(w: Span, n: Barrier, m: Rigging, floor: number): void {
  giveWay(w, n, m);
  drawBeam(w, floor, 0);
  const { grain } = beamOf(floor);
  eachEnd(w, n, (d) => {
    drawBracket(w.s, d, n.y);
  }, (d, x, y) => {
    drawBreak(w.s, x, y, d, n.id, m.clock, 1, grain);
  });
}
