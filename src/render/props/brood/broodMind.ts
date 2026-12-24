import { approach, clamp, clamp01, damp, distance, ease, vary } from "../../../shared/math.ts";
import { Spring } from "../../../shared/spring.ts";
import { LINE } from "../../../sim/tuning.ts";
import type { Brood } from "../../../sim/types.ts";
import { Act } from "../act.ts";
import type { Senses } from "../senses.ts";
import type { Temper } from "./temper.ts";
import { temperOf } from "./temper.ts";

/** Seconds of a climb home: up in three hitches, a look down, and back. */
const CLIMB = 3.1;

/** Those who still ask to be picked up. */
const HOPEFUL: readonly Temper[] = ["nosy", "mimic", "climber", "dancer"];

/** Seconds into asking. */
const JUMPS = [1.1, 1.5, 1.9];

/** One of her young: what it is up to, and how its body takes it. The game has where it hangs; none of this moves that. */
export class BroodMind {
  readonly id: number;
  readonly temper: Temper;
  /** Its puppet has it now, and only its thread is drawn. */
  modelled = false;
  /** Where that has its tail. */
  tailX = 0;
  tailY = 0;
  /** Its own time. */
  clock: number;
  x: number;
  y: number;
  /** The angle it hangs at, how far it has bounced, and how far its feet trail it. */
  readonly swing = new Spring();
  readonly bob = new Spring();
  readonly trail = new Spring();
  /** 0 at its ease, 1 every foot flung out. */
  fear = 0;
  /** How far its front feet are out to you, over its eyes, or up like hers. */
  reach = 0;
  hide = 0;
  pose = 0;
  /** 0 up and about, 1 asleep with its feet tucked in. */
  doze: number;
  /** Where it is looking, a unit across and up. */
  gazeX = 0;
  gazeY = -1;
  blink = 0;
  /** How far up its thread it has got. */
  climbed = 0;
  /** The foot it is tapping, and how far that is off its place, 0 to 1. */
  foot = 0;
  tap = 0;
  /** How far it has turned itself up toward her with its arms out, 0 to 1. She has never once stopped. */
  asking = 0;
  arms = 0;
  /** Which way round it goes to do it. */
  round = 1;

  private readonly up: Act;
  private nextBlink: number;
  private nextTap: number;
  private tapping = 0;
  private nextClimb: number;
  private climbing = 0;
  private glance = 0;
  private glanceX = 0;
  private glanceY = -1;

  constructor(b: Brood, floor: number) {
    this.id = b.id;
    this.temper = temperOf(b.id, floor);
    this.x = b.x;
    this.y = b.y;
    this.clock = vary(b.id, 1) * 20;
    this.doze = this.temper === "sleeper" ? 1 : 0;
    this.up = new Act(4.2, 0.5 + vary(b.id, 12) * 5, 7);
    this.nextBlink = 1 + vary(b.id, 4) * 4;
    this.nextTap = 0.4 + vary(b.id, 5) * 2;
    this.nextClimb = 0.5 + vary(b.id, 6) * 3;
  }

  /** `other` is whichever of the rest hangs nearest, if any does. */
  update(b: Brood, now: Senses, other: Brood | null): void {
    const { dt } = now;
    this.clock += dt;
    const near = now.youLost ? 0 : clamp01(1.25 - now.toYou(b.x, b.y) / 9);
    this.feel(b, now);
    this.hang(b, now, near);
    this.look(b, now, other, near);
    this.act(now, near);
    this.ask(b, now, near);
    this.fidget(dt);
    this.x = b.x;
    this.y = b.y;
  }

  /** What is there to be afraid of: a taut line close by, a shock, one of the others going, and her when she means it. */
  private feel(b: Brood, now: Senses): void {
    const line = now.taut > 0.2 ? clamp01(now.taut / LINE.TAUT) * clamp01(1 - (now.toLine(b.x, b.y) - 0.6) / 2.4) : 0;
    const her = now.menace * clamp01(1 - now.toHer(b.x, b.y) / 7) * 0.6;
    const fear = Math.max(line * 0.85, her, now.frightAt(b.x, b.y), now.jolt * 0.8);
    // Quick to start, slow to be talked down.
    if (fear > this.fear) this.fear += (fear - this.fear) * damp(26, now.dt);
    else this.fear = approach(this.fear, fear, now.dt * 0.9);
  }

  private hang(b: Brood, now: Senses, near: number): void {
    const { dt } = now;
    if (dt <= 0) return;
    const vx = clamp((b.x - this.x) / dt, -12, 12);
    const lean = this.temper === "nosy" ? clamp((now.youX - b.x) * 0.1, -0.4, 0.4) * near : 0;
    const dance = this.temper === "dancer" ? Math.sin(now.stride * Math.PI * 2 + (b.sway > 3.1 ? Math.PI : 0)) * 0.34 : 0;
    const wind = now.floor === 7 ? Math.sin(this.clock * 1.1 + b.x * 0.3) * 0.16 : 0;
    // The rush of you going by, and whatever shook the building.
    const rush = clamp01(1 - now.toYou(b.x, b.y) / 5) * clamp(now.youVx * 0.05, -1, 1);
    this.swing.speed += now.jolt * (vary(this.id, 7) - 0.5) * 9 + rush * 22 * dt;
    this.swing.to((lean + (dance + wind) * now.sway - vx * 0.2) * (1 - this.fear * 0.5), dt, 6.78, 0.307);
    this.bob.speed -= now.jolt * 2.2;
    this.bob.to(0, dt, 11, 0.32);
    this.trail.to(-this.swing.speed * 0.05 - vx * 0.06, dt, 9.49, 0.448);
  }

