import { approach, clamp, clamp01, damp, distance, ease, vary } from "../../../shared/math.ts";
import { Spring } from "../../../shared/spring.ts";
import type { Cocoon } from "../../../sim/types.ts";
import { Act } from "../act.ts";
import type { Senses } from "../senses.ts";
import type { Guest } from "./guests.ts";
import { guestOf } from "./guests.ts";

/** Somebody she has put to bed: dreaming, or lying awake, or fighting it, or watching you go by. */
export class Sleeper {
  readonly id: number;
  readonly guest: Guest;
  readonly open: boolean;
  /** It is on the stage, and need not be drawn. */
  modelled = false;
  clock: number;
  x: number;
  y: number;
  /** 0 fast asleep, 1 wide awake. */
  wake: number;
  /** You are nearly there. */
  hope = 0;
  /** You were nearly there, and have gone on. */
  forlorn = 0;
  /** Eyes screwed shut: she is about. */
  dread = 0;
  /** How it hangs, how it is bowed, and where it is pushing from inside, down it and across. */
  readonly swing = new Spring();
  readonly bow = new Spring();
  readonly push = new Spring();
  pushAt = 0;
  gazeX = 0;
  gazeY = 0;
  blink = 0;
  /** A hand, worked out through the silk to wave with: how far out it is, and how far over. */
  readonly hand = new Spring();
  wave = 0;
  private readonly hello: Act;
  private nearest = 0;
  private nextTry: number;
  private trying = 0;
  private side = 1;
  private nextBlink = 1;
  private glance = 0;
  private wander = 0;

  constructor(c: Cocoon) {
    this.id = c.id;
    this.guest = guestOf(c.id);
    this.open = c.open;
    this.x = c.x;
    this.y = c.y;
    this.clock = vary(c.id, 1) * 20;
    this.wake = this.guest.wakeful ? 0.8 : 0;
    this.hello = new Act(4.4, 0.2 + vary(c.id, 7) * 0.8, 5);
    this.nextTry = 0.6 + vary(c.id, 2) * 2;
  }

  update(c: Cocoon, now: Senses): void {
    const { dt } = now;
    this.x = c.x;
    this.y = c.y;
    if (dt <= 0) return;
    this.clock += dt;
    this.sway(c, now);
    if (this.open) return;
    const d = now.toYou(c.x, c.y);
    const near = now.youLost ? 0 : clamp01(1.25 - d / 9);
    this.rouse(c, now, near);
    this.struggle(dt, near);
    this.greet(dt, near);
    this.look(c, now, near);
  }

  private sway(c: Cocoon, now: Senses): void {
    const { dt, sway } = now;
    const k = this.guest.keep;
    const still = Math.sin(this.clock * 0.7 + this.id * 2.3) * 0.07;
    // One waltzes, one hums, one nods to a band that has stopped.
    const own = this.open ? Math.sin(this.clock * 1.1) * 0.05 : k === "bow" ? Math.sin(this.clock * 2.1) * 0.16 : k === "hum" ? Math.sin(this.clock * 1.4) * 0.1 : 0;
    const rush = clamp01(1 - now.toYou(c.x, c.y) / 4) * clamp(now.youVx * 0.05, -1, 1);
    this.swing.speed += now.jolt * (vary(this.id, 5) - 0.5) * 4 + rush * 9 * dt;
    // It leans to you.
    const lean = clamp((now.youX - c.x) * 0.06, -0.2, 0.2) * this.hope;
    this.swing.to((still + own) * sway + lean, dt, 4, 0.246);
  }

  private rouse(c: Cocoon, now: Senses, near: number): void {
    const { dt } = now;
    const { wakeful, keep } = this.guest;
    const rest = wakeful ? 0.8 : 0;
    const wake = Math.max(rest, ease(near * 1.7));
    this.wake = approach(this.wake, wake, dt * (wake > this.wake ? 2.6 : 0.5));
    this.hope += (ease((near - 0.35) * 1.8) - this.hope) * damp(6, dt);
    // Past it, and above it, and not coming back.
    this.nearest = Math.max(this.nearest - dt * 0.12, near);
    const left = this.nearest > 0.5 && now.youY > c.y + 2.5 && near < this.nearest - 0.12;
    this.forlorn = approach(this.forlorn, left && keep !== "split" ? 1 : 0, dt * (left ? 1.6 : 3));
    const dread = Math.max(now.tremor * 0.9, now.frightAt(c.x, c.y), now.menace * clamp01(1.3 - now.toHer(c.x, c.y) / 8));
    this.dread += ((dread > 0.45 ? 1 : 0) - this.dread) * damp(dread > 0.45 ? 20 : 3, dt);
  }

  /** A few good shoves, and then a rest. */
  private struggle(dt: number, near: number): void {
    const will = this.guest.fight * (0.25 + 0.75 * this.wake) + this.hope * 0.7 - this.forlorn;
    this.nextTry -= dt;
    if (this.nextTry < 0) {
      this.nextTry = 1.1 + Math.random() * 2.6 - near * 0.9;
      if (Math.random() < will + 0.15) this.trying = 0.55 + 0.5 * will;
    }
    let to = 0;
    if (this.trying > 0) {
      const was = Math.floor(this.trying / 0.22);
      this.trying -= dt;
      if (Math.floor(this.trying / 0.22) !== was) {
        this.side = -this.side;
        this.pushAt = -0.1 - Math.random() * 0.65;
        this.swing.speed += this.side * 0.35;
      }
      to = this.side * (0.35 + 0.65 * clamp01(will));
    }
    this.bow.to(to * 0.2, dt, 16.1, 0.537);
    this.push.to(to, dt, 18.2, 0.702);
  }

  /** It has seen you. A shove or two, a hand, and it waves until you have gone by or she comes. */
  private greet(dt: number, near: number): void {
    const { hello } = this;
    hello.update(dt, this.dread < 0.3 && this.wake > 0.45 && near > 0.02);
    if (hello.hits(0.15, dt) || hello.hits(0.45, dt)) this.swing.speed += 0.5;
    const out = Math.max(hello.part(0.6, 3.8, 0.3), this.forlorn * 0.8 * (1 - this.dread));
    this.hand.to(out, dt, this.dread > 0.3 ? 30 : 15.5, this.dread > 0.3 ? 1 : 0.613);
    // Waving at first; and if you go on up without it, only held out.
    this.wave = Math.sin(this.clock * 10.5) * 0.5 * hello.part(0.8, 3.4, 0.25) * (1 - this.forlorn) - 0.55 * this.forlorn;
  }

  private look(c: Cocoon, now: Senses, near: number): void {
    const { dt } = now;
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      // Twice, on waking, to be sure.
      this.nextBlink = this.wake < 0.95 && this.wake > 0.4 ? 0.22 : 1.4 + Math.random() * 3.4;
      this.blink = 1;
    }
    this.blink = Math.max(0, this.blink - dt * 7);
    this.glance -= dt;
    if (this.glance < 0) {
      this.glance = 0.5 + Math.random() * 1.3;
      this.wander = Math.random() * 6.283;
    }
    let gx = now.youX - c.x;
    let gy = now.youY - c.y;
    if (near < 0.15 && this.forlorn < 0.1) {
      gx = Math.cos(this.wander);
      gy = this.guest.keep === "feather" ? 1.5 : Math.sin(this.wander) * 0.6;
    }
    const d = distance(gx, gy) || 1;
    const k = damp(this.wake > 0.9 ? 14 : 5, dt);
    this.gazeX += (gx / d - this.gazeX) * k;
    this.gazeY += (gy / d - this.gazeY) * k;
  }
}
