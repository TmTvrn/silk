import { clamp, clamp01, damp, distance, ease, vary } from "../../../shared/math.ts";
import { Spring } from "../../../shared/spring.ts";
import { LANTERN } from "../../../sim/tuning.ts";
import type { Lantern } from "../../../sim/types.ts";
import { Act } from "../act.ts";
import type { Senses } from "../senses.ts";

/** Seconds before it can look you in the eye again. */
const SULKS = 1.2;

/** Seconds into going out. */
const PATS = [1.2, 1.55, 1.9];

/** A lantern grub: too fat to fly, and flying. What it thinks of being held, and how its body takes the weight. */
export class LanternMind {
  readonly id: number;
  /** Its puppet has it now, and only its light is drawn. */
  modelled = false;
  clock: number;
  x: number;
  y: number;
  /** Where its wings are in their stroke, in radians, and how hard they are working. */
  beat = 0;
  effort = 0.3;
  /** Which way it is leaning, how far it is squashed, and what dangles after it. */
  readonly lean = new Spring();
  readonly squash = new Spring();
  readonly dangle = new Spring();
  /** The turning of the lantern itself, on its own string. */
  readonly yaw: Spring;
  /** 1 asleep on its hook. */
  doze: number;
  /** Being held, and what it feels about that; what it feels just after; and what it thinks of its armour. */
  dismay = 0;
  shy = 0;
  pride = 0;
  /** She is near, and it would rather she did not notice. */
  dread = 0;
  /** How well it burns, 0 to about 1. */
  lit = 0.7;
  /** Where the flame has got to inside. */
  flame = 0;
  gazeX = 0;
  gazeY = -0.3;
  blink = 0;
  /** Its hands on its belly, 0 to 1: it has nearly gone out, and something will have to be done. */
  pat = 0;
  private readonly fading: Act;
  private held = false;
  private lastVy = 0;
  private nextBlink: number;
  private glance = 0;
  private gutter = 0;
  private nextGutter: number;

  constructor(b: Lantern) {
    this.id = b.id;
    this.clock = vary(b.id, 1) * 30;
    this.x = b.x;
    this.y = b.y;
    this.doze = b.roosting ? 1 : 0;
    this.yaw = Spring.from(vary(b.id, 2) * 0.5);
    this.fading = new Act(5, 1 + vary(b.id, 6) * 5, 8);
    this.nextBlink = 1 + vary(b.id, 3) * 3;
    this.nextGutter = 1 + vary(b.id, 4) * 4;
  }

  /** `load` is how tight your line is if it is you holding on, 0 if nobody is. */
  update(b: Lantern, now: Senses, held: boolean, load: number): void {
    const { dt } = now;
    if (dt <= 0) return;
    this.clock += dt;
    const near = now.youLost ? 0 : clamp01(1.3 - now.toYou(b.x, b.y) / 8);
    this.fading.update(dt, !held && !b.roosting && near < 0.1 && this.shy === 0 && this.dread < 0.2);
    this.feel(b, now, held, near);
    this.fly(b, now, held, load);
    this.burn(now, load);
    this.look(b, now, near);
    this.held = held;
    this.x = b.x;
    this.y = b.y;
  }

  private feel(b: Lantern, now: Senses, held: boolean, near: number): void {
    const { dt } = now;
    const to = (v: number, want: number, rate: number): number => v + (want - v) * damp(rate, dt);
    this.doze = to(this.doze, b.roosting && near < 0.5 ? 1 : 0, b.roosting ? 2.5 : 9);
    this.dismay = to(this.dismay, held ? 1 : this.fading.part(0.7, 2.1, 0.2) * 0.75, held ? 16 : 5);
    this.pat = to(this.pat, this.fading.part(0.9, 2.2, 0.15), 16);
    // Its shyness lasts longer than the rules say it must, but only on its face.
    this.shy = b.shyTime > 0 ? 1 : Math.max(0, this.shy - dt / SULKS);
    this.pride = to(this.pride, b.armour !== 0 && !held && this.shy === 0 ? ease(near * 1.3) : this.fading.part(2.6, 4.5, 0.25), 5);
    this.dread = to(this.dread, Math.max(now.menace * clamp01(1.4 - now.toHer(b.x, b.y) / 9), now.frightAt(b.x, b.y) * 0.8), 9);
  }

