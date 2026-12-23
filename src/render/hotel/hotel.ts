/**
 * The building: which floor's stone is where, and the landings between them.
 * Two floors can be on screen at once, with a sill between.
 */
import { runJob } from "../../shared/job.ts";
import { damp, wrap } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Compositor, Layer } from "../engine/compositor.ts";
import type { Light } from "../engine/lights.ts";
import type { Mood } from "../engine/mood.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { PALE } from "../palette.ts";
import type { FloorLayers } from "./floorPaint.ts";
import { FloorPaint } from "./floorPaint.ts";
import { paintForeground } from "./paint/foreground.ts";
import { LANDING, dialAngle, paintDoor } from "./shaft/landing.ts";

/** How fast each depth goes by, next to the walls you climb. */
const DEPTH = { back: 0.62, rails: 0.86, near: 1, foreground: 1.5 } as const;
/** Where the sill is, when you are level with a landing. */
const SILL_Y = -9.4;
const FAR = 400;
/** Where the near wall starts, and how wide the room beyond it is painted. */
const EDGE = ARENA.HALF_WIDTH - 0.7;
const ROOM = 22;

interface Doorway {
  floor: number;
  /** World height of the landing, before any scrolling. */
  origin: number;
  /** 0 shut, 1 as far open as she lets them go. */
  open: number;
}

export class Hotel {
  private readonly compositor: Compositor;
  private readonly paint: FloorPaint;
  private readonly foreground: Layer;
  private readonly leaf: Layer;
  /** The landing you were last at, and the one before while it can still be seen. */
  private here: Doorway | null = null;
  private below: Doorway | null = null;
  private dial = 0;

  constructor(compositor: Compositor, quality: number) {
    this.compositor = compositor;
    this.paint = new FloorPaint(compositor, quality);
    this.foreground = runJob(compositor.upload(paintForeground(9)));
    this.leaf = runJob(compositor.upload(runJob(paintDoor(Math.round(34 * quality)))));
  }

  /** A new game, or the same floor again. */
  reset(sim: Sim): Doorway {
    this.below = null;
    this.dial = sim.floor;
    return (this.here = { floor: sim.floor, origin: sim.landing + sim.scroll, open: 0 });
  }

  update(sim: Sim, dt: number): void {
    const origin = sim.landing + sim.scroll;
    let here = this.here ?? this.reset(sim);
    // A new floor, or the next landing up on the same one. The last stays until it is out of sight.
    if (sim.floor !== here.floor || origin > here.origin + 2) {
      this.below = here;
      here = this.here = { floor: sim.floor, origin, open: 0 };
    } else if (origin < here.origin - 2) here.origin = origin;
    this.paint.of(here.floor);

    const y = here.origin - sim.scroll;
    if (this.below && y < -44) this.below = null;
    if (this.below) this.below.open *= Math.exp(-1.4 * dt);
    // The floor below is out of sight for good; its paint can go, once the next is wanted.
    if (!this.below || this.below.floor === here.floor) {
      const next = sim.act === "won" ? 0 : here.floor + 1;
      this.paint.keepOnly(here.floor, next);
      this.paint.prepare(next, 2.5);
    }

    // The doors part as you draw level, and close behind you.
    const level = sim.act !== "sleep" && sim.weaver.mode !== "wake" && y < 9 && y > -26;
    here.open += ((level ? 1 : 0) - here.open) * damp(level ? 2.6 : 1.4, dt);
    this.dial += (here.floor - this.dial) * damp(1.8, dt);
    if (y > 24) this.dial = Math.max(0, here.floor - 1);
  }

  /** Where a landing's sill is drawn, at some depth. */
  private sill(at: Doorway, sim: Sim, depth: number = DEPTH.back): number {
    return SILL_Y + (at.origin - sim.scroll) * depth;
  }

  /** What comes out of the lift doors. */
  light(sim: Sim, mood: Mood): Light | null {
    const here = this.here as Doorway;
    const y = this.sill(here, sim) + LANDING.SILL + 5;
    if (here.open < 0.02 || y < -26 || y > 24) return null;
    return { x: 0, y, radius: 6.5, strength: 1.5 * here.open * mood.lamps, colour: [mood.warm[0] * 1.05, mood.warm[1] * 1.45, mood.warm[2] * 2.2] };
  }

