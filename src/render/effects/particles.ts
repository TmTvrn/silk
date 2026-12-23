/** Short-lived matter: sparks, silk, chitin, dust. Purely cosmetic. */
import type { Rgb, Shapes } from "../engine/shapes.ts";
import { ARENA } from "../../sim/tuning.ts";

type Kind = "spark" | "mote" | "shard" | "dust" | "silk" | "goo";
interface Bit {
  k: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  r: number;
  c: Rgb;
  g: number;
  drag: number;
  a: number;
  w: number;
}

const rnd = (lo: number, hi: number): number => lo + (hi - lo) * Math.random();

export class Fx {
  bits: Bit[] = [];

  add(k: Kind, x: number, y: number, vx: number, vy: number, life: number, r: number, c: Rgb, g = 0, drag = 1.5): void {
    if (this.bits.length > 700) this.bits.shift();
    this.bits.push({ k, x, y, vx, vy, t: 0, life, r, c, g, drag, a: rnd(0, 6.28), w: rnd(-9, 9) });
  }

  /** A fan of matter thrown along (dx, dy). */
  spray(k: Kind, n: number, x: number, y: number, dx: number, dy: number, spread: number, lo: number, hi: number, life: number, r: number, c: Rgb, g = -20, drag = 1.6): void {
    const base = Math.atan2(dy, dx);
    for (let i = 0; i < n; i++) {
      const a = base + rnd(-spread, spread);
      const v = rnd(lo, hi);
      this.add(k, x, y, Math.cos(a) * v, Math.sin(a) * v, life * rnd(0.5, 1.15), r * rnd(0.6, 1.3), c, g, drag);
    }
  }

  update(dt: number, scroll: number): void {
    for (const b of this.bits) {
      b.t += dt;
      b.vx *= Math.exp(-b.drag * dt);
      b.vy = b.vy * Math.exp(-b.drag * dt) + b.g * dt;
      b.x += b.vx * dt;
      b.y += (b.vy - scroll * (b.k === "dust" ? 0.8 : 0.35)) * dt;
      b.a += b.w * dt;
      if (b.k === "shard" && Math.abs(b.x) > ARENA.HALF_WIDTH) {
        b.x = Math.sign(b.x) * ARENA.HALF_WIDTH;
        b.vx *= -0.4;
      }
    }
    this.bits = this.bits.filter((b) => b.t < b.life);
  }

  draw(s: Shapes): void {
    for (const b of this.bits) {
      const u = 1 - b.t / b.life;
      if (b.k === "spark") {
        const k = 0.028;
        s.line(b.x, b.y, b.x - b.vx * k, b.y - b.vy * k, b.r * u, b.r * 0.2 * u, b.c, 1.5 * u * Math.min(1, Math.hypot(b.vx, b.vy) / 5), 0.9, 0.1);
      } else if (b.k === "mote") s.glow(b.x, b.y, b.r * (0.6 + u), b.c, u * 0.8);
      else if (b.k === "dust") s.glow(b.x, b.y, b.r * (1.9 - u), b.c, u * u * 0.045);
      else if (b.k === "goo") {
        // Heavy drops that string out as they fly.
        const r = b.r * Math.min(1, u * 2.2);
        s.limb(b.x, b.y, b.x - b.vx * 0.022, b.y - b.vy * 0.022, r, r * 0.35, b.c, 0.5, 1.2, 0.12, 0.92);
      } else if (b.k === "shard") {
        const cx = Math.cos(b.a) * b.r;
        const cy = Math.sin(b.a) * b.r;
        s.limb(b.x - cx, b.y - cy, b.x + cx, b.y + cy, b.r * 0.62 * Math.min(1, u * 3), b.r * 0.2 * Math.min(1, u * 3), b.c, 1.1, 0.6);
      } else {
        // Curl of loose silk.
        let px = b.x;
        let py = b.y;
        for (let i = 1; i <= 5; i++) {
          const a = b.a + i * 0.55;
          const nx = px + Math.cos(a) * b.r;
          const ny = py + Math.sin(a) * b.r;
          s.line(px, py, nx, ny, 0.03, 0.03, b.c, Math.min(1, u * 2) * 0.75, 0.2);
          px = nx;
          py = ny;
        }
      }
    }
  }
}
