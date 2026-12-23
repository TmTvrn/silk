/** The line between her and you, when it is only a rope: it swings, sags and pulls straight. */
import { distance } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Bead } from "../engine/verlet.ts";
import { beadAt, coast } from "../engine/verlet.ts";

/** How many beads it is made of. */
export const ROPE = 40;
const FALL = 26 / 14400;

export class Rope {
  beads: Bead[] = [];

  clear(): void {
    this.beads = [];
  }

  /** From `a`, where she holds it, to `b`, where you do. `length` is how much of it there is. */
  step(a: Point, b: Point, length: number, dt: number): void {
    if (this.beads.length === 0) this.lay(a, b);
    const rest = length / (ROPE - 1);
    const steps = Math.max(1, Math.min(8, Math.round(dt * 120)));
    for (let k = 0; k < steps; k++) {
      for (let i = 1; i < ROPE - 1; i++) coast(this.beads[i] as Bead, 0.975, FALL);
      this.soften();
      for (let i = 0; i < 14; i++) this.tighten(a, b, rest);
    }
  }

  private lay(a: Point, b: Point): void {
    this.beads = Array.from({ length: ROPE }, (_, i) => {
      const u = i / (ROPE - 1);
      return beadAt(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u);
    });
  }

  /** It does not hold a corner. */
  private soften(): void {
    let o = this.beads[0] as Bead;
    let p = this.beads[1] as Bead;
    for (let i = 2; i < ROPE; i++) {
      const q = this.beads[i] as Bead;
      p.x += ((o.x + q.x) / 2 - p.x) * 0.3;
      p.y += ((o.y + q.y) / 2 - p.y) * 0.3;
      o = p;
      p = q;
    }
  }

  private tighten(a: Point, b: Point, rest: number): void {
    let p = this.beads[0] as Bead;
    const last = this.beads[ROPE - 1] as Bead;
    p.x = a.x;
    p.y = a.y;
    last.x = b.x;
    last.y = b.y;
    for (let i = 1; i < ROPE; i++) {
      const q = this.beads[i] as Bead;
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
