/**
 * Rolling itself up its own line: curled into a ball, over and over, like a yo-yo
 * on its string. Every turn of it is a turn of the line round it, so it never
 * slips; and when it is let down again it goes back the way it came.
 */
import { damp, ease, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA, WIND } from "../../sim/tuning.ts";
import { SEGMENTS } from "./anatomy.ts";

/** How far round the ball it reaches, head to tail, in radians. */
const ROUND = 4.7;
/** Where the head starts: at the top, and a little back. */
const TOP = 1.85;
/** How far out the silk lies from the ring its back makes, in radii of its waist. */
const SILK = 0.72;
/** Turns after which the world goes on turning, and for how long. */
const GIDDY = 1.6;
const SWIMS = 1;

export class Roll {
  /** 0 as long as it is, 1 a ball. */
  tight = 0;
  /** 1 goes over with the clock, -1 against it: always the way the wall on that side would roll it. */
  way: -1 | 1 = 1;
  /** How far over it is, in radians, all told. */
  angle = 0;
  /** Its middle, and how far from there the line comes to it. */
  readonly at: Point = { x: 0, y: 0 };
  spool = 0.6;
  /** Turns of silk it has on, as drawn. */
  turns = 0;
  /** Where the line lies along it: a tangent, so that it is taken up and never dragged. */
  readonly tangent: Point = { x: 0, y: 0 };
  private ring = 0.3;
  private most = 0;
  private swims = 0;

  clear(): void {
    this.tight = this.angle = this.turns = this.most = this.swims = 0;
  }

  /** How giddy it is, 0 to 1. */
  get giddy(): number {
    return ease(this.swims / 0.35);
  }

  /** `long` is how long it is from head to tail, and `solid` how far each bead reaches. */
  update(sim: Sim, line: Point, long: number, solid: (i: number) => number, dt: number): void {
    const l = sim.larva;
    const free = l.state === "air" || l.state === "cling";
    // Let go of the key and it is let down turn by turn, and is itself again by the last of them.
    const want = !free || l.slime > 0 ? 0 : sim.reeling ? 1 : l.state === "air" ? ease((l.wound - 0.1) / 0.55) : 0;
    if (this.tight < 0.04) {
      if (l.state === "cling" && l.side !== 0) this.way = l.side;
      else if (Math.abs(l.vx) > 2) this.way = l.vx > 0 ? 1 : -1;
    }
    this.tight += (want - this.tight) * damp(want > this.tight ? 24 : 16, dt);
    if (this.tight < 0.004) this.tight = 0;
    this.turns = l.wound;
    this.angle = -this.way * l.wound * Math.PI * 2;
    this.ring = Math.max(0.27, long / ROUND);
    // A turn of the line goes once round it. It cannot be less than what it is wound on.
    this.spool = Math.max(WIND.TURN / (Math.PI * 2), this.ring + solid(3) * SILK);

    this.most = this.tight > 0.5 ? Math.max(this.most, l.wound) : this.most;
    this.swims = Math.max(0, this.swims - dt);
    if (this.tight < 0.3 && this.most > 0) {
      if (this.most > GIDDY) this.swims = SWIMS;
      this.most = 0;
    }

    let x = l.x;
    if (l.state === "cling") {
      // Whatever sticks out furthest that way is what it rolls on.
      let far = 0;
      for (let i = 0; i < SEGMENTS; i++) far = Math.max(far, l.side * Math.cos(this.turnOf(i)) * this.outOf(i) + solid(i) * 0.88);
      x = l.side * (ARENA.HALF_WIDTH - far);
    }
    this.at.x = x;
    this.at.y = l.y;
    this.tangent.x = this.at.x + this.way * line.y * this.spool;
    this.tangent.y = this.at.y - this.way * line.x * this.spool;
  }

  private turnOf(i: number): number {
    return TOP + (this.way < 0 ? Math.PI - 2 * TOP : 0) + this.angle + (this.way * i * ROUND) / (SEGMENTS - 1);
  }
  /** The tail goes in under the rest. */
  private outOf(i: number): number {
    return this.ring * (i === 0 ? 1.12 : 1 - 0.3 * (i / (SEGMENTS - 1)) ** 2);
  }

  /** Which way the head is from the middle, in radians. */
  get head(): number {
    return this.turnOf(0);
  }

  /** Puts in `to` where bead `i` is, between where it hangs, `to`, and where it is in the ball. */
  curl(i: number, to: Point): void {
    const k = ease(this.tight);
    const a = this.turnOf(i);
    const out = this.outOf(i);
    to.x = lerp(to.x, this.at.x + Math.cos(a) * out, k);
    to.y = lerp(to.y, this.at.y + Math.sin(a) * out, k);
  }
}
