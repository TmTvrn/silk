/**
 * The line being rolled up, or paid out again: knots in it that run down into
 * you as fast as `larva.wound` counts, and the air going by while you go up.
 */
import { clamp01, damp, wrap } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import { WIND } from "../../sim/tuning.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, PALE } from "../palette.ts";
import type { Along } from "./fray.ts";

/** A coarser lay while it runs: finer than this and at full speed it would seem to go backwards. */
export const RUNNING_TWIST = 1.6;
const KNOTS = 8;

export class Winding {
  /** How far the twist of the line has run, in units of it. */
  run = 0;
  /** How much it is moving, 0 to 1. */
  moving = 0;
  private last = 0;
  private rising = 0;

  reset(): void {
    this.run = this.moving = this.last = this.rising = 0;
  }

  update({ larva: l, reeling }: Sim, dt: number): void {
    const turned = l.wound - this.last;
    this.last = l.wound;
    // As much of it as has gone round you, so that what is on it moves exactly as it does.
    this.run = l.wound * WIND.TURN;
    if (dt > 0) {
      this.moving += ((Math.abs(turned) > 1e-4 ? 1 : 0) - this.moving) * damp(14, dt);
      this.rising += ((reeling && turned >= 0 ? 1 : 0) - this.rising) * damp(16, dt);
    }
  }

  draw(s: ShapeBatch, sim: Sim, along: Along, length: number, t: number): void {
    if (this.moving > 0.05) this.drawKnots(s, along, length);
    if (this.rising > 0.05) this.drawAir(s, sim, t);
  }

  /** Slubs in the silk, so that the eye has something to follow into you. */
  private drawKnots(s: ShapeBatch, along: Along, length: number): void {
    const apart = Math.max(1 / KNOTS, 1.5 / Math.max(1, length));
    const shift = this.run / Math.max(1, length);
    for (let i = 0; i < KNOTS; i++) {
      const at = i * apart + wrap(shift, apart);
      if (at > 1) break;
      // `at` counts from her end, so that they come down to you as it grows.
      const k = this.moving * clamp01(at * 8);
      const a = along(at - 0.014);
      const b = along(Math.min(1, at + 0.014));
      s.cord(a.x, a.y, b.x, b.y, 0.13, 0.13, PALE, k, 0.35, this.run, 6, 1.2);
    }
  }

  private drawAir(s: ShapeBatch, { larva: l }: Sim, t: number): void {
    for (let i = 0; i < 6; i++) {
      const u = wrap(t * 3.4 + i * 0.37, 1);
      const x = l.x + (i % 2 ? 1 : -1) * (0.85 + 0.27 * (i % 3));
      const y = l.y + 1 - u * 3.2;
      const a = this.rising * 0.5 * Math.sin(u * Math.PI);
      s.ribbon(x, y + 1.1, x, y, 0.008, 0.045, BONE, 0, a, 0.7);
    }
  }
}
