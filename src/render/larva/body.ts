/** The body as a soft rope behind a head the simulation moves: it hangs, clings, streams, crumples and curls. */
import { clamp, damp, distance, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { Steps } from "../../shared/steps.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Bead } from "../engine/verlet.ts";
import { beadAt, coast } from "../engine/verlet.ts";
import { SEGMENTS, measureAcross } from "./anatomy.ts";
import type { Bearing } from "./bearing.ts";
import { airOf, bear, lengthOf } from "./bearing.ts";
import type { Roll } from "./roll.ts";

/** How far a soft thing can be pressed into a wall, in its own radii from the middle. */
const FLAT = 0.6;
const SLAP = 0.13;
/** Further than this in a frame is a new scene, not a movement. */
const TELEPORT = 6;

export class Body {
  /** Where the segments are drawn, head first. */
  readonly shown: Point[] = Array.from({ length: SEGMENTS }, () => ({ x: 0, y: 0 }));
  readonly across = new Float64Array(SEGMENTS * 2);
  readonly girth = new Float64Array(SEGMENTS).fill(1);
  private beads: Bead[] = [];
  /** Where they were a step before, from the head: what is drawn is on the way from there. */
  private readonly before = new Float64Array(SEGMENTS * 2);
  private readonly steps = new Steps();
  private hx = 0;
  private hy = 0;
  /** How drawn out it is; 1 is at rest. */
  private stretch = 1;

  place(x: number, y: number, gap: number): void {
    this.beads = Array.from({ length: SEGMENTS }, (_, i) => beadAt(x, y - i * gap));
    this.hx = x;
    this.hy = y;
    this.stretch = 1;
    this.remember();
    this.show(gap);
  }

  /** A shove through the whole of it, most in the middle. */
  heave(side: number, k = 0.13): void {
    for (let i = 1; i < SEGMENTS; i++) (this.beads[i] as Bead).px -= side * k * Math.sin((i / (SEGMENTS - 1)) * Math.PI * 1.5);
  }

  /** On to where the head is now, `dt` seconds later. */
  update(sim: Sim, b: Bearing, roll: Roll, x: number, y: number, skinGap: number, dt: number): void {
    const { hx, hy } = this;
    if (distance(x - hx, y - hy) > TELEPORT) {
      this.place(x, y, skinGap);
      return;
    }
    this.steps.run(dt, (at, h) => this.step(sim, b, lerp(hx, x, at), lerp(hy, y, at), skinGap, h));
    this.hx = x;
    this.hy = y;
    this.show(skinGap, roll);
  }

  private remember(): void {
    const { beads, before } = this;
    const head = beads[0] as Bead;
    for (let i = 0; i < SEGMENTS; i++) {
      const s = beads[i] as Bead;
      before[i * 2] = s.x - head.x;
      before[i * 2 + 1] = s.y - head.y;
    }
  }

  private step(sim: Sim, b: Bearing, x: number, y: number, skinGap: number, dt: number): void {
    this.remember();
    const head = this.beads[0] as Bead;
    head.x = x;
    head.y = y;
    this.stretch += (lengthOf(b) - this.stretch) * damp(b.l.state === "cling" ? 34 : 26, dt);
    b.gap = skinGap * this.stretch;
    const { keep, fall } = airOf(b.l.state);
    for (let i = 1; i < SEGMENTS; i++) {
      const s = this.beads[i] as Bead;
      coast(s, keep, fall * dt * dt);
      bear(s, i, b, head, sim);
    }
    for (let k = 0; k < 5; k++) this.hold(b.gap);
    // It arrives anyhow. For as long as it takes to slap down, the wall straightens it out.
    if (b.l.state === "cling" && b.l.stateTime < SLAP) for (let k = 0; k < 2; k++) for (let i = 1; i < SEGMENTS; i++) bear(this.beads[i] as Bead, i, b, head, sim);
    // Whatever it was doing, it does it on this side of the wall.
    for (let i = 1; i < SEGMENTS; i++) {
      const s = this.beads[i] as Bead;
      const edge = ARENA.HALF_WIDTH - b.solid(i) * FLAT;
      const inside = clamp(s.x, -edge, edge);
      // It does not bounce: it is a stocking full of wool.
      if (inside !== s.x) s.px = s.x = inside;
    }
  }

  /** Keeps the segments about a segment apart, springily, and a soft body from folding in half. */
  private hold(gap: number): void {
    const { beads } = this;
    for (let i = 1; i < SEGMENTS; i++) {
      const a = beads[i - 1] as Bead;
      const b = beads[i] as Bead;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = distance(dx, dy) || 1e-3;
      // It gives, so a stop at the head goes down it as a wave.
      const e = ((d - gap) / d) * (d > gap ? 0.42 : 0.3);
      if (i === 1) {
        b.x -= dx * e * 1.6;
        b.y -= dy * e * 1.6;
      } else {
        a.x += dx * e;
        a.y += dy * e;
        b.x -= dx * e;
        b.y -= dy * e;
      }
    }
    this.unfold(2, gap * 1.72, 0.5);
    this.unfold(3, gap * 2.3, 0.6);
  }

  /** Keeps each segment at least so far from the one `apart` before it. */
  private unfold(apart: number, least: number, k: number): void {
    const { beads } = this;
    for (let i = apart; i < SEGMENTS; i++) {
      const a = beads[i - apart] as Bead;
      const b = beads[i] as Bead;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = distance(dx, dy) || 1e-3;
      if (d >= least) continue;
      const e = ((d - least) / d) * k;
      if (i > apart) {
        a.x += dx * e * 0.5;
        a.y += dy * e * 0.5;
      }
      b.x -= dx * e;
      b.y -= dy * e;
    }
  }

  /** Between the last two steps, and always on the head. What is squeezed swells, and what is drawn out thins. */
  private show(skinGap: number, roll?: Roll): void {
    const { beads, before, girth, shown, hx, hy } = this;
    const head = beads[0] as Bead;
    const { into } = this.steps;
    for (let i = 0; i < SEGMENTS; i++) {
      const s = beads[i] as Bead;
      const p = shown[i] as Point;
      p.x = hx + lerp(before[i * 2] as number, s.x - head.x, into);
      p.y = hy + lerp(before[i * 2 + 1] as number, s.y - head.y, into);
      if (!roll || roll.tight === 0) continue;
      const [x, y] = [p.x, p.y];
      roll.curl(i, p);
      // The rope goes with it, so that it comes out of the ball as a rope.
      if (i === 0) continue;
      const [dx, dy] = [p.x - x, p.y - y];
      s.x += dx;
      s.px += dx;
      s.y += dy;
      s.py += dy;
      before[i * 2] = (before[i * 2] as number) + dx;
      before[i * 2 + 1] = (before[i * 2 + 1] as number) + dy;
    }
    for (let i = 0; i < SEGMENTS; i++) {
      const a = shown[Math.max(0, i - 1)] as Point;
      const c = shown[Math.min(SEGMENTS - 1, i + 1)] as Point;
      const p = shown[i] as Point;
      const n = i === 0 || i === SEGMENTS - 1 ? 1 : 2;
      const d = (distance(p.x - a.x, p.y - a.y) + distance(c.x - p.x, c.y - p.y)) / n;
      girth[i] = clamp(Math.pow(skinGap / Math.max(0.02, d), i === 0 ? 0.22 : 0.5), 0.76, i === 0 ? 1.12 : 1.34);
    }
    measureAcross(shown, this.across);
  }
}