  /** At you, mostly. Then anywhere else. */
  private look(b: Brood, now: Senses, other: Brood | null, near: number): void {
    this.glance -= now.dt;
    if (this.glance < 0) {
      const mood = Math.random();
      this.glance = 0.5 + Math.random() * 1.7;
      const shy = this.temper === "shy" ? 0.4 : 0.75;
      if (near > 0 && mood < shy) this.glanceX = this.glanceY = 0;
      else if (other && mood < 0.9) this.face(other.x - b.x, other.y - b.y);
      else this.face(Math.random() - 0.5, Math.random() - 0.7);
    }
    let gx = this.glanceX;
    let gy = this.glanceY;
    if (this.fear > 0.35 || (gx === 0 && gy === 0)) {
      gx = now.youX - b.x;
      gy = now.youY - b.y;
      const d = distance(gx, gy) || 1;
      gx /= d;
      gy /= d;
    }
    const k = damp(16, now.dt);
    this.gazeX += (gx - this.gazeX) * k;
    this.gazeY += (gy - this.gazeY) * k;
  }
  private face(dx: number, dy: number): void {
    const d = distance(dx, dy) || 1;
    this.glanceX = dx / d;
    this.glanceY = dy / d;
  }

  private act(now: Senses, near: number): void {
    const { dt } = now;
    const { temper } = this;
    const calm = 1 - clamp01(this.fear * 2);
    const to = (v: number, want: number, rate: number): number => v + (want - v) * damp(rate, dt);
    this.reach = to(this.reach, temper === "nosy" ? ease(near * 1.4) * calm : 0, 5);
    // It has to look sometimes.
    const peep = Math.sin(this.clock * 1.3) > 0.72 ? 0.35 : 1;
    this.hide = to(this.hide, temper === "shy" ? Math.max(ease(near * 1.6) * calm * peep, this.fear) : 0, 9);
    this.pose = to(this.pose, temper === "mimic" ? Math.max(now.menace, ease((near - 0.25) * 2) * (Math.sin(this.clock * 0.9) > -0.3 ? 1 : 0.2)) * calm : 0, 8);
    const woken = near > 0.55 || this.fear > 0.2;
    this.doze = temper === "sleeper" ? (woken ? to(this.doze, 0, 14) : approach(this.doze, 1, dt * 0.35)) : 0;
    if (temper === "climber") this.climb(calm, dt);
  }

  /** Up, please. Up. Up. Oh. */
  private ask(b: Brood, now: Senses, near: number): void {
    const { up } = this;
    up.update(now.dt, HOPEFUL.includes(this.temper) && this.climbing <= 0 && this.fear < 0.15 && near < 0.55 && now.herY > b.y + 1);
    this.asking += (up.part(0.35, 3.3, 0.4) - this.asking) * damp(this.fear > 0.15 ? 20 : 10, now.dt);
    this.arms += (up.part(0.55, 2.5, 0.35) - this.arms) * damp(this.fear > 0.15 ? 20 : 9, now.dt);
    if (up.t <= 0) return;
    if (up.hits(0, now.dt)) this.round = now.herX < b.x ? -1 : 1;
    // Three little jumps, as if that would do it.
    for (const at of JUMPS) if (up.hits(at, now.dt)) this.bob.speed += 2.1;
    if (up.hits(3, now.dt)) this.bob.speed -= 0.9;
    if (up.t < 2.7) this.face(now.herX - b.x, now.herY - b.y);
    else this.face(0, -1);
    this.glance = 0.4;
  }

  private climb(calm: number, dt: number): void {
    if (this.climbing <= 0) {
      if (this.up.t <= 0) this.nextClimb -= dt;
      if (this.nextClimb < 0) this.climbing = CLIMB;
    }
    let to = 0;
    if (this.climbing > 0) {
      this.climbing -= dt;
      const k = CLIMB - this.climbing;
      to = k < 1.5 ? (Math.floor(k / 0.5) + ease((k % 0.5) / 0.22)) / 3 : k < 2.6 ? 1 : 0;
      if (this.climbing <= 0) this.nextClimb = 2.5 + Math.random() * 4;
      if (calm < 0.5) this.climbing = 0;
    }
    const was = this.climbed;
    this.climbed += (to - this.climbed) * damp(to < this.climbed ? 20 : 26, dt);
    // The end of the slide: it stops, its body does not.
    if (was - this.climbed > 0.02 && this.climbed < 0.2) this.bob.speed -= 0.5;
  }

  private fidget(dt: number): void {
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.nextBlink = 1.2 + Math.random() * 4.5;
      this.blink = 1;
    }
    this.blink = Math.max(0, this.blink - dt * 7);
    this.nextTap -= dt;
    if (this.nextTap < 0) {
      this.nextTap = 0.7 + Math.random() * 2.6;
      this.foot = Math.floor(Math.random() * 8);
      this.tapping = 1;
    }
    // Lifted, and set down twice.
    this.tapping = Math.max(0, this.tapping - dt * 2.4);
    this.tap = this.tapping > 0 ? Math.abs(Math.sin(this.tapping * 6.283)) * (1 - this.doze) : 0;
  }
}
