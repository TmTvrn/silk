/** The simulation runs at 120 Hz whatever the display does; what is drawn is blended between its steps. */
import { clamp, lerp } from "../shared/math.ts";
import type { Sim } from "../sim/sim.ts";

interface Pose {
  lx: number;
  ly: number;
  wx: number;
  wy: number;
  tilt: number;
  scroll: number;
  t: number;
}

const poseOf = ({ larva: l, weaver: w, scroll, time }: Sim): Pose => ({ lx: l.x, ly: l.y, wx: w.x, wy: w.y, tilt: w.tilt, scroll, t: time });

export class Interpolation {
  private old: Pose;
  /** The moment last drawn. */
  private shown = 0;

  constructor(sim: Sim) {
    this.old = poseOf(sim);
  }

  /** Call before every step. */
  remember(sim: Sim): void {
    this.old = poseOf(sim);
  }

  /**
   * Sets everything `a` of the way from the last step to this one, for as long as
   * it takes to draw. `simDt` is how much of the fight that is since last time,
   * and `lag` how far the shaft is from where the simulation has it.
   */
  at(a: number, sim: Sim, draw: (simDt: number, lag: number) => void): void {
    const { larva: l, weaver: w } = sim;
    const { old } = this;
    const now = poseOf(sim);
    // A teleport (new scene) is not a movement.
    if (Math.hypot(now.lx - old.lx, now.ly - old.ly) <= 3) {
      l.x = lerp(old.lx, now.lx, a);
      l.y = lerp(old.ly, now.ly, a);
    }
    w.x = lerp(old.wx, now.wx, a);
    w.y = lerp(old.wy, now.wy, a);
    w.tilt = lerp(old.tilt, now.tilt, a);
    sim.scroll = lerp(old.scroll, now.scroll, a);
    const t = lerp(old.t, now.t, a);
    const simDt = clamp(t - this.shown, 0, 0.05);
    this.shown = t;
    draw(simDt, now.scroll - sim.scroll);
    [l.x, l.y, w.x, w.y, w.tilt, sim.scroll] = [now.lx, now.ly, now.wx, now.wy, now.tilt, now.scroll];
  }
}
