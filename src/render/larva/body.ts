/** The body as a rope that hangs, clings, whips and curls behind a head the simulation moves. */
import { clamp, damp } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Larva } from "../../sim/types.ts";
import type { Bead } from "../engine/verlet.ts";
import { beadAt, coast } from "../engine/verlet.ts";
import { SEGMENTS, shedding, strainOf } from "./anatomy.ts";

/** Whatever the body is doing that is not just following the head. */
export interface Fidget {
  t: number;
  squash: number;
  /** Seconds left of curling its tail up, for something to do; and which way. */
  idle: number;
  side: number;
}

const WALL = ARENA.HALF_WIDTH;

export class Body {
  beads: Bead[] = [];
  /** How drawn out it is; 1 is at rest. */
  stretch = 1;

  place(x: number, y: number, gap: number): void {
    this.beads = Array.from({ length: SEGMENTS }, (_, i) => beadAt(x, y - i * gap));
  }

  /** The head is exactly where the simulation says it is. */
  pin(l: Larva): void {
    const head = this.beads[0] as Bead;
    head.x = l.x;
    head.y = l.y;
  }

  /** One heave against the slime. */
  heave(side: number): void {
    for (let i = 1; i < SEGMENTS; i++) (this.beads[i] as Bead).px -= side * 0.13 * Math.sin((i / (SEGMENTS - 1)) * Math.PI * 1.5);
  }

  step(sim: Sim, skinGap: number, fidget: Fidget, dt: number): void {
    const l = sim.larva;
    this.pin(l);
    const cling = l.state === "cling";
    const flying = l.state === "soar" || l.state === "zip" || l.state === "fling";
    const fast = flying || l.state === "hauled";
    const strain = strainOf(l);
    const long = fast ? 1.45 : cling ? 1 + l.tension * 0.16 + strain * 0.22 : 1;
    this.stretch += (long - this.stretch) * damp(16, dt);
    const gap = skinGap * this.stretch * (1 - fidget.squash * 0.35);

    const keep = fast ? 0.9 : 0.965;
    const fall = (l.state === "bite" ? 14 : 42) * dt * dt;
    const speed = Math.hypot(l.vx, l.vy) || 1;
    for (let i = 1; i < SEGMENTS; i++) {
      const s = this.beads[i] as Bead;
      coast(s, keep, fall);
      if (cling) clingTo(s, i, l, gap, strain, fidget.t);
      else if (flying && speed > 6) streamBehind(s, i, l, gap, speed, fidget.t);
      else if (l.state === "bite") beThrownAbout(s, i, sim, fidget.t);
      else if (!fast) dangle(s, i, l, fidget);
    }
    for (let k = 0; k < 6; k++) this.hold(gap);
    for (const s of this.beads) s.x = clamp(s.x, -WALL + 0.2, WALL - 0.2);
  }

  /** Keeps the segments a segment apart, and soft bodies from folding in half. */
  private hold(gap: number): void {
    const { beads } = this;
    for (let i = 1; i < SEGMENTS; i++) {
      const a = beads[i - 1] as Bead;
      const b = beads[i] as Bead;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-3;
      const e = (d - gap) / d;
      if (i === 1) {
        b.x -= dx * e;
        b.y -= dy * e;
      } else {
        a.x += dx * e * 0.5;
        a.y += dy * e * 0.5;
        b.x -= dx * e * 0.5;
        b.y -= dy * e * 0.5;
      }
    }
    for (let i = 2; i < SEGMENTS; i++) {
      const a = beads[i - 2] as Bead;
      const b = beads[i] as Bead;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-3;
      const least = gap * 1.76;
      if (d >= least) continue;
      const e = ((d - least) / d) * 0.5;
      if (i > 2) {
        a.x += dx * e;
        a.y += dy * e;
      }
      b.x -= dx * e;
      b.y -= dy * e;
    }
    for (let i = 3; i < SEGMENTS; i++) {
      const a = beads[i - 3] as Bead;
      const b = beads[i] as Bead;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-3;
      const least = gap * 2.35;
      if (d >= least) continue;
      b.x -= (dx * (d - least)) / d;
      b.y -= (dy * (d - least)) / d;
    }
  }
}

/** Flat to the wall, inching; on a lantern the body follows its round belly. */
function clingTo(s: Bead, i: number, l: Larva, gap: number, strain: number, t: number): void {
  const inch = Math.max(0, Math.sin(t * 7 - i * 0.9)) * -0.06;
  const u = (i * 7) / (SEGMENTS - 1);
  const wall = l.lanternId ? l.x + l.side * (0.02 + 0.035 * u * u * 0.5 + inch) : l.side * (WALL - 0.4 + inch);
  s.x += (wall - s.x) * (l.slime > 0 ? 0.1 : 0.22);
  s.y += (l.y - i * gap - s.y) * 0.1;
  if (strain > 0) s.x += Math.sin(t * 90 + i * 1.7) * 0.02 * strain;
}

/** Out behind you, straight as the line was, with a ripple of pure pleasure in it. */
function streamBehind(s: Bead, i: number, l: Larva, gap: number, speed: number, t: number): void {
  const wave = l.state === "soar" ? Math.sin(t * 24 - i * 1.1) * 0.05 * i : 0;
  const ux = l.vx / speed;
  const uy = l.vy / speed;
  s.x += (l.x - ux * i * gap - uy * wave - s.x) * 0.3;
  s.y += (l.y - uy * i * gap + ux * wave - s.y) * 0.3;
}

/** She throws herself about, and you are on the end of it. */
function beThrownAbout(s: Bead, i: number, { larva: l, weaver: w }: Sim, t: number): void {
  const dx = l.x - w.x;
  const dy = l.y - w.y;
  const d = Math.hypot(dx, dy) || 1;
  const whip = Math.sin(t * 17 - i * 0.75) * 0.022 * i;
  s.x += (dx / d) * 0.012 * i + (-dy / d) * whip;
  s.y += (dy / d) * 0.012 * i + (dx / d) * whip;
}

function dangle(s: Bead, i: number, l: Larva, { t, idle, side }: Fidget): void {
  s.x += Math.sin(t * 2.4 - i * 0.7) * 0.0004 * i;
  // Curling its tail up, for something to do.
  if (idle > 0 && i > 3) {
    s.x += side * 0.0013 * (i - 3) * Math.sin(idle * 2.8);
    s.y += 0.0014 * (i - 3) * Math.sin(idle * 2.8);
  }
  if (l.moult > 0) s.x += Math.sin(t * 38 + i * 1.4) * 0.009 * (1.2 - shedding(l));
}
