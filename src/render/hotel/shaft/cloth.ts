/**
 * What the Loom is for. While she works it hangs behind her, most of a moth: a
 * row goes in at every beat, whether or not you are in the way. Three of the
 * others are woven into it, one for each eye of the wings and one for the head;
 * and where one has come off it there is only the place.
 */
import type { Job } from "../../../shared/job.ts";
import { runJob } from "../../../shared/job.ts";
import { clamp01, damp, ease } from "../../../shared/math.ts";
import type { Sim } from "../../../sim/sim.ts";
import { LOOMING, WEAVER } from "../../../sim/tuning.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { Compositor, Layer } from "../../engine/compositor.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Relief } from "../../engine/relief.ts";
import { GOLD } from "../../palette.ts";
import { ring } from "../life/life.ts";
import { bake } from "../paint/bake.ts";
import { Pad } from "../paint/pad.ts";
import { LINEN, SHELL, SILK, SLATE, SOOT } from "../paint/pigments.ts";

const FLOOR = 7;
/** Its size, where its top is over the middle of the picture, and the height at which the moth's body goes. */
const [WIDE, TALL, TOP, BODY] = [17.6, 17, 16.6, 5.4];
/** How far down it is when you come, and how far it can get. The last row is always the next one. */
const [WOVEN, LAST] = [3.6, -0.2];
/** How long it takes to let it down behind her, and how much of the air there is in front of it. */
const COMES = 2.2;
const AIR = 0.24;
/** The places of the three. */
const EYE_Y = WEAVER.HOME_Y + 3;
const WOOD: Rgb = [0.1, 0.078, 0.07];
const PIN: Rgb = [0.24, 0.22, 0.22];
const YARN: Rgb = [0.4, 0.375, 0.35];
const WRAP: Rgb = [0.52, 0.47, 0.41];
const FACE: Rgb = [0.9, 0.78, 0.62];
const BLUSH: Rgb = [0.95, 0.5, 0.36];
const SHINE: Rgb = [0.95, 0.93, 0.88];
const HOOD: Rgb = [0.09, 0.066, 0.056];
const HOLE: Rgb = [0.012, 0.01, 0.016];

/** How far out a wing goes `v` over the body, and where it begins: null where there is none of it. */
function wing(v: number): readonly [number, number] | null {
  if (v > 0.2) {
    const k = (v - 0.2) / 8.6;
    return k > 1 ? null : [Math.max(0.5, (k - 0.35) * 5.2), 8.3 * Math.pow(Math.sin(Math.min(1, 0.32 + k * 0.72) * Math.PI * 0.5), 0.8) * (k > 0.86 ? 1 - (k - 0.86) * 1.6 : 1)];
  }
  const k = (0.2 - v) / 5.6;
  return k > 1 ? null : [0.5 + k * 1.3, 6.7 * Math.sqrt(1 - Math.pow((k - 0.24) / 0.76, 2))];
}

/** All of it, though nobody will ever see that: how much there is so far is a matter of where it is cut off. */
function* paintCloth(px: number): Job<Relief> {
  const p = new Pad(WIDE, TALL, px, 707, { h: 0.45, a: 0.25, e: 0, t: SLATE }, true);
  const cx = WIDE / 2;
  const step = 0.17;
  for (let r = 0; r * step < TALL; r++) {
    const y = r * step;
    const v = TOP - y - BODY;
    p.rect(0, y, WIDE, step * 0.55, { h: 0.7, a: 0.29 + 0.02 * (r % 3) }, 0.85);
    // The border: a tooth, and a stripe, and a tooth.
    for (const s of [-1, 1]) {
      p.rect(cx + s * (cx - 0.3) - 0.16, y, 0.32, step * 0.7, { h: 0.8, a: 0.36, t: SHELL });
      if (r % 6 < 3) p.rect(cx + s * (cx - 0.75) - 0.1, y, 0.2, step * 0.7, { h: 0.8, a: 0.44, t: SILK });
    }
    const reach = wing(v);
    if (reach) {
      const [inn, out] = reach;
      for (const s of [-1, 1]) {
        let from = inn;
        let was = -1;
        const pick = (to: number): void => {
          if (was >= 0 && to > from) p.line([[cx + s * from, y + step * 0.4], [cx + s * to, y + step * 0.4]], step * 0.8, { h: 0.86, a: was, t: was > 0.5 ? SILK : was < 0.3 ? SOOT : SHELL });
          from = to;
        };
        for (let x = inn; x <= out; x += 0.14) {
          const eye = Math.hypot(x - 6, (v + BODY - EYE_Y) * 0.8);
          const low = Math.hypot(x - 3.6, v + 2.5);
          const hem = out - x;
          const vein = Math.abs(((Math.atan2(v + 1.5, x) * 7.3) % 1) - 0.5) < 0.06;
          const tone = eye < 1.55 ? 0.2 : eye < 1.95 ? 0.6 : eye < 2.3 ? 0.24 : low < 0.55 ? 0.22 : low < 0.95 ? 0.56 : hem < 0.3 ? 0.58 : hem < 0.75 ? 0.25 : hem < 0.95 ? 0.52 : vein ? 0.34 : 0.47 + 0.05 * Math.sin(v * 2.1);
          if (tone === was) continue;
          pick(x);
          was = tone;
        }
        pick(out);
      }
    }
    if (r % 12 === 11) yield;
  }
  // Warp, over and under.
  for (let x = 0.06; x < WIDE; x += 0.12) p.line([[x, 0], [x, TALL]], 0.026, { h: 0.25, a: 0.16 }, 0.32, false);
  p.fade("C", 0, 0, WIDE, 2, 0, 0.5, 0);
  p.oval(cx, TOP - BODY - 0.2, 0.1, 0.1, { a: 0.3, t: LINEN });
  yield;
  return yield* bake(p, 10);
}