  private fly(b: Lantern, now: Senses, held: boolean, load: number): void {
    const { dt } = now;
    const vx = clamp((b.x - this.x) / dt, -20, 20);
    const vy = clamp((b.y - this.y) / dt, -24, 24);
    // Rising is work, sinking under somebody is more.
    const effort = b.roosting ? 0.16 * (1 - this.doze) : held ? 0.8 + 0.2 * load : 0.34 + clamp01(vy * 0.09) * 0.3 + this.shy * 0.35 + this.dread * 0.3;
    this.effort += (effort - this.effort) * damp(9, dt);
    this.beat += dt * (b.roosting ? 5 + 20 * this.effort : 15 + 30 * this.effort);

    if (held && !this.held) {
      this.squash.speed -= 5;
      this.lean.speed += Math.sign(now.youX - b.x) * 5;
    } else if (this.held && !held) {
      this.squash.speed += 6;
      this.lean.speed -= Math.sign(now.youX - b.x) * 9;
      this.yaw.speed += 9;
    }
    const you = held ? clamp((now.youX - b.x) * 0.3, -0.34, 0.34) * (0.7 + 0.5 * load) : 0;
    const wobble = Math.sin(this.clock * 2.3) * 0.07 + Math.sin(this.clock * 3.7 + 1) * 0.05;
    this.lean.speed += now.jolt * (vary(this.id, 5) - 0.5) * 8;
    this.lean.to(you - vx * 0.035 + wobble * now.sway * (1 - this.doze * 0.7), dt, 7.42, 0.345);
    this.squash.to(clamp((this.lastVy - vy) * 0.05, -0.2, 0.2) - (held ? 0.07 + 0.07 * load : 0), dt, 13, 0.454);
    this.lastVy += (vy - this.lastVy) * damp(20, dt);
    this.dangle.to(-this.lean.at * 0.8 - vx * 0.06 - this.lean.speed * 0.05, dt, 7.75, 0.323);
    this.yaw.to(Math.sin(this.clock * 0.6 + this.id) * 0.35 * now.sway, dt, 3, 0.292);
  }

  private burn(now: Senses, load: number): void {
    const { dt } = now;
    this.nextGutter -= dt;
    if (this.nextGutter < 0) {
      this.nextGutter = 1.4 + Math.random() * 4.5;
      this.gutter = 1;
    }
    this.gutter = Math.max(0, this.gutter - dt * 2.6);
    // It sinks; three pats, and a little more each time; and then it catches.
    const out = this.fading.part(0.1, 2.15, 0.6);
    for (const at of PATS) if (this.fading.hits(at, dt)) this.squash.speed -= 2.6;
    if (this.fading.hits(2.2, dt)) {
      this.squash.speed += 4.5;
      this.lit = 1.25;
    }
    const breath = Math.sin(this.clock * 1.9) * 0.06;
    const dip = Math.sin(this.gutter * Math.PI) * 0.2 * now.sway;
    const want = 0.8 + breath - dip + 0.24 * load - 0.3 * this.doze - 0.2 * this.shy - 0.24 * this.dread - 0.5 * out;
    this.lit += (want - this.lit) * damp(this.lit > 1 ? 2.5 : 14, dt);
    this.flame += (-this.lean.at * 0.5 - this.dangle.speed * 0.02 + Math.sin(this.clock * 7.3) * 0.02 - this.flame) * damp(8, dt);
  }

  private look(b: Lantern, now: Senses, near: number): void {
    const { dt } = now;
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.nextBlink = 0.9 + Math.random() * 3.6;
      this.blink = 1;
    }
    this.blink = Math.max(0, this.blink - dt * 7);
    this.glance -= dt;
    if (this.glance < 0) this.glance = 1 + Math.random() * 2;
    let gx = now.youX - b.x;
    let gy = now.youY - b.y;
    if (this.dread > 0.4) {
      gx = now.herX - b.x;
      gy = now.herY - b.y;
    } else if (this.shy > 0.1) {
      // Anywhere but at you.
      gx = -gx;
      gy = -2;
    } else if (this.dismay > 0.4 && this.glance > 1.4) {
      // Down, at how far down it is.
      gx = 0;
      gy = -1;
    } else if (this.fading.t > 0.4 && this.fading.t < 2.4) {
      gx = 0;
      gy = -1;
    } else if (near < 0.1) {
      gx = Math.sin(this.clock * 0.7) * 2;
      gy = -0.6;
    }
    const d = distance(gx, gy) || 1;
    const k = damp(12, dt);
    this.gazeX += (gx / d - this.gazeX) * k;
    this.gazeY += (gy / d - this.gazeY) * k;
  }
}

/** How wide it is: the drawing keeps to the size the game holds it by. */
export const BELLY = LANTERN.RADIUS;
