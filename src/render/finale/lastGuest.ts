/**
 * The gentleman with the suitcase, who has got as far as the roof. He takes his
 * hat off to her. Then, if you let go: he is a beetle, and has had wings all
 * along, and it has been so long that he had forgotten. If you do not, he puts
 * his hat back on, and goes in again.
 */
import { clamp01, ease } from "../../shared/math.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { Traveller } from "../tenants/traveller/traveller.ts";
import { Watch } from "../tenants/watch.ts";

/** The door he comes out of, in the pier at the end of the beam, and where he stops along it. */
export const DOOR = 11;
const OUT = DOOR + 0.5;
const SPOT = 7;
/** How far the top of the beam is above the middle of it. */
export const TOP = 0.32;

const IRON: Rgb = [0.075, 0.085, 0.1];
const INSIDE: Rgb = [0.008, 0.009, 0.014];

/** Seconds of morning: his hat goes back on; he lifts it to you; he tries his wings; he tries them again. */
const HAT_ON = 1.5;
const GREETS = 2.9;
const TRIES = 4.9;
const HOP = 5.5;
const GOES = 7.1;

/** The way out, once he is off the beam: seconds, along, and up from it. Down first. He is not built for this. */
const WAY = [[0, SPOT, 0], [0.45, 6.9, 0.7], [1.1, 6.1, -0.9], [2.1, 4.4, -3.3], [3, 4, -2.7], [4.1, 3.9, -2.2], [5.2, 2.3, 0.2], [6.3, 0.5, 4.2], [7.2, 0, 9]] as const;
/** On which he passes you, and has a hand free. */
const PASSES = [2.4, 4] as const;

export class LastGuest {
  /** He is on the stage, and only his door is drawn. */
  modelled = false;
  readonly me = new Traveller(OUT, 0, -1);
  readonly watch = new Watch();
  /** How far his wing-cases are up, and how hard he is trying. */
  open = 0;
  beat = 0;
  /** Off the end of the beam, or out through the roof. */
  private gone = false;

  reset(): void {
    Object.assign(this.me, { x: OUT, y: 0, dir: -1, hat: 0, bare: 0, back: 0, air: 0, laid: 0, luggage: true });
    this.open = this.beat = 0;
    this.gone = false;
  }

  /** `kept` counts from when you did not let go, and `morning` from when you had; both are 0 until then. */
  update(kept: number, morning: number, calm: number, dt: number): void {
    const { me, watch } = this;
    watch.time += dt;
    watch.calm = calm;
    if (this.gone) return;
    let moving = false;
    if (morning > 0) this.leave(morning, dt);
    else if (kept > 3.4) {
      me.bare *= Math.exp(-4 * dt);
      // One look back at it from the end of the beam.
      const looks = kept > 6.2 && kept < 7.6;
      if (kept > 4.8 && !looks) moving = !me.walkTo(OUT, 1.5, dt);
      me.back = looks ? 1 : 0;
      this.gone = me.x >= OUT;
    } else {
      moving = !me.walkTo(SPOT, 2.6, dt);
      if (!moving) me.bare += (1 - me.bare) * (1 - Math.exp(-5 * dt));
    }
    me.settle(dt, moving);
  }

  private leave(t: number, dt: number): void {
    const { me } = this;
    const greets = t > GREETS && t < GREETS + 1.4;
    const u = t - GOES;
    const passing = u > PASSES[0] && u < PASSES[1];
    if (t > HAT_ON) me.bare *= Math.exp(-5 * dt);
    me.hold({ hat: greets || passing ? 1 : 0 }, dt);
    // The first go is very short; then a look round, to see whether anybody saw.
    const trying = (t > TRIES && t < HOP + 0.45) || t > GOES - 0.55;
    me.back = t > HOP + 0.55 && t < GOES - 0.6 ? 1 : 0;
    this.open += ((trying ? 1 : 0) - this.open) * (1 - Math.exp(-(trying ? 9 : 14) * dt));
    this.beat += dt * 34 * this.open;
    const hop = clamp01((t - HOP) / 0.42);
    me.y = 0.7 * 4 * hop * (1 - hop);
    me.air = u > 0 ? ease(u * 3) : hop > 0 && hop < 1 ? 1 : 0;
    if (u <= 0) return;
    const was = me.x;
    [me.x, me.y] = along(u);
    me.y += Math.sin(u * 8.5) * 0.09 * this.watch.calm;
    // Nose down when he is falling with style, and up when he remembers to climb.
    const lean = -(me.x - was) / Math.max(dt, 1e-3);
    me.laid += (Math.min(0.55, lean * 0.13) - me.laid) * (1 - Math.exp(-5 * dt));
    this.gone = u > (WAY[WAY.length - 1] as (typeof WAY)[number])[0];
  }

