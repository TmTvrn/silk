/**
 * Four pairs of soft feet under the stomach. On a wall each has hold of one spot
 * of it: it stays there while the body goes by, stretches, lets go, and takes
 * hold again further on, one after another. The line takes them off from the top.
 */
import { clamp, clamp01, damp, ease, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA, LANTERN } from "../../sim/tuning.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Pose } from "./anatomy.ts";
import { SEGMENTS, aside, facing, radiusAt } from "./anatomy.ts";
import type { Grip } from "./grip.ts";

/** Which segments have them. */
const ON = [3, 4, 5, 6] as const;
/** How far round from the middle of the stomach each row is. */
const ROW = 0.55;
/** How far a foot is left behind before it has to come too, how far past it sets down again, and how long that takes. */
const STRIDE = 0.34;
const AHEAD = 0.26;
const STEP_TIME = 0.075;
/** Further from the wall than this and it cannot hold on. */
const LONGEST = 0.78;
/** How long they go on pushing at what you have already left. */
const PUSH = 0.1;
/** How far on to the belly of a lantern they reach: it is behind them, not beside them. */
const INTO = 0.2;
/** The free hand steps like the feet, but further. */
const HAND = 8;

export interface Sole extends Point {
  /** How surely it has hold, 0 to 1. */
  hold: number;
}

export class Feet {
  /** Where each has hold, up the shaft or up the lantern: the left and the right of the first pair, then the next. And last, a hand. */
  private readonly plant = new Float64Array(HAND + 1);
  /** Where it was before this step, and how far through that it is: 1 is down. */
  private readonly from = new Float64Array(HAND + 1);
  private readonly stepped = new Float64Array(HAND + 1).fill(1);
  /** How surely each has hold, 0 to 1. */
  private readonly grips = new Float64Array(HAND + 1);
  private readonly soles: readonly Sole[] = Array.from({ length: HAND + 1 }, () => ({ x: 0, y: 0, hold: 0 }));
  held = false;
  private left = 0;
  private side = 0;
  /** How fast the body goes past what it is on. */
  private slide = 0;
  private wasY = 0;

  /** `solid` is how far each bead reaches. */
  update(sim: Sim, pose: Pose, grip: Grip, solid: (i: number) => number, dt: number): void {
    const l = sim.larva;
    const holding = l.state === "cling" && !sim.reeling;
    const zero = l.lanternId ? -l.y : sim.scroll;
    const head = pose.segments[0] as Point;
    if (holding && !this.held) this.takeHold(pose, zero);
    if (holding) {
      this.side = l.side;
      if (dt > 0) this.slide += (clamp((head.y + zero - this.wasY) / dt, -12, 12) - this.slide) * damp(14, dt);
      this.left = 0;
    } else this.left += dt;
    this.wasY = head.y + zero;
    this.held = holding;
    const pushing = !holding && this.left < PUSH && (l.state === "air" || l.state === "fling" || l.state === "soar") && !sim.reeling;
    for (let k = 0; k <= HAND; k++) {
      const seg = k === HAND ? 0 : (ON[k >> 1] as number);
      const p = pose.segments[seg] as Point;
      const hip = k === HAND ? head.y + solid(0) * 0.35 : p.y;
      const wall = this.wallAt(l.lanternId !== 0, l, hip);
      const reach = Math.abs(wall - p.x) - solid(seg) * 0.8;
      const on = k === HAND ? holding && grip.charge === 0 : holding ? reach < LONGEST : pushing && reach < 1.3;
      this.grips[k] = (this.grips[k] as number) + ((on ? 1 : 0) - (this.grips[k] as number)) * damp(on ? 60 : 24, dt);
      if (holding) this.walk(k, hip + zero, dt);
      const done = this.stepped[k] as number;
      const sole = this.soles[k] as Sole;
      sole.x = wall - this.side * 0.13 * Math.sin(done * Math.PI);
      sole.y = lerp(this.from[k] as number, this.plant[k] as number, ease(done)) - zero;
      // An arm goes round a lantern, as far as an arm that short will.
      if (k === HAND && l.lanternId) {
        sole.x += l.side * 0.35;
        sole.y += 0.25;
      }
      sole.hold = this.grips[k] as number;
    }
  }

