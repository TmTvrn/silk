import { clamp, damp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { BODY_SCALE, isHung, isPulling, turnBetween } from "./anatomy.ts";

/**
 * Where her body is, as drawn: the simulation says where she means to be, and
 * this is all that weight getting there. The more legs she has lost, the more
 * she swings from what is left.
 */
export class Posture {
  /** Her middle. */
  x = 0;
  y = 0;
  /** Which way her head points: 0 is straight down. */
  roll = 0;
  /** How far her head is turned on its neck. */
  head = 0;
  sway = 0;
  /** How fast she is going up or down the window. */
  vy = 0;
  /** How far she went this frame. */
  readonly moved: Point = { x: 0, y: 0 };
  private rollV = 0;
  private bob = 0;
  private bobV = 0;
  private swayV = 0;
  private was: Point | null = null;
  private placed = false;

  /** A blow, or a landing: up or down, and across. */
  jolt(down: number, across = 0): void {
    this.bobV -= down;
    this.swayV += across;
  }

  /** How fast she is really going, whoever is moving her. Returns true the first time. */
  track({ x, y }: Point, dt: number): boolean {
    const fresh = this.was === null;
    const was = this.was ?? { x, y };
    this.was = { x, y };
    if (dt > 0) this.vy += (clamp((y - was.y) / dt, -80, 60) - this.vy) * damp(30, dt);
    return fresh;
  }

  update(sim: Sim, t: number, dt: number): void {
    const w = sim.weaver;
    const l = sim.larva;
    const legs = sim.legsLeft;
    const pulling = isPulling(sim);
    const few = 1 - Math.max(0, legs - 1) / 7;
    const beat = pulling ? Math.cos(w.stride * Math.PI * 2) : 0;
    const left = [0, 1, 2, 3].filter((i) => (w.legHp[i] as number) > 0).length;
    const lopsided = legs > 0 ? (left * 2 - legs) / legs : 0;
    // One arm: up on the pull, down again while it lets go to reach.
    const lurch = legs === 1 && pulling ? -beat * 0.5 : legs === 2 && pulling ? Math.sin(w.stride * Math.PI * 4) * 0.2 : 0;
    this.bobV += ((lurch - this.bob) * 70 - this.bobV * (9 - 4 * few)) * dt;
    this.bob += this.bobV * dt;
    const push = beat * (0.1 + 0.3 * few * few) + lopsided * 0.35 * few;
    this.swayV += ((push - this.sway) * (46 - 26 * few) - this.swayV * (8 - 5.5 * few)) * dt;
    this.sway += this.swayV * dt;
    if (isHung(w.mode)) {
      this.bob *= Math.exp(-3 * dt);
      this.sway *= Math.exp(-3 * dt);
      // Your line has her by the front now, and all that weight swings round under it.
      const to = turnBetween(this.roll, Math.atan2(l.x - w.x, w.y - l.y));
      this.rollV += (to * 16 - this.rollV * 3.6) * dt;
      this.roll += this.rollV * dt;
    } else {
      const writhe = w.mode === "bitten" ? Math.sin(t * 15) * 0.1 : 0;
      this.roll = w.tilt + this.sway * 0.22 + writhe;
      this.rollV = 0;
    }
    const shake = w.aimLocked && w.mode === "dropWindup" ? Math.sin(t * 70) * 0.045 : 0;
    this.moveTo(w.x + this.sway + shake, w.y + this.bob);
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
    const c = Math.cos(this.head);
    const s = Math.sin(this.head);
    const y = ly - 0.66;
    return this.onBody(lx * c + y * s, 0.66 + y * c - lx * s);
  }
}
