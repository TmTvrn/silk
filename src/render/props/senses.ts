import { clamp, clamp01, distance } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import { WEAVER, TRUCE } from "../../sim/tuning.ts";
import { isLast } from "../../sim/weaver/last.ts";

/** What anybody in the shaft can tell of what is going on, gathered once a frame for all of them. */
export class Senses {
  /** Seconds of the fight since the last frame, and how many there have been. */
  dt = 0;
  time = 0;
  floor = 0;
  /** What is left of swaying for those who asked for less of it, 0 to 1. */
  sway = 1;

  youX = 0;
  youY = 0;
  youVx = 0;
  youVy = 0;
  /** Not in a state to frighten anyone. */
  youLost = false;
  /** How tight your line is, 0 when you are not holding on, and where she holds it. */
  taut = 0;
  mouthX = 0;
  mouthY = 0;

  herX = 0;
  herY = 0;
  /** She means it: 0 or 1. */
  menace = 0;
  /** The lift is on her back, and whether she has it: 1 while it has her. */
  pinned = false;
  heaving = 0;
  /** How far it is off the level, and which way: -1 all down on the left, 1 all down on the right. */
  tipped = 0;
  /** Where she is in her climbing. */
  stride = 0;

  /** What has just shaken the building, this frame only, and what is still ringing in it. */
  jolt = 0;
  tremor = 0;
  /** Where something has just gone badly for somebody, and how badly. Fades in a second or so. */
  frightX = 0;
  frightY = 0;
  fright = 0;
  private coming = 0;

  shake(k: number): void {
    this.coming = Math.max(this.coming, k);
  }
  scare(x: number, y: number, k: number): void {
    if (k < this.fright) return;
    this.frightX = x;
    this.frightY = y;
    this.fright = k;
  }
  clear(): void {
    this.coming = this.jolt = this.tremor = this.fright = 0;
  }

  update(sim: Sim, reduced: boolean, dt: number): void {
    const { larva: l, weaver: w } = sim;
    this.dt = dt;
    this.time += dt;
    this.floor = sim.floor;
    this.sway = reduced ? 0.35 : 1;
    this.youX = l.x;
    this.youY = l.y;
    this.youVx = l.vx;
    this.youVy = l.vy;
    this.youLost = l.state === "dead" || sim.act === "lost";
    this.taut = l.state === "cling" ? l.tension : 0;
    this.herX = w.x;
    this.herY = w.y;
    this.mouthX = w.x + Math.sin(w.tilt) * WEAVER.MOUTH;
    this.mouthY = w.y - Math.cos(w.tilt) * WEAVER.MOUTH;
    this.menace = sim.windingUp || w.mode === "drop" || w.mode === "yank" ? 1 : 0;
    this.stride = w.stride;
    this.pinned = isLast(sim) && sim.plan.last === "truce";
    this.heaving = this.pinned && w.mode === "heaves" ? 1 : 0;
    this.tipped = this.pinned && w.mode === "leans" ? sim.last.side * (1 - clamp01(sim.last.taken / TRUCE.TAKES)) : 0;
    this.jolt = this.coming;
    this.coming = 0;
    this.tremor = Math.max(this.jolt, this.tremor * Math.exp(-3.2 * dt));
    this.fright *= Math.exp(-1.8 * dt);
  }

  /** How far (x, y) is from you. */
  toYou(x: number, y: number): number {
    return distance(this.youX - x, this.youY - y);
  }
  toHer(x: number, y: number): number {
    return distance(this.herX - x, this.herY - y);
  }
  /** How far it is from your line. */
  toLine(x: number, y: number): number {
    const ex = this.mouthX - this.youX;
    const ey = this.mouthY - this.youY;
    const u = clamp(((x - this.youX) * ex + (y - this.youY) * ey) / (ex * ex + ey * ey + 1e-6), 0, 1);
    return distance(x - this.youX - ex * u, y - this.youY - ey * u);
  }
  /** How much of a fright it had, for somebody who was at (x, y). */
  frightAt(x: number, y: number): number {
    return this.fright < 0.05 ? 0 : this.fright * clamp01(1.2 - distance(this.frightX - x, this.frightY - y) / 9);
  }
}