  /** How far out of the dark he is, 0 to 1. */
  get lit(): number {
    return this.gone ? 0 : clamp01((OUT - this.me.x) / 0.9);
  }
  /** `beam` is the height of the one he stands on. */
  draw(s: ShapeBatch, beam: number, painted: boolean): void {
    const { me, open, watch } = this;
    const was = s.offsetY;
    s.offsetY = was + beam + TOP;
    if (!painted) drawDoor(s);
    if (!this.modelled && !this.gone && me.x < OUT) {
      if (open > 0.02) drawWings(s, watch, me, open, this.beat);
      // It is dark in there, and he is a dark man.
      me.draw(s, watch, this.lit);
    }
    s.offsetY = was;
  }
}

/** For whoever used to oil the wheels: a hole with an iron lip, and a sill that is worn on one side. */
function drawDoor(s: ShapeBatch): void {
  s.limb(DOOR, 0.95, DOOR, 2.35, 1.13, 1.13, IRON, 0.9, 0.5);
  s.limb(DOOR, 0.92, DOOR, 2.33, 0.97, 0.97, INSIDE, 0, 0);
  s.limb(DOOR - 1, 0.02, DOOR + 1.2, -0.03, 0.12, 0.09, IRON, 1.1, 0.5);
}

/** Two hard cases, lifted out of the way; and under them the wings themselves, going too fast to see. */
function drawWings(s: ShapeBatch, w: Watch, me: Traveller, open: number, beat: number): void {
  const k = me.size;
  const [c, n] = [Math.cos(me.laid), Math.sin(me.laid)];
  const line = (u0: number, v0: number, u1: number, v1: number, r0: number, r1: number, cased: boolean, alpha: number): void =>
    s.limb(me.x + (u0 * c - v0 * n) * k, me.y + (u0 * n + v0 * c) * k, me.x + (u1 * c - v1 * n) * k, me.y + (u1 * n + v1 * c) * k, r0 * k, r1 * k, cased ? w.ink : w.silk, cased ? 1.2 : 0.3, cased ? 0.7 : 0.1, 0, alpha);
  const back = me.dir < 0 ? 1 : -1;
  for (const o of [0, 1]) {
    // Where it is, where it was, and where it was before that.
    for (let i = 0; i < 4; i++) {
      const a = 0.35 + o * 0.25 + Math.sin(beat - i * 0.7 + o) * 0.75;
      const len = (1.35 - o * 0.2) * open;
      line(back * 0.14, 1.05, back * (0.14 + Math.cos(a) * len), 1.05 + Math.sin(a) * len, 0.04, 0.19, false, (0.34 - i * 0.07) * open);
    }
    const lift = (0.75 + o * 0.35) * open;
    line(back * 0.1, 1.12, back * (0.1 + Math.sin(lift) * 0.72), 1.12 - Math.cos(lift + open * 1.25) * 0.72, 0.13, 0.2, true, 1);
  }
}

/** Where he is on the way out, smoothly from one mark to the next. */
function along(t: number): [number, number] {
  let i = 1;
  while (i < WAY.length - 1 && t > (WAY[i] as (typeof WAY)[number])[0]) i++;
  const at = (j: number): readonly number[] => WAY[Math.max(0, Math.min(WAY.length - 1, j))] as readonly number[];
  const [p, a, b, q] = [at(i - 2), at(i - 1), at(i), at(i + 1)] as const;
  const [ta, tb] = [a[0] as number, b[0] as number];
  const h = tb - ta;
  const k = clamp01((t - ta) / h);
  const [k2, k3] = [k * k, k * k * k];
  const one = (n: 1 | 2): number => {
    const v = (m: readonly number[]): number => m[n] as number;
    const slope = (m: readonly number[], o: readonly number[]): number => (v(o) - v(m)) / ((o[0] as number) - (m[0] as number) || 1);
    return (2 * k3 - 3 * k2 + 1) * v(a) + (k3 - 2 * k2 + k) * h * slope(p, b) + (3 * k2 - 2 * k3) * v(b) + (k3 - k2) * h * slope(a, q);
  };
  return [one(1), one(2)];
}
