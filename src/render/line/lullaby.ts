/** While she hums, the tune comes down your line: a light on the thread, and another a bar after it. When it stops, they go out where they are. */
import { damp } from "../../shared/math.ts";
import { isDark } from "../../sim/hush.ts";
import type { Sim } from "../../sim/sim.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE } from "../palette.ts";
import type { Along } from "./fray.ts";

const NOTES = 4;

export class Lullaby {
  private there = 0;
  private along = 0;

  update(sim: Sim, dt: number): void {
    const hums = isDark(sim) && sim.weaver.mode === "hums" && !sim.rescue;
    this.there += ((hums ? 1 : 0) - this.there) * damp(hums ? 3 : 12, dt);
    if (hums) this.along = (this.along + dt * 0.36) % 1;
  }
  /** `along` is the line as it is drawn, from her to you. */
  draw(s: ShapeBatch, along: Along, shows: (y: number) => number): void {
    if (this.there < 0.02) return;
    for (let i = 0; i < NOTES; i++) {
      const u = (this.along + i) / NOTES;
      const { x, y } = along(u);
      const k = this.there * Math.sin(u * Math.PI) * shows(y);
      s.glow(x, y, 0.95, GOLD, 0.42 * k);
      const tail = along(u - 0.03);
      s.glowLine(tail.x, tail.y, x, y, 0.06, 0.13, PALE, 0.7 * k);
    }
  }
}