  draw(sim: Sim, view: Float32Array, still: boolean): void {
    const { below, compositor: c } = this;
    const here = this.here as Doorway;
    this.eachFloor(sim, view, DEPTH.back, ({ back }, scroll, y0, y1) =>
      c.draw(back, { left: -14, scroll: wrap(scroll, back.height), bump: 3.2, fog: 0.36, light: 0.95, lamps: 1, clip: [-FAR, FAR, y0, y1] }));

    if (below) this.drawLanding(below, sim, view);
    this.drawLanding(here, sim, view);

    this.eachFloor(sim, view, DEPTH.rails, ({ rails }, scroll, y0, y1) =>
      c.draw(rails, { left: -12, scroll: wrap(scroll, rails.height), bump: 3, fog: 0.22, light: 0.92, lamps: 0.5, sway: still ? 0.03 : 0.13, clip: [-FAR, FAR, y0, y1] }));

    // Very wide windows see into the next rooms along.
    const wide = (view[2] as number) + 1 > EDGE + ROOM;
    this.eachFloor(sim, view, DEPTH.near, ({ near }, scroll, y0, y1) => {
      const wall = (mirror: boolean, left: number, shift: number, light: number, x0: number, x1: number): void =>
        c.draw(near, { left, mirror, scroll: wrap(scroll + shift, near.height), bump: 3.4, fog: 0.05, light, lamps: 0.42, clip: [x0, x1, y0, y1] });
      wall(false, EDGE, 0, 0.85, EDGE, FAR);
      if (wide) wall(false, -EDGE - ROOM * 2, 26, 0.7, -FAR, FAR);
      wall(true, -EDGE, 26, 0.85, -FAR, -EDGE);
      if (wide) wall(true, EDGE + ROOM * 2, 0, 0.7, -FAR, FAR);
    });
  }

  /** Draws one depth of every floor in sight, each to its own side of the sill. */
  private eachFloor(sim: Sim, view: Float32Array, depth: number, draw: (layers: FloorLayers, scroll: number, y0: number, y1: number) => void): void {
    const { below, paint } = this;
    const here = this.here as Doorway;
    const cut = this.sill(here, sim, depth);
    const both = below !== null && cut > (view[1] as number) - (view[3] as number) - 1;
    if (both) draw(paint.of(below.floor), -this.sill(below, sim, depth), -FAR, cut);
    draw(paint.of(here.floor), -cut, both ? cut : -FAR, FAR);
  }

  private drawLanding(at: Doorway, sim: Sim, view: Float32Array): void {
    const { compositor: c } = this;
    const { open } = at;
    const y = this.sill(at, sim);
    if (Math.abs(y - (view[1] as number)) > (view[3] as number) + LANDING.H) return;
    c.draw(this.paint.of(at.floor).landing, {
      left: -LANDING.W / 2, scroll: -y, bump: 3.2, fog: 0.16, light: 0.95, lamps: 0.25 + 0.75 * open, clip: [-FAR, FAR, y, y + LANDING.H - 0.05]
    });
    const slide = LANDING.HALF * 0.86 * open;
    const foot = y + LANDING.SILL;
    for (const side of [-1, 1]) {
      c.draw(this.leaf, {
        left: side * (LANDING.HALF + slide), mirror: side > 0, scroll: -foot, bump: 3, fog: 0.16, light: 0.8, lamps: 0,
        clip: [side < 0 ? -LANDING.HALF : 0, side < 0 ? 0 : LANDING.HALF, foot + 0.24, foot + LANDING.TALL - 1.2]
      });
    }
  }

  /** The needles over the doors, still finding the floor as you hang there. */
  drawNeedles(s: ShapeBatch, sim: Sim, t: number): void {
    const { below, dial } = this;
    const here = this.here as Doorway;
    drawNeedle(s, this.sill(here, sim) + LANDING.DIAL, dial, here.open, t);
    if (below) drawNeedle(s, this.sill(below, sim) + LANDING.DIAL, below.floor, below.open, t);
  }

  drawForeground(sim: Sim): void {
    this.compositor.draw(this.foreground, { left: -13, scroll: sim.scroll * DEPTH.foreground, bump: 1, fog: 0.05, light: 0.3, lamps: 0, alpha: 0.5, unlit: true });
  }
}

function drawNeedle(s: ShapeBatch, y: number, floor: number, lit: number, t: number): void {
  if (y < -28 || y > 32) return;
  const a = dialAngle(floor) + Math.sin(t * 9) * 0.012;
  const [c, k] = [Math.cos(a), Math.sin(a)];
  s.limb(c * 0.2, y + k * 0.2, c * 1.12, y + k * 1.12, 0.085, 0.03, [0.06, 0.04, 0.04], 0.9, 0.5);
  s.ball(0, y + 0.06, 0.2, [0.1, 0.07, 0.06], 0.9, 0.6);
  s.glow(0, y + 0.6, 1.8, PALE, 0.03 + 0.05 * lit);
}
