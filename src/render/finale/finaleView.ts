import { clamp01, damp } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Rgb } from "../engine/colour.ts";
import type { Light } from "../engine/lights.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { drawKept } from "./keeping.ts";
import { LastGuest } from "./lastGuest.ts";
import { drawFirstFlight, drawFlock } from "./morning.ts";
import type { Girth } from "./shroud.ts";
import { shrouded } from "./shroud.ts";
import { beamAt, drawSkylight, roofAt } from "./skylight.ts";

/** The roof, and the two ways it can end up there. */
export class FinaleView {
  /** How far the roof has come into view, 0 to 1. */
  open = 0;
  /** Seconds since you never let go. */
  kept = 0;
  /** Seconds of morning. */
  morning = 0;
  /** How far the light has come up since you let go, 0 to 1. */
  private day = 0;
  readonly guest = new LastGuest();
  /** Who is on the stage by now, and need not be drawn. */
  readonly modelled: { flock: boolean; you: boolean; roof: boolean; shroud: Girth | null } = { flock: false, you: false, roof: false, shroud: null };
  /** How much anything may sway. */
  calm = 1;

  reset(): void {
    this.open = this.kept = this.morning = this.day = 0;
    this.guest.reset();
  }

  update(sim: Sim, reduced: boolean, dt: number): void {
    const there = sim.act === "finale" || sim.act === "won";
    if (sim.kept) this.kept += dt;
    this.open += ((there ? 1 : 0) - this.open) * damp(1.9, dt);
    if (sim.act === "won" && !sim.kept) this.morning += dt;
    this.day += ((bright(sim) && !sim.kept ? 1 : 0) - this.day) * damp(1.2, dt);
    this.calm = reduced ? 0.3 : 1;
    if (this.open > 0.6) this.guest.update(this.kept, this.morning, this.calm, dt);
  }

  /** She is all silk by now, and there is nothing of her left to draw. */
  hidesWeaver(sim: Sim): boolean {
    return sim.kept && shrouded(this.kept);
  }
  /** You have come out of your skin for the last time. */
  hidesLarva(sim: Sim): boolean {
    return this.morning >= 1.1 && !sim.kept;
  }

  light(moon: Rgb): Light | null {
    if (this.open <= 0.02) return null;
    const k = 0.22 + 0.33 * this.day;
    return { x: 0, y: 14, radius: 13, strength: this.open * k, colour: moon };
  }

  drawRoof(s: ShapeBatch, sim: Sim, moon: Rgb): void {
    const lit = sim.kept ? 1 - 0.88 * clamp01((this.kept - 1) / 4.5) : 1;
    drawSkylight(s, this.open, lit, bright(sim) && !sim.kept, moon, this.modelled.roof);
    if (this.open > 0.6) this.guest.draw(s, beamAt(this.open), this.modelled.roof);
  }

  /** What you did, if you held on. */
  drawKeeping(s: ShapeBatch, sim: Sim, moon: Rgb, t: number): void {
    if (sim.kept) drawKept(s, this.kept, roofAt(this.open), moon, t, sim.weaver.x, sim.weaver.y, this.calm, this.modelled.shroud);
  }

  /** Seconds since you let go of her; 0 if you have not. */
  sinceSheFell({ weaver: w }: Sim): number {
    return w.mode === "fall" ? this.morning + Math.min(2.4, w.modeTime) : 0;
  }
  /** What you did, if you let go. */
  drawMorning(s: ShapeBatch, sim: Sim, moon: Rgb): void {
    const t = this.sinceSheFell(sim);
    if (t > 0) {
      for (const front of [false, true]) drawFlock(s, sim.freed, t, front, this.modelled.flock);
    }
    if (sim.act === "won" && !sim.kept) drawFirstFlight(s, this.morning, moon, this.modelled.you);
  }
}

const bright = (sim: Sim): boolean => sim.act === "won" || sim.weaver.mode === "fall";
