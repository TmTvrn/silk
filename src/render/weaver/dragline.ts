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

/** Above the top of the tallest window. */
const TOP = 31;
const STEP = 0.85;
const PITCH = 0.62;
const KNOT = 5.2;
const R = 0.115;
const GROOVE: Rgb = [0.2, 0.165, 0.145];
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
  private from: Point = { x: 0, y: 0 };
  private tail: Bead[] = [];

  place(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.top = x * 0.5;
    this.was.fill(x);
  }

  /** It lets go of her. */
  part(): void {
    if (this.parted >= 0) return;
    this.tail = Array.from({ length: TAIL }, (_, i) => {
      const { x, y } = this.at(i * LINK);
      return beadAt(x, y);
    });
    this.from = this.at(TAIL * LINK);
    this.parted = 0;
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
    for (const b of this.tail) coast(b, 0.985, 30 / 14400);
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
        const e = (d - LINK) / d;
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
    return { x: this.x + (this.top - this.x) * (up / 48) + bow + hum + ring + loose + held, y: this.y + h };
  }

  /** `end` is where what is left of it leaves her, if that is not where it left the drawing. */
  draw(s: ShapeBatch, scroll: number, end: Point | null = null): void {
    if (this.parted >= 0) {
      this.drawParted(s, end ? end.x - this.x : 0, end ? end.y - this.y : 0);
      return;
    }
    const h1 = TOP - this.y;
    const n = Math.ceil(h1 / STEP);
    if (n < 1) return;
    const r = R * (1 - 0.3 * this.slack);
    const body = mix3(BONE, PALE, 0.2 + 0.3 * this.load);
    const pts = Array.from({ length: n + 1 }, (_, i) => this.at((h1 * i) / n));
    const near = (h: number): number => Math.min(1, Math.max(0, (NEAR - h) / 4));
    const base = this.y + scroll;
    for (let i = 1; i <= n; i++) {
      const p = pts[i - 1] as Point;
      const q = pts[i] as Point;
      const k = near((h1 * i) / n);
      if (k < 1) s.line(p.x, p.y, q.x, q.y, r + 0.09, r + 0.09, NIB, 0.5 * (1 - k));
      if (k > 0) s.line(p.x, p.y, q.x, q.y, r + 0.05, r + 0.05, NIB, 0.95 * k);
    }
    for (let i = 1; i <= n; i++) {
      const p = pts[i - 1] as Point;
      const q = pts[i] as Point;
      s.tube(p.x, p.y, q.x, q.y, r, r, body, 0.1, 0.05, 0.22 + 0.1 * this.load);
    }
    // Two plies, laid round each other: a stroke for each turn, and close to her the bulge of it breaks the outline.
    for (let k = Math.ceil((base + 0.12) / PITCH); k * PITCH < base + h1; k++) {
      const h = k * PITCH - base;
      const c = this.at(h);
      const pen = near(h);
      const own = hash(k * 91.7 + 1.3);
      const ink = mix3(GROOVE, NIB, pen);
      s.line(c.x - r * 1.1, c.y - 0.19, c.x, c.y + 0.01, 0.024 + 0.02 * own * pen, 0.036, ink, 0.9);
      s.line(c.x, c.y + 0.01, c.x + r * 1.1, c.y + 0.13, 0.036, 0.024 + 0.03 * pen, ink, 0.9);
      if (pen <= 0) continue;
      // A fibre along the shaded side of it, not on every turn.
      if (own > 0.35) s.line(c.x + r * 0.45, c.y - 0.16, c.x + r * 0.62, c.y - 0.42, 0.018, 0.006, NIB, 0.7 * pen);
      if (own > 0.72) s.line(c.x - r, c.y - 0.05, c.x - r - 0.13, c.y - 0.24, 0.02, 0.006, BONE, 0.85 * pen);
    }
    // Where it has frayed and she has tied it off.
    for (let k = Math.floor(base / KNOT); k * KNOT < base + h1; k++) {
      const h = (k + hash(k * 127.1 + 3.7) * 0.6) * KNOT - base;
      if (h < 0.05 || h > h1) continue;
      this.drawKnot(s, this.at(h), r, k, body);
    }
  }

  /** Three turns round it, pulled tight, and the end left. */
  private drawKnot(s: ShapeBatch, c: Point, r: number, k: number, body: Rgb): void {
    const o = hash(k * 3 * 127.1 + 3.7) > 0.5 ? 1 : -1;
    const w = Math.sin(this.t * 2.6 + k * 2) * 0.1;
    for (const ink of [0.035, 0]) {
      const colour = ink ? NIB : BONE;
      s.line(c.x + o * r, c.y + 0.05, c.x + o * 0.4, c.y - 0.06 + w, 0.036 + ink, 0.03 + ink, colour, 1);
      s.line(c.x + o * 0.4, c.y - 0.06 + w, c.x + o * 0.52, c.y - 0.45 + w * 2, 0.03 + ink, 0.01 + ink * 0.6, colour, 1);
    }
    for (const i of [-1, 0, 1]) {
      const wide = r + (i ? 0.05 : 0.1);
      const y = c.y + i * 0.135;
      s.line(c.x - wide, y - 0.05, c.x + wide, y + 0.05, 0.105, 0.095, NIB, 1);
      s.limb(c.x - wide, y - 0.05, c.x + wide, y + 0.05, 0.07, 0.06, body, 0.1, 0, 0.22);
    }
  }

  private drawParted(s: ShapeBatch, dx: number, dy: number): void {
    // The rest of it goes back up the shaft like something let go of.
    const t = this.parted;
    const y0 = this.from.y + t * 9 + t * t * 34;
    if (y0 < TOP) {
      let px = this.from.x;
      let py = y0;
      for (let i = 1; i <= 18; i++) {
        const u = i / 18;
        const x = this.from.x + Math.sin(u * 9 + t * 22) * 1.5 * (1 - u) * Math.min(1, t * 6);
        const y = y0 + (TOP - y0) * u;
        s.line(px, py, x, y, R * 0.8 + 0.05, R * 0.8 + 0.05, NIB, 0.6);
        s.limb(px, py, x, y, R * 0.8, R * 0.8, BONE, 0.1, 0.05, 0.2);
        px = x;
        py = y;
      }
    }
    for (const ink of [true, false]) {
      for (let i = 1; i < this.tail.length; i++) {
        const [p, q] = [this.tail[i - 1], this.tail[i]].map((b) => ({ x: (b as Bead).x + dx, y: (b as Bead).y + dy })) as [Point, Point];
        const r = R * (1 - (i / TAIL) * 0.55);
        if (ink) s.line(p.x, p.y, q.x, q.y, r + 0.05, r + 0.045, NIB, 0.95);
        else {
          s.limb(p.x, p.y, q.x, q.y, r, r * 0.95, BONE, 0.1, 0.05, 0.18);
          s.line(p.x - r * 0.8, p.y - 0.08, p.x + r * 0.8, p.y + 0.08, 0.018, 0.026, NIB, 0.85);
        }
      }
    }
  }
}
