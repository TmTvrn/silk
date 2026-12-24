import { clamp01, damp, distance, ease, vary } from "../../../shared/math.ts";
import { Spring } from "../../../shared/spring.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import { Arm } from "./arm.ts";
import { Nurse } from "./nurse.ts";
import type { Bed, Kind } from "./wrapped.ts";
import { drawWrapped, shadeWrapped } from "./wrapped.ts";

export interface Stay {
  kind: Kind;
  size?: number;
  /** How they are taking it: asleep; not asleep; or with an arm out already. */
  how?: "sleeps" | "fights" | "reaches";
  /** Whether they hang free by the head, rather than being fixed to the wall. */
  hangs?: boolean;
  /** What is left of them, 1 to 0. */
  full?: number;
}

/** Seconds between one try and the next, and how long each lasts. */
const REST = 5.5;
const TRY = 2.3;

/**
 * Somebody she put to bed, years ago or last week. Most are asleep. When one is
 * not, a small attendant comes, and pats them, until they are.
 */
export class Guest implements Tenant, Bed {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  angle = 0;
  effort = 0;
  clock: number;
  pushAt = 0.5;
  pushSide = 1;
  push = 0;
  full: number;
  readonly id: number;
  private readonly stay: Stay;
  private readonly swing = new Spring();
  private readonly arm: Arm | null;
  private readonly nurse: Nurse | null;
  /** Counts down to the next try, then up through it. */
  private next: number;
  private tries = 0;
  private shoved = 0;

  constructor(id: number, x: number, y: number, stay: Stay) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.stay = stay;
    this.size = stay.size ?? 1.15 + vary(id, 1) * 0.35;
    this.full = stay.full ?? 1;
    this.clock = vary(id, 2) * 20;
    this.next = 0.8 + vary(id, 3) * 2.4;
    const awake = stay.how === "fights" || stay.how === "reaches";
    this.arm = stay.how === "reaches" ? new Arm(id) : null;
    this.nurse = awake ? new Nurse(id, x, y, this.size) : null;
  }

  update(w: Watch): void {
    const { id, stay } = this;
    this.clock += w.dt;
    let trying = 0;
    if (this.nurse) {
      this.next -= w.dt;
      // You going by is reason enough.
      if (this.next < 1.4 && this.next > 0 && distance(w.youX - this.x, w.youY - this.y) < 7) this.next = 0;
      const into = -this.next;
      if (into > 0) trying = Math.min(1, into * 5) * ease((TRY - into) * 2.2);
      if (into > TRY) {
        this.next = REST + vary(id, ++this.tries) * 3;
        this.pushSide = -this.pushSide;
      }
      this.nurse.update(w, into > 0.7 && into < TRY, this);
      // It is very hard to go on, with somebody being so kind to you.
      trying *= 1 - this.nurse.soothing;
    }
    // In bursts, each a little weaker than the last.
    const burst = trying * (0.55 + 0.45 * Math.max(0, Math.sin(this.clock * 3.1)));
    this.effort += (burst - this.effort) * damp(burst > this.effort ? 14 : 4, w.dt);
    const shove = trying > 0.3 && Math.sin(this.clock * 2.3) > 0.1 ? 1 : 0;
    if (shove && this.push < 0.05) this.pushAt = 0.25 + vary(id, this.tries + ++this.shoved) * 0.5;
    this.push += (shove - this.push) * damp(shove ? 7 : 3, w.dt);

    const still = stay.hangs ? Math.sin(w.time * 0.7 + id) * 0.035 * w.calm : 0;
    const to = still + (stay.hangs ? 1 : 0.35) * this.effort * Math.sin(this.clock * 4.3) * 0.3 + w.jolt * 0.2 * (id % 2 ? 1 : -1);
    this.swing.to(to, w.dt, stay.hangs ? 4.69 : 7.75, stay.hangs ? 0.21 : 0.516);
    this.angle = this.swing.at;
    this.arm?.update(w, this);
  }

  draw(s: ShapeBatch, w: Watch): void {
    this.drawTies(s, w);
    this.arm?.draw(s, w, this);
    drawWrapped(s, w, this.stay.kind, this, 1, this.breathing);
    this.nurse?.draw(s, w);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    this.drawTies(s, w);
    shadeWrapped(s, w, this);
    this.arm?.draw(s, w, this);
    this.nurse?.drawUnder(s, w);
  }
  /** `bald` for one who has been given something else to wear. */
  pose(crew: Crew, w: Watch, bald = false): void {
    crew.guest(this.stay.kind, this, w, this.breathing, undefined, bald);
    this.nurse?.pose(crew, w);
  }

  /** How large they are at the moment, if you wait. */
  private get breathing(): number {
    return this.size * (1 + 0.02 * Math.sin(this.clock * 1.1) * clamp01(this.full * 2 - 0.6));
  }

  private drawTies(s: ShapeBatch, w: Watch): void {
    const { id, size: k, x, y } = this;
    const hum = this.effort * Math.sin(this.clock * 40) * 0.05;
    if (this.stay.hangs) {
      s.line(x, y + 0.1, x + hum, y + 2.2 + vary(id, 7) * 1.6, 0.034, 0.026, w.silk, 0.85);
      return;
    }
    for (let i = 0; i < 5; i++) {
      const a = 0.35 + i * 1.18 + vary(id, 10 + i) * 0.5;
      const mid = i % 2 ? -0.4 : -1.35;
      const tx = x + Math.cos(a) * k * 1.5;
      const ty = y + mid * k + Math.sin(a) * k * 1.25;
      s.line(x - Math.sin(this.angle) * mid * k + hum, y + mid * k, tx, ty, 0.026, 0.03, w.silk, 0.6);
    }
  }
}
