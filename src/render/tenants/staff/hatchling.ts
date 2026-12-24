import { clamp, clamp01, damp, distance, vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Watch } from "../watch.ts";

/** One that is out of its egg and has been put back to bed. It has done nothing to anybody, and has no idea who you are. */
export class Hatchling {
  /** Where it lies, and half as wide as it is. */
  readonly x: number;
  readonly y: number;
  readonly size: number;
  /** How it was put down: how far round, and how far over. */
  readonly turn: number;
  readonly roll: number;
  /** 1 curled up with its eyes shut, 0 up and looking. */
  asleep = 1;
  /** Taller than it is, or flatter below zero. */
  squash = 0;
  yaw = 0;
  pitch = 0;
  tilt = 0;
  /** 1 with its eyes open, down to a line. */
  blink = 1;
  /** How much it cannot stand still, 0 to 1. */
  fidget = 0;
  clock: number;
  /** Whether it means to be up. */
  up = false;
  private readonly id: number;
  private spring = 0;

  constructor(id: number, x: number, y: number, size: number) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.size = size;
    this.turn = (vary(id, 1) - 0.5) * 1.6;
    this.roll = (vary(id, 2) - 0.5) * 0.7;
    this.clock = vary(id, 3) * 9;
  }

  /** `pats` is somebody's hand on its head, 0 to 1. */
  update(w: Watch, pats: number): void {
    const { dt } = w;
    this.clock += dt;
    const before = this.asleep;
    const to = this.up ? 0 : 1;
    this.asleep = clamp01(this.asleep + clamp(to - this.asleep, -dt * 2.6, dt * 1.1));
    if (before === 1 && this.asleep < 1) this.spring += 3.4;
    if (w.jolt > 0.4) this.spring -= 3 * w.jolt;
    this.spring += (-this.squash * 190 - this.spring * 11) * dt;
    this.squash = clamp(this.squash + this.spring * dt - pats * 0.5 * dt * (1 + Math.sin(this.clock * 9)), -0.3, 0.3);

    const dx = w.youX - this.x;
    const dy = w.youY - this.y;
    const d = distance(dx, dy) || 1;
    // It looks where you were a moment ago.
    const k = damp(4, dt);
    this.yaw += (clamp(dx / d, -1, 1) * 0.8 - this.yaw) * k;
    this.pitch += (clamp(dy / d, -1, 1) * 0.9 - this.pitch) * k;
    this.tilt = 0.24 * Math.sin(this.clock * 0.9 + this.id) * w.calm;
    this.fidget = w.calm * clamp01(Math.sin(this.clock * 1.3) * 3);
    this.blink = (this.clock * 0.41 + vary(this.id, 4)) % 1 < 0.04 ? 0.1 : 1;
  }

  draw(s: ShapeBatch, w: Watch): void {
    const { asleep, size: k, squash, x } = this;
    const y = this.y + k * (1.4 - 0.2 * asleep) * (1 + squash);
    for (const o of [-1, 1]) for (let i = 0; i < 3; i++) {
      const out = k * (1.5 - 0.2 * i) * (1 - 0.45 * asleep);
      s.line(x + o * k * 0.6, y - k * 0.5, x + o * out, this.y + 0.02, 0.03 * k, 0.02 * k, w.dusk, 0.9);
    }
    s.ball(x, y, k * (1 + squash * 0.5), w.dusk, 0.5, 0.2);
    const open = this.blink * (1 - asleep);
    for (const o of [-1, 1]) {
      const [ex, ey] = [x + (o * 0.42 + this.yaw * 0.4) * k, y + (0.12 + this.pitch * 0.3) * k];
      if (open < 0.3) s.line(ex - 0.2 * k, ey, ex + 0.2 * k, ey, 0.03, 0.03, w.ink, 0.9);
      else {
        s.ball(ex, ey, 0.32 * k * open, w.eye, 0, 0.5);
        s.ball(ex + this.yaw * 0.12 * k, ey + this.pitch * 0.12 * k, 0.15 * k, w.ink, 0, 0.4);
      }
    }
  }
}
