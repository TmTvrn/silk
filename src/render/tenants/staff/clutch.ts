import { damp, distance, vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Point } from "../../../shared/point.ts";
import type { Place } from "../homes.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";

/** How many of them run when they are frightened. */
const TINIES = 9;

/** One that is out already: which way it sits from the middle, how near in, and how far it bolts. */
interface Tiny {
  c: number;
  n: number;
  near: number;
  bolt: number;
}

/** How far out it is breathing, -1 to 1, and whether something in it is turning over, 0 to 1. */
interface Life {
  breath: number;
  stir: number;
}
/** Mostly still; then all at once it is not. */
const lifeOf = (own: number, w: Watch): Life => ({
  breath: Math.sin(w.time * 1.3 + own * 6),
  stir: Math.max(0, Math.sin(w.time * (0.5 + own * 0.5) + own * 20) - 0.9) * 10 * w.calm
});

/** Next year's staff, painted in a corner (hotel/paint/homes.ts). Now and then one of the eggs turns over; and there are always a few who are out already. */
export class Clutch implements Tenant {
  private readonly id: number;
  readonly at: Place;
  /** Whether it stands on something, or hangs where it was wound. */
  readonly rests: boolean;
  private readonly eggs: readonly (Point & { own: number })[];
  private readonly tinies: readonly Tiny[];
  /** How far they have scattered, 0 to 1; how much longer they mean to; and how much running that has been. */
  private fled = 0;
  private wary = 0;
  private run = 0;

  /** `whole` if nobody has painted the rest of it. */
  constructor(id: number, at: Place, whole = false) {
    this.id = id;
    this.at = at;
    this.rests = whole;
    // The same heap as in the painting, or the outside of it.
    const n = Math.round(9 + at.r * 9);
    const shown = whole ? Array.from({ length: n }, (_, i) => n - i) : [n, n - 1, n - 3, n - 4, n - 6];
    this.eggs = shown.map((i, j) => ({ own: vary(id, j + 120), x: at.x + Math.cos(i * 2.4) * Math.sqrt(i / n) * at.r, y: at.y - Math.sin(i * 2.4) * Math.sqrt(i / n) * at.r * 0.82 }));
    this.tinies = Array.from({ length: TINIES }, (_, i) => {
      const a = vary(id, i + 200) * 6.283;
      return { c: Math.cos(a), n: Math.sin(a), near: at.r * (0.4 + vary(id, i + 210)), bolt: 0.7 + vary(id, i + 220) * 1.3 };
    });
  }

  update(w: Watch): void {
    this.wary -= w.dt;
    if (w.jolt > 0.5 || distance(w.youX - this.at.x, w.youY - this.at.y) < 2.2) this.wary = 1.6 + vary(this.id, 5);
    const to = this.wary > 0 ? 1 : 0;
    const before = this.fled;
    this.fled += (to - this.fled) * damp(to ? 5 : 0.8, w.dt);
    this.run += Math.abs(this.fled - before) * 26;
  }

  draw(s: ShapeBatch, w: Watch): void {
    if (!w.shows(this.at.x, this.at.y, this.at.r + 2)) return;
    this.eggs.forEach(({ x, y, own }, i) => {
      const { breath, stir } = lifeOf(own, w);
      const r = 0.21 * (1 + 0.04 * breath);
      const ex = x + Math.sin(w.time * 17 + i) * 0.03 * stir;
      s.ball(ex, y, r, w.silk, 0.6, 0.35);
      s.shade(ex + Math.sin(w.time * 0.7 + own * 9) * r * 0.24, y - r * 0.1 + stir * 0.04, r * 0.7, 0.5 + 0.2 * stir, w.ink);
    });
    this.tinies.forEach((t, i) => this.drawTiny(s, w, i, t));
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    const { r, x, y } = this.at;
    if (w.shows(x, y, r + 2)) s.shade(x, y - 0.1, r * 1.7, 0.45);
  }
  pose(crew: Crew, w: Watch): void {
    crew.clutch(this, w);
  }

  /** What the `i`th egg is up to. */
  life(i: number, w: Watch): Life {
    return lifeOf(vary(this.id, i + 120), w);
  }
  /** How far the `i`th of the nine has got from its place, and how it goes. */
  bolt(i: number): { far: number; wander: number; kick: number } {
    const { bolt } = this.tinies[i] as Tiny;
    return { far: this.fled * bolt, wander: Math.sin(this.run * 0.6 + i) * 0.12 * this.fled, kick: Math.sin(this.run * 2 + i * 2) * 0.3 };
  }

  private drawTiny(s: ShapeBatch, w: Watch, i: number, { c, n, near, bolt }: Tiny): void {
    const far = near + this.fled * bolt;
    const wander = Math.sin(this.run * 0.6 + i) * 0.12;
    const x = this.at.x + c * far - n * wander;
    const y = this.at.y + n * far + c * wander;
    const kick = Math.sin(this.run * 2 + i * 2) * 0.03;
    for (const o of [-1, 1]) {
      s.line(x - 0.14, y + o * 0.08 + kick, x + 0.14, y - o * 0.08 + kick, 0.012, 0.012, w.ink, 0.9);
      s.line(x + o * 0.05, y - 0.14 - kick, x - o * 0.05, y + 0.14 - kick, 0.012, 0.012, w.ink, 0.9);
    }
    s.ball(x, y, 0.068, w.ink, 0.5, 0.4);
  }
}
