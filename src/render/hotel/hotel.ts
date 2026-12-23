/**
 * The building: which floor's stone is where, and the landings between them.
 *
 * Two floors can be on screen at once, with a sill between. The one you are
 * making for is painted a few milliseconds a frame while you are busy with the
 * one you are on, so arriving never costs a frame.
 */
import type { Job } from "../../shared/job.ts";
import { runJob } from "../../shared/job.ts";
import { wrap } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Compositor, Danger, Layer } from "../engine/compositor.ts";
import type { Light } from "../engine/lights.ts";
import type { Mood } from "../engine/mood.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { PALE } from "../palette.ts";
import { paintBack, paintRig, paintWall } from "./dress.ts";
import { LANDING, dialAngle, paintDoor, paintLanding } from "./landing.ts";
import { paintNear } from "./painter.ts";

/** How fast each depth goes by, next to the walls you climb. */
const DEEP = 0.62;
const RIG = 0.86;
/** Where the sill is, when you are level with a landing. */
const SILL_Y = -9.4;
const FAR = 400;

interface Set {
  floor: number;
  back: Layer;
  rig: Layer;
  wall: Layer;
  door: Layer;
}

export class Hotel {
  /** 0 shut, 1 as far open as she lets them go. */
  open = 0;
  private stage: Compositor;
  private q: number;
  private sets = new Map<number, Set>();
  private job: { floor: number; run: Job<Set> } | null = null;
  private near: Layer;
  private leaf: Layer;
  private floor = -1;
  /** World height of this floor's landing, before any scrolling; and of the last one's. */
  private origin = 0;
  private below: { floor: number; origin: number; open: number } | null = null;
  private dial = 0;

  constructor(stage: Compositor, quality: number) {
    this.stage = stage;
    this.q = quality;
    this.near = runJob(stage.upload(paintNear(9)));
    this.leaf = runJob(stage.upload(runJob(paintDoor(Math.round(34 * quality)))));
  }

  private *make(floor: number): Job<Set> {
    const { stage, q } = this;
    const back = yield* stage.upload(yield* paintBack(floor, Math.round(30 * q)));
    const rig = yield* stage.upload(yield* paintRig(floor, Math.round(32 * q)));
    const wall = yield* stage.upload(yield* paintWall(floor, Math.round(32 * q)));
    const door = yield* stage.upload(yield* paintLanding(floor, Math.round(38 * q)));
    return { floor, back, rig, wall, door };
  }

  private need(floor: number): Set {
    const have = this.sets.get(floor);
    if (have) return have;
    const run = this.job?.floor === floor ? this.job.run : this.make(floor);
    if (this.job?.floor === floor) this.job = null;
    const made = runJob(run);
    this.sets.set(floor, made);
    return made;
  }

  /** Paints a little of what comes next, for at most `ms`. */
  private work(next: number, ms: number): void {
    if (this.sets.has(next) || next > 7) return;
    if (!this.job) this.job = { floor: next, run: this.make(next) };
    const until = performance.now() + ms;
    do {
      const r = this.job.run.next();
      if (!r.done) continue;
      this.sets.set(this.job.floor, r.value);
      this.job = null;
      return;
    } while (performance.now() < until);
  }

  /** A new game, or the same floor again. */
  reset(sim: Sim): void {
    this.floor = sim.floor;
    this.below = null;
    this.origin = sim.landing + sim.scroll;
    this.open = 0;
    this.dial = sim.floor;
  }

  update(sim: Sim, dt: number): void {
    if (this.floor < 0) this.reset(sim);
    const origin = sim.landing + sim.scroll;
    if (sim.floor !== this.floor) {
      this.below = { floor: this.floor, origin: this.origin, open: this.open };
      this.floor = sim.floor;
      this.origin = origin;
      this.open = 0;
    } else if (origin > this.origin + 2) {
      // The next landing up, on the same floor. The one you are at stays until it is out of sight.
      this.below = { floor: this.floor, origin: this.origin, open: this.open };
      this.origin = origin;
      this.open = 0;
    } else if (origin < this.origin - 2) this.origin = origin;
    this.need(this.floor);

    const y = this.origin - sim.scroll;
    // The floor below is out of sight for good; its paint can go, once the next is wanted.
    if (this.below && y < -44) this.below = null;
    if (this.below) this.below.open *= Math.exp(-1.4 * dt);
    const next = sim.act === "won" ? 0 : this.floor + 1;
    if (!this.below || this.below.floor === this.floor) {
      for (const [f, s] of this.sets) {
        if (f === this.floor || f === next) continue;
        for (const l of [s.back, s.rig, s.wall, s.door]) this.stage.release(l);
        this.sets.delete(f);
      }
      this.work(next, 2.5);
    }

    // The doors part as you draw level, and close behind you.
    const here = sim.act !== "sleep" && sim.weaver.mode !== "wake" && y < 9 && y > -26;
    this.open += ((here ? 1 : 0) - this.open) * (1 - Math.exp(-(here ? 2.6 : 1.4) * dt));
    this.dial += (this.floor - this.dial) * (1 - Math.exp(-1.8 * dt));
    if (y > 24) this.dial = Math.max(0, this.floor - 1);
  }

  /** The middle of the landing's opening, for whatever is lit by it. */
  private sill(sim: Sim): number {
    return SILL_Y + (this.origin - sim.scroll) * DEEP;
  }

