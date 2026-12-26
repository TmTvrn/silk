/** The line between her and you, when it is only a rope: it swings, sags and pulls straight. */
import { distance, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { Steps } from "../../shared/steps.ts";
import type { Bead } from "../engine/verlet.ts";
import { beadAt, coast } from "../engine/verlet.ts";

/** How many beads it is made of. */
export const ROPE = 40;
const FALL = 26 / 14400;

export class Rope {
  /** Where it is, from her to you. Its ends are always exactly where they are held. */
  readonly beads: Point[] = [];
  /** 1 as things usually are; below nothing, it falls upward. */
  weight = 1;
  private readonly sim: Bead[] = [];
  private readonly steps = new Steps();
  private readonly a: Point = { x: 0, y: 0 };
  private readonly b: Point = { x: 0, y: 0 };

  clear(): void {
    this.sim.length = this.beads.length = 0;
  }

  /** From `a`, where she holds it, to `b`, where you do. `length` is how much of it there is; `drawn` is how much of that is being drawn in from its ends, 0 to 1. */
  step(a: Point, b: Point, length: number, drawn: number, dt: number): void {
    if (this.sim.length === 0) this.lay(a, b);
    const { a: a0, b: b0, beads, sim } = this;
    const rest = length / (ROPE - 1);
    this.steps.run(dt, (at) => {
      const ax = lerp(a0.x, a.x, at);
      const ay = lerp(a0.y, a.y, at);
      const bx = lerp(b0.x, b.x, at);
      const by = lerp(b0.y, b.y, at);
      this.follow(ax, ay, bx, by, drawn);
      for (let i = 1; i < ROPE - 1; i++) coast(sim[i] as Bead, 0.975, FALL * this.weight);
      this.soften();
      for (let i = 0; i < 12; i++) this.tighten(ax, ay, bx, by, rest);
    });
    a0.x = a.x;
    a0.y = a.y;
    b0.x = b.x;
    b0.y = b.y;
    // Between two steps the ends have moved on, and the rest of it goes with them.
    const p = sim[0] as Bead;
    const q = sim[ROPE - 1] as Bead;
    for (let i = 0; i < ROPE; i++) {
      const u = i / (ROPE - 1);
      const s = sim[i] as Bead;
      const to = beads[i] as Point;
      to.x = s.x + (a.x - p.x) * (1 - u) + (b.x - q.x) * u;
      to.y = s.y + (a.y - p.y) * (1 - u) + (b.y - q.y) * u;
    }
  }

  private lay(a: Point, b: Point): void {
    for (let i = 0; i < ROPE; i++) {
      const u = i / (ROPE - 1);
      this.sim.push(beadAt(lerp(a.x, b.x, u), lerp(a.y, b.y, u)));
      this.beads.push({ x: 0, y: 0 });
    }
    this.a.x = a.x;
    this.a.y = a.y;
    this.b.x = b.x;
    this.b.y = b.y;
  }

  /** Taken along by its ends, so that they do not run into it and leave it in a heap. */
  private follow(ax: number, ay: number, bx: number, by: number, drawn: number): void {
    const p = this.sim[0] as Bead;
    const q = this.sim[ROPE - 1] as Bead;
    const [px, py, qx, qy] = [(ax - p.x) * drawn, (ay - p.y) * drawn, (bx - q.x) * drawn, (by - q.y) * drawn];
    for (let i = 1; i < ROPE - 1; i++) {
      const u = i / (ROPE - 1);
      const s = this.sim[i] as Bead;
      const dx = px * (1 - u) + qx * u;
      const dy = py * (1 - u) + qy * u;
      s.x += dx;
      s.y += dy;
      s.px += dx;
      s.py += dy;
    }
  }

  /** It does not hold a corner, nor a kink. */
  private soften(): void {
    const { sim } = this;
    for (const reach of REACHES) {
      for (let i = reach; i < ROPE - reach; i++) {
        const o = sim[i - reach] as Bead;
        const p = sim[i] as Bead;
        const q = sim[i + reach] as Bead;
        p.x += ((o.x + q.x) / 2 - p.x) * 0.26;
        p.y += ((o.y + q.y) / 2 - p.y) * 0.26;
      }
    }
  }

  private tighten(ax: number, ay: number, bx: number, by: number, rest: number): void {
    let p = this.sim[0] as Bead;
    const last = this.sim[ROPE - 1] as Bead;
    p.x = ax;
    p.y = ay;
    last.x = bx;
    last.y = by;
    for (let i = 1; i < ROPE; i++) {
      const q = this.sim[i] as Bead;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = distance(dx, dy) || 1e-4;
      // A thread pulls and does not push. A little push keeps the slack spread along it.
      const e = ((d - rest) / d) * (d > rest ? 0.5 : 0.04);
      p.x += dx * e;
      p.y += dy * e;
      q.x -= dx * e;
      q.y -= dy * e;
      p = q;
    }
  }
}

const REACHES = [1, 2] as const;
