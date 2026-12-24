/** A thread of your own, shot across to the wall ahead of you. It is a snap, not a climb. */
import { ARENA } from "../../sim/tuning.ts";
import type { Larva } from "../../sim/types.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, PALE } from "../palette.ts";

const FADES = 0.4;

export class ZipThread {
  private y = 0;
  private side = 1;
  /** Seconds since it was let go. */
  private spent = Infinity;

  clear(): void {
    this.spent = Infinity;
  }

  update(l: Larva, dt: number): void {
    if (l.state === "zip") {
      this.y = l.y;
      this.side = l.side;
      this.spent = 0;
    } else this.spent += dt;
  }

  draw(s: ShapeBatch, l: Larva, t: number): void {
    if (this.spent > FADES) return;
    const { y: hold, side } = this;
    const wall = side * ARENA.HALF_WIDTH;
    if (l.state === "zip") {
      s.glowLine(l.x, l.y, wall, hold, 0.34, 0.2, PALE, 0.22);
      s.cast(l.x + 0.17, l.y - 0.26, wall, hold - 0.26, 0.15, 0.15, 0.36);
      s.cord(l.x, l.y, wall, hold, 0.052, 0.052, PALE, 1, 0.3, 0, 4.6, 0.8);
      for (let i = -2; i <= 2; i++) s.cord(wall - side * 0.3, hold, wall, hold + i * 0.24, 0.03, 0.016, PALE, 0.95, 0.2, 0, 8);
      return;
    }
    // Spent: it hangs off the wall for a moment and is gone.
    const k = this.spent / FADES;
    let px = wall;
    let py = hold;
    for (let i = 1; i <= 8; i++) {
      const u = i / 8;
      const x = wall - side * u * 1.8 * (1 - k * 0.5);
      const y = hold - u * u * 2.6 * k + Math.sin(u * 8 + t * 20) * 0.12 * (1 - k);
      s.cord(px, py, x, y, 0.045 - 0.012 * u, 0.044 - 0.012 * u, BONE, 1 - k, 0, i * 0.4, 5, 1.3);
      px = x;
      py = y;
    }
  }
}