  /** They do not all land at once: the first are down before you have stopped. */
  private takeHold({ segments }: Pose, zero: number): void {
    for (let k = 0; k <= HAND; k++) {
      const p = segments[k === HAND ? 0 : (ON[k >> 1] as number)] as Point;
      this.plant[k] = this.from[k] = p.y + zero + (k === HAND ? 0.2 : k % 2 ? 0.1 : -0.1);
      this.stepped[k] = 1;
    }
    this.slide = 0;
    this.wasY = (segments[0] as Point).y + zero;
  }

  private walk(k: number, hip: number, dt: number): void {
    const done = this.stepped[k] as number;
    if (done < 1) {
      this.stepped[k] = Math.min(1, done + dt / STEP_TIME);
      return;
    }
    const behind = (this.plant[k] as number) - hip;
    const far = Math.abs(behind);
    // One of a pair waits for the other, for as long as it can.
    const other = k < HAND ? (this.stepped[k ^ 1] as number) : 1;
    if (far < STRIDE || (other < 0.9 && far < STRIDE * 1.5)) return;
    this.from[k] = this.plant[k] as number;
    this.plant[k] = hip + (Math.abs(this.slide) > 0.4 ? Math.sign(this.slide) * AHEAD + this.slide * STEP_TIME : 0);
    this.stepped[k] = 0;
  }

  /** Where the face of what it is on is, at that height. */
  private wallAt(lantern: boolean, { x, y, side }: Sim["larva"], at: number): number {
    if (!lantern) return this.side * ARENA.HALF_WIDTH;
    const h = Math.min(0.96, Math.abs(at - y) / LANTERN.RADIUS);
    return x + side * (LANTERN.RADIUS + 0.26 + INTO) - side * LANTERN.RADIUS * Math.sqrt(1 - h * h);
  }

  /** Where the foot on that row of the `j`th pair has hold. */
  sole(j: number, row: -1 | 1): Readonly<Sole> {
    return this.soles[j * 2 + (row > 0 ? 1 : 0)] as Sole;
  }
  /** The same for the hand that is not on your line. */
  get hand(): Readonly<Sole> {
    return this.soles[HAND] as Sole;
  }

  /** Under the edge of the body where they show past it, and as two rows of soft pads when it is its stomach you are looking at. */
  draw(s: ShapeBatch, sim: Sim, pose: Pose, near: boolean, t: number): void {
    const { skin, segments, across } = pose;
    const colour = mix3(skin.tint, skin.dusk, near ? 0.42 : 0.3);
    const beam = sim.larva.state === "anchor";
    for (const row of ROWS) {
      const toward = facing(pose, row * ROW);
      const out = aside(pose, row * ROW);
      const gripping = this.held || beam;
      if (toward > 0.45 !== near || toward < -0.75 || (gripping && near)) continue;
      for (let j = 0; j < ON.length; j++) {
        const i = Math.min(SEGMENTS - 1, ON[j] as number);
        const p = segments[i] as Point;
        const nx = across[i * 2] as number;
        const ny = across[i * 2 + 1] as number;
        const r = radiusAt(pose, i);
        if (near) {
          s.ball(p.x + nx * out * r * 0.9, p.y + ny * out * r * 0.9, 0.075 * skin.fat, colour, 0.2, 0, 0.04, 0.7);
          continue;
        }
        const root = out * r * 0.78;
        const paddle = 0.03 * Math.sin(t * 5 - j * 1.2 + row);
        const sole = this.sole(j, row);
        const k = clamp01(sole.hold);
        const x = lerp(p.x + nx * out * (r + 0.09) + ny * paddle, sole.x, k);
        const y = lerp(p.y + ny * out * (r + 0.09) - nx * paddle, sole.y, k);
        s.limb(p.x + nx * root, p.y + ny * root, x, y, 0.115 * skin.fat, 0.085 * skin.fat, colour, 0.35, 0, 0.05);
      }
    }
  }
}

const ROWS = [-1, 1] as const;
