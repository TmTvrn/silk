/** The silkworm: seven soft segments on a little rope that hangs, clings, whips and curls. */
import type { Sim } from "../sim/sim.ts";
import { ARENA } from "../sim/tuning.ts";
import { BONE, GOLD, PALE, mix3 } from "./palette.ts";
import type { Rgb, Shapes } from "./shapes.ts";

const N = 7;
const RADII = [0.4, 0.46, 0.45, 0.42, 0.37, 0.3, 0.2] as const;
const GAP = 0.32;

interface P {
  x: number;
  y: number;
  px: number;
  py: number;
}

export class LarvaRig {
  seg: P[] = [];
  private t = 0;
  private acc = 0;
  private squash = 0;
  private hurtT = 0;
  private stretch = 1;

  constructor(x: number, y: number) {
    this.place(x, y);
  }
  place(x: number, y: number): void {
    this.seg = Array.from({ length: N }, (_, i) => ({ x, y: y - i * GAP, px: x, py: y - i * GAP }));
  }
  bump(k: number): void {
    this.squash = k;
  }
  hurt(): void {
    this.hurtT = 1;
  }

  update(sim: Sim, dt: number): void {
    this.t += dt;
    this.squash *= Math.exp(-9 * dt);
    this.hurtT = Math.max(0, this.hurtT - dt * 2.4);
    this.acc = Math.min(this.acc + dt, 0.05);
    while (this.acc >= 1 / 120) {
      this.acc -= 1 / 120;
      this.tick(sim, 1 / 120);
    }
    // The head is exactly where the simulation says it is.
    const h = this.seg[0] as P;
    h.x = sim.larva.x;
    h.y = sim.larva.y;
  }

  private tick(sim: Sim, dt: number): void {
    const l = sim.larva;
    const head = this.seg[0] as P;
    head.x = l.x;
    head.y = l.y;
    const cling = l.state === "cling";
    const fling = l.state === "fling" || l.state === "hauled";
    this.stretch += ((fling ? 1.55 : cling ? 1 + l.tension * 0.16 : 1) - this.stretch) * (1 - Math.exp(-16 * dt));
    const gap = GAP * this.stretch * (1 - this.squash * 0.35);
    for (let i = 1; i < N; i++) {
      const s = this.seg[i] as P;
      const drag = fling ? 0.9 : 0.965;
      const vx = (s.x - s.px) * drag;
      const vy = (s.y - s.py) * drag;
      s.px = s.x;
      s.py = s.y;
      s.x += vx;
      s.y += vy - 42 * dt * dt;
      if (cling) {
        // Flat to the wall, inching.
        const wall = l.side * (ARENA.W - 0.4 + Math.max(0, Math.sin(this.t * 7 - i * 0.9)) * -0.06);
        s.x += (wall - s.x) * 0.22;
        s.y += (l.y - i * gap - s.y) * 0.1;
      } else if (!fling) {
        s.x += Math.sin(this.t * 4.2 - i * 0.8) * 0.0016 * i;
      }
    }
    for (let k = 0; k < 6; k++) {
      for (let i = 1; i < N; i++) {
        const a = this.seg[i - 1] as P;
        const b = this.seg[i] as P;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1e-3;
        const e = (d - gap) / d;
        if (i === 1) {
          b.x -= dx * e;
          b.y -= dy * e;
        } else {
          a.x += dx * e * 0.5;
          a.y += dy * e * 0.5;
          b.x -= dx * e * 0.5;
          b.y -= dy * e * 0.5;
        }
      }
      // Soft bodies do not fold in half.
      for (let i = 2; i < N; i++) {
        const a = this.seg[i - 2] as P;
        const b = this.seg[i] as P;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1e-3;
        const min = gap * 1.62;
        if (d < min) {
          const e = ((d - min) / d) * 0.5;
          if (i > 2) {
            a.x += dx * e;
            a.y += dy * e;
          }
          b.x -= dx * e;
          b.y -= dy * e;
        }
      }
    }
    for (const s of this.seg) s.x = Math.max(-ARENA.W + 0.2, Math.min(ARENA.W - 0.2, s.x));
  }

  draw(s: Shapes, sim: Sim, time: number): void {
    const l = sim.larva;
    const ghost = l.inv > 0 && l.hp > 0 && this.hurtT <= 0.3 && sim.scene === "fight" && sim.stats.hurts > 0 && l.inv < 1.2 && l.inv > 0.0;
    const flick = ghost ? 0.72 + 0.28 * Math.sin(time * 38) : 1;
    const charge = l.state === "cling" ? Math.max(0, (l.tension - 0.45) / 0.55) : l.state === "fling" ? l.power : 0;
    const body: Rgb = mix3(BONE, [1, 0.72, 0.42], charge * 0.4);
    const lift = (0.2 + charge * 0.35 + this.hurtT * 1.1) * flick;
    // A dark halo keeps the silhouette clean over any part of the shaft or her.
    const mid = this.seg[2] as P;
    s.shade(mid.x, mid.y, 1.7, 0.42);
    s.glow(mid.x, mid.y, 2.4, charge > 0.02 ? mix3(PALE, GOLD, 0.8) : PALE, 0.055 + charge * 0.16);
    for (let i = N - 1; i >= 0; i--) {
      const a = this.seg[i] as P;
      const b = this.seg[Math.min(N - 1, i + 1)] as P;
      const puff = 1 + Math.sin(time * 5 - i * 0.8) * 0.035 + this.squash * 0.35;
      const r = (RADII[i] as number) * puff * (this.stretch > 1.2 ? 0.88 : 1);
      s.shade(a.x, a.y, r + 0.3, 0.5, [0.006, 0.008, 0.012]);
      s.limb(a.x, a.y, a.x + (b.x - a.x) * 0.3, a.y + (b.y - a.y) * 0.3, r, r * 0.95, body, 0.4, 0.05, lift, 1);
    }
    // Creases between segments.
    for (let i = 1; i < N - 1; i++) {
      const a = this.seg[i] as P;
      const p = this.seg[i - 1] as P;
      const dx = a.x - p.x;
      const dy = a.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const mx = (a.x + p.x) / 2;
      const my = (a.y + p.y) / 2;
      const r = (RADII[i] as number) * 0.66;
      s.line(mx - (dy / d) * r, my + (dx / d) * r, mx + (dy / d) * r, my - (dx / d) * r, 0.022, 0.022, [0.3, 0.22, 0.18], 0.5);
    }
    // Face: looks along the line, at her.
    const m = sim.mouth;
    const h = this.seg[0] as P;
    let fx = m.x - h.x;
    let fy = m.y - h.y;
    if (sim.scene === "finale" || sim.scene === "won") {
      fx = sim.weaver.x - h.x;
      fy = sim.weaver.y - h.y;
    }
    const fd = Math.hypot(fx, fy) || 1;
    fx /= fd;
    fy /= fd;
    const blink = Math.sin(time * 0.9) > 0.985 || l.state === "tumble" || l.state === "dead";
    for (const o of [-1, 1]) {
      const ex = h.x + fx * 0.14 - fy * o * 0.19;
      const ey = h.y + fy * 0.14 + fx * o * 0.19;
      if (blink) s.line(ex - 0.07, ey, ex + 0.07, ey, 0.025, 0.025, [0.05, 0.04, 0.05], 1);
      else {
        s.ball(ex, ey, 0.085, [0.012, 0.01, 0.016], 0.2, 0.9);
      }
    }
  }
}