  light(sim: Sim, mood: Mood): Light | null {
    const y = this.sill(sim) + LANDING.SILL + 5;
    if (this.open < 0.02 || y < -26 || y > 24) return null;
    return { x: 0, y, radius: 6.5, strength: 1.5 * this.open * mood.lamps, colour: [mood.warm[0] * 1.05, mood.warm[1] * 1.45, mood.warm[2] * 2.2] };
  }

  draw(sim: Sim, view: Float32Array, mood: Mood, lights: readonly Light[], danger: Danger, t: number, still: boolean): void {
    const st = this.stage;
    const at = this.origin - sim.scroll;
    const seam = (k: number): number => SILL_Y + at * k;
    /** Draws one depth of every floor in sight, each to its own side of the sill. */
    const each = (k: number, f: (s: Set, scroll: number, y0: number, y1: number) => void): void => {
      const cut = seam(k);
      if (this.below && cut > (view[1] as number) - (view[3] as number) - 1) {
        const y = SILL_Y + (this.below.origin - sim.scroll) * k;
        f(this.need(this.below.floor), -y, -FAR, cut);
        f(this.need(this.floor), -cut, cut, FAR);
      } else f(this.need(this.floor), -cut, -FAR, FAR);
    };
    each(DEEP, (s, scroll, y0, y1) => st.draw(s.back, view, mood, { left: -14, scroll: wrap(scroll, s.back.height), bump: 3.2, fog: 0.36, light: 0.95, lamps: 1, clip: [-FAR, FAR, y0, y1] }, lights, danger, t));

    const landing = (s: Set, y: number, open: number): void => {
      if (Math.abs(y - (view[1] as number)) > (view[3] as number) + LANDING.H) return;
      st.draw(s.door, view, mood, { left: -LANDING.W / 2, scroll: -y, bump: 3.2, fog: 0.16, light: 0.95, lamps: 0.25 + 0.75 * open, clip: [-FAR, FAR, y, y + LANDING.H - 0.05] }, lights, danger, t);
      const slide = LANDING.HALF * 0.86 * open;
      const foot = y + LANDING.SILL;
      for (const side of [-1, 1]) {
        st.draw(this.leaf, view, mood, {
          left: side * (LANDING.HALF + slide), mirror: side > 0, scroll: -foot, bump: 3, fog: 0.16, light: 0.8, lamps: 0,
          clip: [side < 0 ? -LANDING.HALF : 0, side < 0 ? 0 : LANDING.HALF, foot + 0.24, foot + LANDING.TALL - 1.2]
        }, lights, danger, t);
      }
    };
    if (this.below) landing(this.need(this.below.floor), SILL_Y + (this.below.origin - sim.scroll) * DEEP, this.below.open);
    landing(this.need(this.floor), seam(DEEP), this.open);

    each(RIG, (s, scroll, y0, y1) => st.draw(s.rig, view, mood, { left: -12, scroll: wrap(scroll, s.rig.height), bump: 3, fog: 0.22, light: 0.92, lamps: 0.5, sway: still ? 0.03 : 0.13, clip: [-FAR, FAR, y0, y1] }, lights, danger, t));
    const edge = ARENA.HALF_WIDTH - 0.7;
    // Very wide windows see into the next rooms along.
    const wide = (view[2] as number) + 1 > edge + 22;
    each(1, (s, scroll, y0, y1) => {
      for (const mirror of [false, true]) {
        st.draw(s.wall, view, mood, { left: mirror ? -edge : edge, mirror, scroll: wrap(scroll + (mirror ? 26 : 0), s.wall.height), bump: 3.4, fog: 0.05, light: 0.85, lamps: 0.42, clip: [mirror ? -FAR : edge, mirror ? -edge : FAR, y0, y1] }, lights, danger, t);
        if (wide) st.draw(s.wall, view, mood, { left: mirror ? edge + 44 : -edge - 44, mirror, scroll: wrap(scroll + (mirror ? 0 : 26), s.wall.height), bump: 3.4, fog: 0.05, light: 0.7, lamps: 0.42, clip: [-FAR, FAR, y0, y1] }, lights, danger, t);
      }
    });
  }

  /** The needle over the doors, still finding the floor as you hang there. */
  needle(s: ShapeBatch, sim: Sim, t: number): void {
    const at = (y: number, floor: number, lit: number): void => {
      if (y < -28 || y > 32) return;
      const a = dialAngle(floor) + Math.sin(t * 9) * 0.012;
      const [c, k] = [Math.cos(a), Math.sin(a)];
      s.limb(c * 0.2, y + k * 0.2, c * 1.12, y + k * 1.12, 0.085, 0.03, [0.06, 0.04, 0.04], 0.9, 0.5);
      s.ball(0, y + 0.06, 0.2, [0.1, 0.07, 0.06], 0.9, 0.6);
      s.glow(0, y + 0.6, 1.8, PALE, 0.03 + 0.05 * lit);
    };
    at(this.sill(sim) + LANDING.DIAL, this.dial, this.open);
    if (this.below) at(SILL_Y + (this.below.origin - sim.scroll) * DEEP + LANDING.DIAL, this.below.floor, this.below.open);
  }

  drawNear(sim: Sim, view: Float32Array, mood: Mood, danger: Danger, t: number): void {
    this.stage.draw(this.near, view, mood, { left: -13, scroll: sim.scroll * 1.5, bump: 1, fog: 0.05, light: 0.3, lamps: 0, alpha: 0.5 }, [], danger, t);
  }
}

