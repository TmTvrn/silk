/**
 * The line the Weaver hangs from. It is fixed to the building far above, so
 * everything on it (its twist, the knots where she has mended it) goes past with
 * the masonry and disappears on to the spool: that is what lifts her.
 */
import { damp, distance, hash } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Bead } from "../engine/verlet.ts";
import { beadAt, coast } from "../engine/verlet.ts";
import { BONE, NIB, PALE } from "../palette.ts";
import { HEMP } from "./cutRope.ts";

/** Above the top of the tallest window. */
const TOP = 31;
const STEP = 0.85;
/** Turns of its plies round each other in a unit of it. */
const TWIST = 3.1;
const KNOT = 5.2;
const R = 0.115;
/** The same, of the one the puppet has. */
const HERS = 0.19;
/** How far up it she is drawn with a pen. Past that it is only a line. */
const NEAR = 11;
const HISTORY = 96;
const TAIL = 16;
const LINK = 0.46;

interface Pinch {
  h: number;
  aside: number;
}

export class Dragline {
  /** 0 taut, 1 running loose off the spool. */
  slack = 0;
  /** How hard it is ringing. */
  ring = 0;
  /** Where each of her last feet has hold of it, and how far aside it draws it. */
  readonly pinches: readonly [Pinch, Pinch] = [{ h: 0, aside: 0 }, { h: 0, aside: 0 }];
  /** Where you are leaning on it, over her: it bends there, and swings from there. */
  pivot: { x: number; h: number } | null = null;
  /** Falling, what is left of it goes up instead of down. */
  streams = false;
  /** How much of it is left at each height above her: one where it is whole, none where it has gone (cutRope.ts). */
  wear: ((h: number) => number) | null = null;
  /** Seconds since it parted, or -1 while it holds. */
  parted = -1;
  private t = 0;
  private load = 0;
  private top = 0;
  private x = 0;
  private y = 8;
  private was = new Float32Array(HISTORY);
  private head = 0;
  private acc = 0;
  /** How long each piece is of what is left on her. */
  private link = LINK;
  private from: Point = { x: 0, y: 0 };
  private tail: Bead[] = [];

  place(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.top = x * 0.5;
    this.was.fill(x);
  }

  /** It lets go of her, and leaves her this much of it. */
  part(long = TAIL * LINK): void {
    if (this.parted >= 0) return;
    this.link = Math.max(0.06, long / TAIL);
    this.tail = Array.from({ length: TAIL }, (_, i) => {
      const { x, y } = this.at(i * this.link);
      return beadAt(x, y);
    });
    this.from = this.at(TAIL * this.link);
    this.parted = 0;
  }
  /** A new one, or the same one mended. Nobody sees her do it. */
  tie(): void {
    if (this.parted < 0) return;
    this.parted = -1;
    this.place(this.x, this.y);
  }