export class GreatCloth {
  private readonly compositor: Compositor;
  private readonly texels: number;
  private job: Job<Layer> | null = null;
  private layer: Layer | null = null;
  /** How far it has been let down, 0 to 1; how far down it is woven; and how much of the shaft has gone by since she left it. */
  private there = 0;
  private fell = WOVEN;
  private left = 0;
  private wasAt = 0;
  private beats = 0;
  /** Seconds since the last beat, and whether that was a long one. */
  private since = 9;
  private long = false;
  private dropped = 0;
  /** How far the next of them has worked loose: all the way, and one good throw would do it. */
  private loose = 0;

  constructor(compositor: Compositor, quality: number) {
    this.compositor = compositor;
    this.texels = Math.round(28 * quality);
  }

  clear(): void {
    this.there = this.left = this.beats = this.dropped = this.loose = 0;
    this.fell = WOVEN;
    this.since = 9;
  }

  private *make(): Job<Layer> {
    return yield* this.compositor.upload(yield* paintCloth(this.texels));
  }

  update(sim: Sim, dt: number): void {
    if (sim.floor < FLOOR || (sim.floor > FLOOR && this.left > 40)) {
      if (this.layer) this.compositor.release(this.layer);
      this.layer = this.job = null;
      if (this.there > 0) this.clear();
      return;
    }
    // A little at a time, on the way up to it.
    if (!this.layer && sim.floor === FLOOR) {
      const until = performance.now() + 1.5;
      const job = (this.job ??= this.make());
      do {
        const r = job.next();
        if (!r.done) continue;
        this.layer = r.value;
        this.job = null;
        break;
      } while (performance.now() < until);
    }
    const { last, phase, scroll } = sim;
    this.since += dt;
    const ready = phase === "duel" && sim.floor === FLOOR && last.falling === null && sim.weaver.mode !== "stills" && last.beat >= last.loose;
    this.loose += ((ready ? 1 : 0) - this.loose) * damp(ready ? 2.4 : 9, dt);
    if (phase === "duel" && sim.floor === FLOOR) {
      this.there = Math.min(1, this.there + dt / COMES);
      this.dropped = last.dropped;
      if (last.beat !== this.beats) {
        this.beats = last.beat;
        this.since = 0;
        this.long = last.beat % LOOMING.BEATS.length === 1;
      }
      this.left = 0;
    } else if (this.there > 0) this.left += scroll - this.wasAt;
    this.wasAt = scroll;
    const to = LAST + (WOVEN - LAST) * Math.exp(-this.beats / 16);
    this.fell += (to - this.fell) * damp(5, dt);
  }

  draw(s: ShapeBatch, still: boolean): void {
    if (this.there <= 0) return;
    const { compositor: c } = this;
    const layer = (this.layer ??= runJob(this.job ?? this.make()));
    this.job = null;
    const down = (1 - ease(this.there)) * 19 - this.left;
    const fell = this.fell + down;
    const clip = [-WIDE / 2, WIDE / 2, -40, 40] as const;
    for (let i = 0; i <= 48; i++) {
      const x = -WIDE / 2 + 0.35 + (i * (WIDE - 0.7)) / 48;
      s.line(x, fell + 0.1, x, fell - 9, 0.022, 0.022, YARN, 0.5, 0, 0);
    }
    c.alive(s, AIR, clip);
    c.piece(layer, { x: 0, y: TOP - TALL / 2 + down, bump: 2.6, fog: AIR, light: 0.95, lamps: 0.3, clip: [-WIDE / 2, WIDE / 2, fell, 40] });
    LOOMING.FROM.forEach((x, i) => {
      if (i < this.dropped) this.drawPlace(s, x, EYE_Y + down);
      else this.drawOne(s, x, EYE_Y + down, i, c.now.time, still, i === this.dropped ? this.loose : 0);
    });
    this.drawBatten(s, fell);
    c.alive(s, AIR * 0.8, clip);
  }

