import { clamp, damp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { Spring } from "../../shared/spring.ts";
import type { Sim } from "../../sim/sim.ts";
import { BODY_SCALE, isHung, isPulling, turnBetween } from "./anatomy.ts";
import { bearingOf, towardYou } from "./bearing.ts";

/** How much of a move her head is left behind by, and the most it can be. */
const DRAG = 0.4;
const NECK = 0.24;

/**
 * Where her body is, as drawn: the simulation says where she means to be, and
 * this is all that weight getting there. The more legs she has lost, the more
 * she swings from what is left. Her head comes after her body, and is a while
 * settling once it has caught up.
 */
export class Posture {
  /** Somebody has asked for less shaking. */
  still = false;
  /** Her middle. */
  x = 0;
  y = 0;
  /** Which way her head points: 0 is straight down. */
  roll = 0;
  /** How far her head is turned on its neck. */
  readonly head = new Spring();
  /** How far behind the rest of her it is. */
  readonly nodX = new Spring();
  readonly nodY = new Spring();
  /** How far under where the simulation has her she is, when she has come down to look. */
  get stoops(): number {
    return Math.max(0, -this.leanY.at - 2);
  }
  /** The whole of the last leg's worth of swing. */
  readonly sway = new Spring();
  /** How fast she is going up or down the window. */
  vy = 0;
  /** How far she went this frame. */
  readonly moved: Point = { x: 0, y: 0 };
  private readonly bob = new Spring();
  private readonly swing = new Spring();
  private readonly leanX = new Spring();
  private readonly leanY = new Spring();
  private readonly leanRoll = new Spring();
  private was: Point | null = null;
  private placed = false;

  /** A blow, or a landing: up or down, and across. */
  jolt(down: number, across = 0): void {
    this.bob.speed -= down;
    this.sway.speed += across;
    this.nodY.speed += down * 0.5;
    this.head.speed += across * 0.4;
  }

  /** How fast she is really going, whoever is moving her. Returns true the first time. */
  track({ x, y }: Point, dt: number): boolean {
    const fresh = this.was === null;
    const was = this.was ?? { x, y };
    this.was = { x, y };
    if (dt > 0) this.vy += (clamp((y - was.y) / dt, -80, 60) - this.vy) * damp(30, dt);
    return fresh;
  }

  /** `lean` is whatever she is doing with herself while she waits. */
  update(sim: Sim, t: number, lean: number, dt: number): void {
    const w = sim.weaver;
    const l = sim.larva;
    const hung = isHung(w.mode);
    this.carry(sim, dt);
    if (hung) {
      // Your line has her by the front now, and all that weight swings round under it.
      this.swing.at = this.roll;
      this.swing.to(this.roll + turnBetween(this.roll, Math.atan2(l.x - w.x, w.y - l.y)), dt, 4, 0.45);
      this.roll = this.swing.at;
    } else {
      const writhe = w.mode === "bitten" ? Math.sin(t * (this.still ? 6 : 15)) * 0.1 : 0;
      const b = bearingOf(sim, t);
      const [ux, uy] = towardYou(sim);
      this.leanX.to(ux * b.toward, dt, b.rate, b.damping);
      this.leanY.to(uy * b.toward + b.up, dt, b.rate, b.damping);
      this.leanRoll.to(b.roll + lean, dt, b.rate, b.damping);
      this.roll = w.tilt + this.sway.at * 0.22 + writhe + this.leanRoll.at;
      this.swing.speed = 0;
    }
    if (hung) for (const s of [this.leanX, this.leanY, this.leanRoll]) s.to(0, dt, 5, 0.8);
    const shake = w.aimLocked && !this.still && w.mode === "dropWindup" ? Math.sin(t * 70) * 0.045 : 0;
    this.moveTo(w.x + this.sway.at + this.leanX.at + shake, w.y + this.bob.at + this.leanY.at);
    this.follow(dt);
  }

  /** How she hangs from the legs she has: the heave goes through her, one side and then the other. */
  private carry(sim: Sim, dt: number): void {
    const { weaver: w, legsLeft: legs } = sim;
    const pulling = isPulling(sim);
    const few = 1 - Math.max(0, legs - 1) / 7;
    const beat = pulling ? Math.cos(w.stride * Math.PI * 2) : 0;
    if (isHung(w.mode)) {
      this.bob.to(0, dt, 5, 0.8);
      this.sway.to(0, dt, 5, 0.8);
      return;
    }
    const left = [0, 1, 2, 3].filter((i) => (w.legHp[i] as number) > 0).length;
    const lopsided = legs > 0 ? (left * 2 - legs) / legs : 0;
    // One leg: up on the pull, down again while it lets go to reach. Eight: a sag as the new feet take the weight.
    const sag = pulling ? -0.09 * Math.max(0, Math.cos((w.stride * 2 - 0.72) * Math.PI * 2)) : 0;
    const lurch = !pulling ? 0 : legs === 1 ? -beat * 0.5 : legs === 2 ? Math.sin(w.stride * Math.PI * 4) * 0.2 : sag;
    this.bob.to(lurch, dt, 8.4, 0.54 - 0.24 * few);
    this.sway.to(beat * (0.1 + 0.3 * few * few) + lopsided * 0.35 * few, dt, 6.8 - 2.3 * few, 0.59 - 0.31 * few);
  }

  private follow(dt: number): void {
    const { moved, nodX, nodY } = this;
    nodX.at = clamp(nodX.at - moved.x * DRAG, -NECK, NECK);
    nodY.at = clamp(nodY.at - moved.y * DRAG, -NECK, NECK);
    nodX.to(0, dt, 15, 0.42);
    nodY.to(0, dt, 17, 0.36);
  }

  private moveTo(x: number, y: number): void {
    this.moved.x = this.placed ? x - this.x : 0;
    this.moved.y = this.placed ? y - this.y : 0;
    this.placed = true;
    this.x = x;
    this.y = y;
  }

  /** A point on her body. +y is toward her head. */
  onBody(lx: number, ly: number): [number, number] {
    const c = Math.cos(this.roll);
    const s = Math.sin(this.roll);
    return [this.x + (lx * c + ly * s) * BODY_SCALE, this.y + (lx * s - ly * c) * BODY_SCALE];
  }
  /** A point on her head. */
  onHead(lx: number, ly: number): [number, number] {
    const c = Math.cos(this.head.at);
    const s = Math.sin(this.head.at);
    const y = ly - 0.66;
    const p = this.onBody(lx * c + y * s, 0.66 + y * c - lx * s);
    p[0] += this.nodX.at;
    p[1] += this.nodY.at;
    return p;
  }
}
