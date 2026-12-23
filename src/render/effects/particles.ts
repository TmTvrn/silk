/** Short-lived matter: sparks, silk, chitin, dust. Fast out and slow to settle, and none of it is round. Purely cosmetic. */
import { retain } from "../../shared/lists.ts";
import { distance } from "../../shared/math.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";

export type Matter = "spark" | "mote" | "shard" | "dust" | "silk" | "goo";

/** What a bit of matter is like. */
interface Nature {
  life: number;
  size: number;
  colour: Rgb;
  gravity?: number;
  drag?: number;
}
export interface Spray extends Nature {
  /** Half the angle of the fan, in radians; 3.1 is every way at once. */
  spread: number;
  speed: readonly [lo: number, hi: number];
}

interface Particle extends Required<Nature> {
  kind: Matter;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  angle: number;
  spin: number;
  /** Which way it was thrown. */
  hx: number;
  hy: number;
}

const MOST = 700;
const between = (lo: number, hi: number): number => lo + (hi - lo) * Math.random();

export class Particles {
  private items: Particle[] = [];

  clear(): void {
    this.items.length = 0;
  }

  add(kind: Matter, x: number, y: number, vx: number, vy: number, { life, size, colour, gravity = 0, drag = 1.5 }: Nature): void {
    if (this.items.length > MOST) this.items.shift();
    const v = distance(vx, vy);
    this.items.push({
      kind, x, y, vx, vy, age: 0, life, size, colour, gravity, drag, angle: between(0, 6.28), spin: between(-9, 9),
      hx: v > 0.01 ? vx / v : 0, hy: v > 0.01 ? vy / v : 1
    });
  }

  /** A fan of matter thrown along (dx, dy). */
  spray(kind: Matter, count: number, x: number, y: number, dx: number, dy: number, o: Spray): void {
    const base = Math.atan2(dy, dx);
    const { colour, gravity = -20, drag = 1.6 } = o;
    for (let i = 0; i < count; i++) {
      const a = base + between(-o.spread, o.spread);
      const v = between(o.speed[0], o.speed[1]);
      // Strung out along the way it is going, so that dust is never a ball.
      const ahead = kind === "dust" ? between(0, 0.09) * v : 0;
      this.add(kind, x + Math.cos(a) * ahead, y + Math.sin(a) * ahead, Math.cos(a) * v, Math.sin(a) * v, { life: o.life * between(0.5, 1.15), size: o.size * between(0.6, 1.3), colour, gravity, drag });
    }
  }

  update(dt: number, scrollSpeed: number): void {
    for (const p of this.items) {
      const slow = Math.exp(-p.drag * dt);
      p.age += dt;
      p.vx *= slow;
      p.vy = p.vy * slow + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += (p.vy - scrollSpeed * (p.kind === "dust" ? 0.8 : 0.35)) * dt;
      p.angle += p.spin * dt;
      // Light things do not fall straight.
      if (p.kind === "silk" || p.kind === "mote") p.x += Math.sin(p.age * 5 + p.spin) * 0.5 * dt;
      if (p.kind === "shard" && Math.abs(p.x) > ARENA.HALF_WIDTH) {
        p.x = Math.sign(p.x) * ARENA.HALF_WIDTH;
        p.vx *= -0.4;
      }
    }
    retain(this.items, (p) => p.age < p.life);
  }

  draw(s: ShapeBatch): void {
    for (const p of this.items) DRAW[p.kind](s, p, 1 - p.age / p.life);
  }
}

/** `u` is what is left of its life, 1 to 0. */
const DRAW: Readonly<Record<Matter, (s: ShapeBatch, p: Particle, u: number) => void>> = {
  spark(s, p, u) {
    const k = 0.028;
    s.line(p.x, p.y, p.x - p.vx * k, p.y - p.vy * k, p.size * u, p.size * 0.2 * u, p.colour, 1.5 * u * Math.min(1, distance(p.vx, p.vy) / 5), 0.9, 0.1);
  },
  mote(s, p, u) {
    // An ember, with only as much glow as it needs.
    const k = Math.min(1, u * 2.4) * Math.min(1, (1 - u) * 9);
    const wink = 0.75 + 0.25 * Math.sin(p.age * 7 + p.spin * 3);
    s.glow(p.x, p.y, p.size * (0.7 + 0.5 * u), p.colour, 0.3 * k * wink);
    s.ball(p.x, p.y, p.size * 0.17 * k, p.colour, 0, 0, 1.4 * wink);
  },
  dust(s, p, u) {
    // A wisp, drawn out the way it was thrown and curling over at the end of it.
    const old = 1 - u;
    const wide = p.size * (0.3 + 0.62 * Math.sqrt(old));
    const long = p.size * (0.5 + 1.1 * Math.min(1, old * 3)) + Math.min(1.6, distance(p.vx, p.vy) * 0.06);
    const curl = 0.55 * old * Math.sign(p.spin);
    const mx = p.x - p.hx * long * 0.5;
    const my = p.y - p.hy * long * 0.5;
    const faint = u * Math.min(1, old * 14) * 0.05;
    s.glowLine(p.x + p.hy * curl * long * 0.5, p.y - p.hx * curl * long * 0.5, mx, my, wide, wide * 0.8, p.colour, faint);
    s.glowLine(mx, my, mx - p.hx * long * 0.6, my - p.hy * long * 0.6, wide * 0.7, wide * 0.25, p.colour, faint * 0.8);
  },
  goo(s, p, u) {
    // Heavy drops that string out as they fly.
    const r = p.size * Math.min(1, u * 2.2);
    s.limb(p.x, p.y, p.x - p.vx * 0.022, p.y - p.vy * 0.022, r, r * 0.35, p.colour, 0.5, 1.2, 0.12, 0.92);
  },
  shard(s, p, u) {
    const cx = Math.cos(p.angle) * p.size;
    const cy = Math.sin(p.angle) * p.size;
    s.limb(p.x - cx, p.y - cy, p.x + cx, p.y + cy, p.size * 0.62 * Math.min(1, u * 3), p.size * 0.2 * Math.min(1, u * 3), p.colour, 1.1, 0.6);
  },
  silk(s, p, u) {
    // Straight as it flies; as it slows it remembers how it was wound.
    const slow = 1 / (1 + distance(p.vx, p.vy) * 0.22);
    const lie = Math.atan2(p.hy, p.hx) + (p.angle - 3) * slow * 0.5;
    const thin = Math.min(1, u * 2);
    let px = p.x;
    let py = p.y;
    for (let i = 1; i <= 5; i++) {
      const a = lie + slow * (i * 0.62 - 0.05 * i * i * Math.abs(p.spin) * 0.4) * Math.sign(p.spin);
      const nx = px - Math.cos(a) * p.size;
      const ny = py - Math.sin(a) * p.size;
      const w = 0.032 - 0.0045 * i;
      s.line(px, py, nx, ny, w + 0.0045, w, p.colour, thin * 0.8, 0.2);
      px = nx;
      py = ny;
    }
  }
};
