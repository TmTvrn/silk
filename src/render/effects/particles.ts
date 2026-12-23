/** Short-lived matter: sparks, silk, chitin, dust. Purely cosmetic. */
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
    this.items.push({ kind, x, y, vx, vy, age: 0, life, size, colour, gravity, drag, angle: between(0, 6.28), spin: between(-9, 9) });
  }

  /** A fan of matter thrown along (dx, dy). */
  spray(kind: Matter, count: number, x: number, y: number, dx: number, dy: number, o: Spray): void {
    const base = Math.atan2(dy, dx);
    const { colour, gravity = -20, drag = 1.6 } = o;
    for (let i = 0; i < count; i++) {
      const a = base + between(-o.spread, o.spread);
      const v = between(o.speed[0], o.speed[1]);
      this.add(kind, x, y, Math.cos(a) * v, Math.sin(a) * v, { life: o.life * between(0.5, 1.15), size: o.size * between(0.6, 1.3), colour, gravity, drag });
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
    s.glow(p.x, p.y, p.size * (0.6 + u), p.colour, u * 0.8);
  },
  dust(s, p, u) {
    s.glow(p.x, p.y, p.size * (1.9 - u), p.colour, u * u * 0.045);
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
    // A curl of it, come loose.
    let px = p.x;
    let py = p.y;
    for (let i = 1; i <= 5; i++) {
      const a = p.angle + i * 0.55;
      const nx = px + Math.cos(a) * p.size;
      const ny = py + Math.sin(a) * p.size;
      s.line(px, py, nx, ny, 0.03, 0.03, p.colour, Math.min(1, u * 2) * 0.75, 0.2);
      px = nx;
      py = ny;
    }
  }
};
