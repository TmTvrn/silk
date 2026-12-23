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
import { BONE, PALE } from "../palette.ts";

/** Above the top of the tallest window. */
const TOP = 31;
const STEP = 0.85;
const PITCH = 0.62;
const KNOT = 5.2;
const R = 0.115;
const GROOVE: Rgb = [0.2, 0.165, 0.145];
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

  draw(s: ShapeBatch, scroll: number): void {
    if (this.parted >= 0) {
      this.drawParted(s);
      return;
    }
    const h1 = TOP - this.y;
    const n = Math.ceil(h1 / STEP);
    if (n < 1) return;
    const r = R * (1 - 0.3 * this.slack);
    const body = mix3(BONE, PALE, 0.2 + 0.3 * this.load);
    const pts = Array.from({ length: n + 1 }, (_, i) => this.at((h1 * i) / n));
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i <= n; i++) {
        const p = pts[i - 1] as Point;
        const q = pts[i] as Point;
        if (pass === 0) s.line(p.x, p.y, q.x, q.y, r + 0.09, r + 0.09, [0.004, 0.005, 0.008], 0.5);
        else s.tube(p.x, p.y, q.x, q.y, r, r, body, 0.5, 0.35, 0.16 + 0.1 * this.load);
      }
    }
    // Two plies, laid round each other.
    const base = this.y + scroll;
    for (let k = Math.ceil((base + 0.12) / PITCH); k * PITCH < base + h1; k++) {
      const c = this.at(k * PITCH - base);
      s.line(c.x - r * 0.92, c.y - 0.15, c.x + r * 0.92, c.y + 0.15, 0.028, 0.028, GROOVE, 0.85);
    }
    // Where it has frayed and she has tied it off.
    for (let k = Math.floor(base / KNOT); k * KNOT < base + h1; k++) {
      const h = (k + hash(k * 127.1 + 3.7) * 0.6) * KNOT - base;
      if (h < 0.05 || h > h1) continue;
      const c = this.at(h);
      s.limb(c.x, c.y - 0.13, c.x, c.y + 0.13, r + 0.1, r + 0.07, body, 0.7, 0.3, 0.2);
      // One loose end, stirring.
      const o = hash(k * 3 * 127.1 + 3.7) > 0.5 ? 1 : -1;
      const w = Math.sin(this.t * 2.6 + k * 2) * 0.1;
      s.line(c.x + o * r, c.y + 0.05, c.x + o * 0.38, c.y - 0.06 + w, 0.03, 0.024, BONE, 0.85);
      s.line(c.x + o * 0.38, c.y - 0.06 + w, c.x + o * 0.5, c.y - 0.42 + w * 2, 0.024, 0.008, BONE, 0.85);
    }
  }

  private drawParted(s: ShapeBatch): void {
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
        s.limb(px, py, x, y, R * 0.8, R * 0.8, BONE, 0.5, 0.3, 0.15);
        px = x;
        py = y;
      }
    }
    for (let i = 1; i < this.tail.length; i++) {
      const p = this.tail[i - 1] as Bead;
      const q = this.tail[i] as Bead;
      const r = R * (1 - (i / TAIL) * 0.55);
      s.limb(p.x, p.y, q.x, q.y, r, r * 0.95, BONE, 0.5, 0.3, 0.12);
    }
  }
}
