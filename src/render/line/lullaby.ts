/** While she hums, the tune comes down your line: a light on the thread, and another a bar after it. When it stops, they go out where they are. */
import { damp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { isDark } from "../../sim/hush.ts";
import type { Sim } from "../../sim/sim.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE } from "../palette.ts";

const NOTES = 4;

export class Lullaby {
  private there = 0;
  private along = 0;

  update(sim: Sim, dt: number): void {
    const hums = isDark(sim) && sim.weaver.mode === "hums" && !sim.rescue;
    this.there += ((hums ? 1 : 0) - this.there) * damp(hums ? 3 : 12, dt);
    if (hums) this.along = (this.along + dt * 0.36) % 1;
  }
  /** `beads` is where the line is, from her to you. */
  draw(s: ShapeBatch, beads: readonly Point[]): void {
    if (this.there < 0.02 || beads.length === 0) return;
    for (let i = 0; i < NOTES; i++) {
      const u = (this.along + i) / NOTES;
      const { x, y } = beads[Math.min(beads.length - 1, Math.floor(u * beads.length))] as Point;
      const k = this.there * Math.sin(u * Math.PI);
      s.glow(x, y, 0.95, GOLD, 0.42 * k);
      s.glowLine(x, y + 0.9, x, y, 0.06, 0.13, PALE, 0.7 * k);
    }
  }
}
