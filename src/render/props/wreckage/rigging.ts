import { clamp, clamp01, vary } from "../../../shared/math.ts";
import { Spring } from "../../../shared/spring.ts";
import { ARENA, BARRIER } from "../../../sim/tuning.ts";
import type { Barrier } from "../../../sim/types.ts";
import type { Senses } from "../senses.ts";

/** What a thing across the shaft is doing apart from being in the way: swinging, humming, settling. */
export class Rigging {
  readonly web: boolean;
  clock: number;
  x0 = 0;
  x1 = 0;
  y = 0;
  /** What hangs from it, the heavy and the light, in radians. */
  readonly heavy = new Spring();
  readonly light = new Spring();
  /** How far it has been knocked down, and how hard it is ringing. */
  readonly bob = new Spring();
  hum = 0;
  /** Whether it is a real thing, and not drawn. */
  modelled = false;
  private taut = false;

  constructor(n: Barrier) {
    this.web = n.kind === "web";
    this.clock = vary(n.id, 1) * 30;
  }

  update(n: Barrier, now: Senses, set: boolean): void {
    const { dt } = now;
    this.x0 = n.x0;
    this.x1 = n.x1;
    this.y = n.y;
    if (dt <= 0) return;
    this.clock += dt;
    this.bob.speed -= now.jolt * 1.1;
    this.bob.to(0, dt, 14.8, 0.36);

    // The wind of you going by, and of her.
    const off = Math.abs(now.youY - n.y);
    const by = clamp01(1.4 - off / 3) * (now.youX > n.x0 - 2 && now.youX < n.x1 + 2 ? 1 : 0);
    const wind = by * clamp(now.youVx * 0.2, -3, 3);
    let to = 0;
    if (n.kind === "slide") {
      const run = ARENA.HALF_WIDTH - (n.x1 - n.x0) / 2;
      const phase = n.age * BARRIER.SLIDE_RATE;
      // It is dragged along behind, and thrown on ahead when the thing turns.
      to = clamp(Math.sin(phase) * 0.055 * run - Math.cos(phase) * 0.05 * run, -0.7, 0.7);
    }
    const knock = now.jolt * (vary(n.id, 3) > 0.5 ? 1 : -1);
    this.heavy.speed += knock * 1.6 + wind * dt * 3;
    this.light.speed += knock * 3.2 + wind * dt * 9;
    this.heavy.to(to, dt, 3.87, 0.148);
    this.light.to(to * 1.2, dt, 5.83, 0.203);

    if (set && !this.taut) this.hum = 1;
    this.taut = set;
    this.hum = Math.max(this.hum * Math.exp(-2.6 * dt), now.jolt * 0.5, by * 0.3, clamp01(1 - Math.abs(now.herY - n.y) / 5) * 0.45);
  }
}