  update(dt: number, tip: Point, load: number): void {
    this.t += dt;
    this.x = tip.x;
    this.y = tip.y;
    this.load += (load - this.load) * damp(8, dt);
    this.top += (tip.x * 0.45 - this.top) * damp(0.7, dt);
    this.ring *= Math.exp(-3.4 * dt);
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= 1 / 120) {
      this.acc -= 1 / 120;
      this.head = (this.head + 1) % HISTORY;
      this.was[this.head] = tip.x;
      if (this.parted >= 0) this.stepTail(tip);
    }
    if (this.parted >= 0) this.parted += dt;
  }

  private stepTail(tip: Point): void {
    this.tail.forEach((b, i) => {
      if (this.streams) b.px -= Math.sin(this.t * 13 - i * 0.7) * 0.004;
      coast(b, this.streams ? 0.95 : 0.985, (this.streams ? -60 : 30) / 14400);
    });
    for (let k = 0; k < 8; k++) {
      const a = this.tail[0] as Bead;
      a.x = tip.x;
      a.y = tip.y;
      for (let i = 1; i < TAIL; i++) {
        const p = this.tail[i - 1] as Bead;
        const q = this.tail[i] as Bead;
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const d = distance(dx, dy) || 1e-3;
        const e = (d - this.link) / d;
        const mine = i === 1 ? 1 : 0.5;
        q.x -= dx * e * mine;
        q.y -= dy * e * mine;
        if (i > 1) {
          p.x += dx * e * 0.5;
          p.y += dy * e * 0.5;
        }
      }
    }
  }

  /** The line at this height above her spinnerets. */
  at(h: number): Point {
    const up = Math.max(0, h);
    // A sideways move runs up it as a bow, not all at once.
    const ago = Math.min(HISTORY - 1, Math.round((up / 46) * 120));
    const old = this.was[(this.head - ago + HISTORY * 2) % HISTORY] as number;
    const free = up / (up + 2.2);
    const bow = (old - this.x) * free * Math.exp(-up / 12);
    const hum = Math.sin(up * 1.9) * Math.sin(this.t * 95) * 0.022 * this.load;
    const ring = Math.sin(up * 0.72) * Math.sin(this.t * 47) * 0.62 * this.ring * free;
    const s = this.slack;
    const loose = s > 0.01 ? (Math.sin(up * 0.62 + this.t * 11) * 1.45 + Math.sin(up * 1.45 - this.t * 17) * 0.55) * s * free : 0;
    let held = 0;
    for (const p of this.pinches) if (p.aside !== 0) held += p.aside * free * Math.exp(-Math.abs(up - p.h) * 1.1);
    if (this.pivot) return { x: this.bent(up, this.pivot) + hum + ring + held, y: this.y + h };
    return { x: this.x + (this.top - this.x) * (up / 48) + bow + hum + ring + loose + held, y: this.y + h };
  }

  /** From her, by way of where you have it, to somewhere over the middle of the shaft. */
  private bent(up: number, { x, h }: { x: number; h: number }): number {
    const near = Math.max(1.6, h);
    const k = Math.min(1, up / near);
    return up < near ? this.x + (x - this.x) * k * (2 - k) : x * Math.exp((near - up) * 0.07);
  }

  /** `end` is where what is left of it leaves her, if that is not where it left the drawing. */
  draw(s: ShapeBatch, scroll: number, end: Point | null = null): void {
    if (this.parted >= 0) {
      this.drawParted(s, end ? end.x - this.x : 0, end ? end.y - this.y : 0, end ? HERS : R, !end);
      return;
    }
    const h1 = TOP - this.y;
    const n = Math.ceil(h1 / STEP);
    if (n < 1) return;
    const r = R * (1 - 0.3 * this.slack);
    const body = mix3(BONE, PALE, 0.2 + 0.3 * this.load);
    const pts = Array.from({ length: n + 1 }, (_, i) => this.at((h1 * i) / n));
    const base = this.y + scroll;
    // Only the drawing of her needs it whole, and has an edge of ink; the puppet has a rope of her own.
    for (let i = 1; i <= n; i++) {
      const p = pts[i - 1] as Point;
      const q = pts[i] as Point;
      if (this.wear && this.wear((h1 * (i - 0.5)) / n) < 0.5) continue;
      const k = Math.min(1, Math.max(0, (NEAR - (h1 * i) / n) / 4));
      s.line(p.x, p.y, q.x, q.y, r + 0.05, r + 0.05, NIB, 0.5 + 0.45 * k);
    }
    for (let i = 1; i <= n; i++) {
      const p = pts[i - 1] as Point;
      const q = pts[i] as Point;
      if (this.wear && this.wear((h1 * (i - 0.5)) / n) < 0.5) continue;
      s.cord(p.x, p.y, q.x, q.y, r, r, body, 1, 0, base + (h1 * (i - 1)) / n, TWIST);
    }
    // Where it has frayed and she has tied it off.
    for (let k = Math.floor(base / KNOT); k * KNOT < base + h1; k++) {
      const h = (k + hash(k * 127.1 + 3.7) * 0.6) * KNOT - base;
      if (h < 0.05 || h > h1 || (this.wear && this.wear(h) < 0.5)) continue;
      this.drawKnot(s, this.at(h), r, k, body);
    }
  }

  /** Three turns round it, pulled tight, and the end left. */
  private drawKnot(s: ShapeBatch, c: Point, r: number, k: number, body: Rgb): void {
    const o = hash(k * 3 * 127.1 + 3.7) > 0.5 ? 1 : -1;
    const w = Math.sin(this.t * 2.6 + k * 2) * 0.1;
    s.line(c.x + o * r, c.y + 0.05, c.x + o * 0.4, c.y - 0.06 + w, 0.071, 0.065, NIB, 1);
    s.line(c.x + o * 0.4, c.y - 0.06 + w, c.x + o * 0.52, c.y - 0.45 + w * 2, 0.065, 0.031, NIB, 1);
    s.cord(c.x + o * r, c.y + 0.05, c.x + o * 0.4, c.y - 0.06 + w, 0.042, 0.038, BONE, 1, 0, 0, 7);
    s.cord(c.x + o * 0.4, c.y - 0.06 + w, c.x + o * 0.5, c.y - 0.34 + w * 1.7, 0.038, 0.03, BONE, 1, 0, 0.3, 7);
    for (const f of [-0.1, 0, 0.1]) s.cord(c.x + o * 0.5, c.y - 0.34 + w * 1.7, c.x + o * 0.53 + f, c.y - 0.55 + w * 2, 0.018, 0.007, BONE, 1, 0, 0, 0, 0.5);
    for (const i of [-1, 0, 1]) {
      const wide = r + (i ? 0.05 : 0.1);
      const y = c.y + i * 0.135;
      s.line(c.x - wide, y - 0.05, c.x + wide, y + 0.05, 0.105, 0.095, NIB, 1);
      s.cord(c.x - wide, y - 0.05, c.x + wide, y + 0.05, 0.075, 0.068, body, 1, 0, i, 6);
    }
  }

  /** `inked` when it is the drawing's; the puppet's is thicker, and older. */
  private drawParted(s: ShapeBatch, dx: number, dy: number, thick: number, inked: boolean): void {
    // The rest of it goes back up the shaft like something let go of.
    const t = this.parted;
    const colour = inked ? BONE : HEMP;
    const y0 = this.from.y + dy + t * 9 + t * t * 34;
    if (y0 < TOP) {
      const r = thick * 0.94;
      const x0 = this.from.x + dx;
      let px = x0;
      let py = y0;
      let far = 0;
      for (let i = 1; i <= 18; i++) {
        const u = i / 18;
        const x = x0 + Math.sin(u * 9 + t * 22) * 1.5 * (1 - u) * Math.min(1, t * 6);
        const y = y0 + (TOP - y0) * u;
        if (inked) s.line(px, py, x, y, r + 0.05, r + 0.05, NIB, 0.6);
        s.cord(px, py, x, y, r, r, colour, 1, 0, far, inked ? TWIST : 3);
        far += distance(x - px, y - py);
        px = x;
        py = y;
      }
      this.fray(s, x0, y0, -1);
    }
    for (const ink of inked ? [true, false] : [false]) {
      for (let i = 1; i < this.tail.length; i++) {
        const [p, q] = [this.tail[i - 1], this.tail[i]].map((b) => ({ x: (b as Bead).x + dx, y: (b as Bead).y + dy })) as [Point, Point];
        const r = thick * (1 - (i / TAIL) * 0.4);
        if (ink) s.line(p.x, p.y, q.x, q.y, r + 0.05, r + 0.045, NIB, 0.95);
        else s.cord(p.x, p.y, q.x, q.y, r, r * 0.97, colour, 1, 0, i * this.link, inked ? TWIST : 3, 1 + i / TAIL);
      }
    }
    const [p, q] = this.tail.slice(-2) as [Bead, Bead];
    this.fray(s, q.x + dx, q.y + dy, q.y > p.y ? 1 : -1);
  }

  /** Where it broke, every ply of it has gone its own way. */
  private fray(s: ShapeBatch, x: number, y: number, up: number): void {
    for (let i = -3; i <= 3; i++) {
      const long = 0.5 + 0.12 * Math.sin(i * 4.3);
      const a = i * 0.24 + 0.1 * Math.sin(this.t * 3 + i);
      s.cord(x, y, x + Math.sin(a) * long, y + Math.cos(a) * long * up, 0.032, 0.008, BONE, 1, 0, 0, 7, 1.2);
    }
  }
}