  /** The bar that knocks each row home. The first of three it means. */
  private drawBatten(s: ShapeBatch, fell: number): void {
    const { since } = this;
    const hit = this.long ? 1.7 : 1;
    const away = since < 0.09 ? since / 0.09 : 1;
    const y = fell - 0.25 - 1.5 * hit * ease(clamp01((since - 0.12) / 0.8)) * away - ring(since, 30, 9) * 0.1 * hit;
    s.limb(-WIDE / 2, y, WIDE / 2, y, 0.17, 0.17, WOOD, 0.8, 0.5);
    for (let i = -11; i <= 11; i++) s.line(i * 0.74, y + 0.1, i * 0.74, y + 0.72, 0.03, 0.02, PIN, 0.8);
    // The newest row, before the dust is off it.
    if (since < 0.7) s.line(-WIDE / 2 + 0.2, fell + 0.05, WIDE / 2 - 0.2, fell + 0.05, 0.06, 0.06, [0.7, 0.64, 0.56], 0.75 * (1 - since / 0.7));
  }

  /** Bound in, up to the chin, and fast asleep: until the threads round it begin to give. */
  private drawOne(s: ShapeBatch, x0: number, y0: number, i: number, t: number, still: boolean, loose: number): void {
    const b = Math.sin(t * 1.2 + i * 2) * (still ? 0.006 : 0.022);
    // It has a wriggle, and a rest, and another. And at every beat everything jumps.
    const tries = loose * Math.max(0, Math.sin(t * 2.6)) * (still ? 0.3 : 1);
    const x = x0 + Math.sin(t * 17) * 0.09 * tries;
    const y = y0 - 0.12 * loose + ring(this.since, 26, 7) * 0.07;
    s.shade(x, y, 1.7, 0.5);
    // The first is behind her, and all there is to see of it is what comes round the sides.
    if (loose > 0.02) s.glow(x, y, i ? 2.6 : 5, GOLD, (i ? 0.34 : 0.42) * loose);
    for (const o of [-1, 1]) for (const v of [-0.7, -0.1, 0.5]) {
      // Threads go out from it into the rest: it is holding a good deal of this up.
      const gives = v < 0 ? loose : 0;
      s.line(x + o * 0.5, y + v, x0 + o * (1.5 - gives * 0.6), y0 + v * 1.7 - gives * 0.5, 0.03, 0.02, WRAP, 0.8);
    }
    s.wound(x, y + 0.4, x, y - 0.66, 0.64 + b, 0.4 + b, WRAP, 0.7, i * 1.3, 0.05 + 0.1 * loose, 9);
    const f = y + 0.36;
    s.ball(x, f + 0.03, 0.44, HOOD, 0.2, 0);
    s.ball(x, f, 0.37, FACE, 0.3, 0, 0.42 + 0.12 * loose);
    const wide = clamp01(loose * 2 - 0.6);
    for (const o of [-1, 1]) {
      s.ball(x + o * 0.235, f - 0.085, 0.085, BLUSH, 0, 0, 0.4, 0.6);
      const e = x + o * 0.135;
      if (wide > 0.2) {
        s.ball(e, f + 0.03, 0.05 + 0.035 * wide, HOLE, 0, 0);
        s.ball(e + 0.03, f + 0.065, 0.028, SHINE, 0, 0, 1);
        s.line(e - o * 0.05, f + 0.19, e + o * 0.07, f + 0.155, 0.02, 0.014, HOLE, 0.9);
      } else {
        s.line(e - 0.07, f + 0.055, e, f + 0.02, 0.024, 0.026, HOLE, 1);
        s.line(e, f + 0.02, e + 0.07, f + 0.055, 0.026, 0.024, HOLE, 1);
      }
    }
    s.ball(x, f - 0.13, 0.026 + 0.012 * wide, HOLE, 0, 0);
  }

  /** Where one was. The threads have not found out yet. */
  private drawPlace(s: ShapeBatch, x: number, y: number): void {
    s.limb(x, y + 0.45, x, y - 0.6, 0.66, 0.5, HOLE, 0.15, 0);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.2;
      const [c, n] = [Math.cos(a), Math.sin(a)];
      s.line(x + c * 0.8, y + n * 1.15, x + c * 0.42, y + n * 0.6 - 0.24, 0.032, 0.012, WRAP, 0.85);
    }
  }
}
