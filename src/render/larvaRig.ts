/**
 * The silkworm: eight soft segments on a little rope that hangs, clings, whips
 * and curls. It is four animals in turn: a round hatchling, a longer one with
 * jaws, a pale ringed one with silk shining in it, and last a clear amber one
 * with the wings already folded inside.
 */
import type { Sim } from "../sim/sim.ts";
import { ARENA, SHAFT, SLIME } from "../sim/tuning.ts";
import { BONE, GOLD, INK, PALE, mix3 } from "./palette.ts";
import { WET } from "./fauna.ts";
import type { Rgb, Shapes } from "./shapes.ts";

const N = 8;
const RADII = [0.43, 0.45, 0.46, 0.44, 0.41, 0.36, 0.29, 0.18] as const;

/** Each skin: how far apart its segments sit, how stout it is, what colour. */
interface Skin {
  gap: number;
  fat: number;
  tint: Rgb;
}
const SKINS: readonly Skin[] = [
  { gap: 0.2, fat: 0.94, tint: [0.88, 0.79, 0.66] },
  { gap: 0.275, fat: 0.93, tint: [0.84, 0.78, 0.67] },
  { gap: 0.325, fat: 0.96, tint: [0.92, 0.88, 0.81] },
  { gap: 0.36, fat: 1.02, tint: [0.95, 0.5, 0.18] }
];
const CREASE: Rgb = [0.3, 0.22, 0.18];
const EYE: Rgb = [0.012, 0.01, 0.016];

interface P {
  x: number;
  y: number;
  px: number;
  py: number;
}
interface Husk {
  pts: { x: number; y: number }[];
  r: number;
  vx: number;
  vy: number;
  w: number;
  t: number;
}

/** When the old skin gives, and when it lets go of you, as parts of a moult. */
const OPENS = 0.3;
const DROPS = 0.74;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const ease = (k: number): number => {
  const u = clamp(k, 0, 1);
  return u * u * (3 - 2 * u);
};

export class LarvaRig {
  seg: P[] = [];
  private t = 0;
  private acc = 0;
  private squash = 0;
  private hurtT = 0;
  private stretch = 1;
  private side = 1;
  private skin: Skin = SKINS[0] as Skin;
  private instar = 0;
  /** The old skin, once you are out of it. */
  private husk: Husk | null = null;
  /** Your own thread, still in the air behind a zip. */
  private zip: { x: number; y: number; side: number; t: number } | null = null;
  /** What it is doing with itself while it waits. */
  private idle = 0;
  private nextIdle = 1.5;
  private glance = 0;
  private dark = 0;

  constructor(x: number, y: number) {
    this.place(x, y);
  }
  place(x: number, y: number): void {
    this.seg = Array.from({ length: N }, (_, i) => ({ x, y: y - i * this.skin.gap, px: x, py: y - i * this.skin.gap }));
    this.husk = null;
    this.zip = null;
    this.dark = 0;
  }
  bump(k: number): void {
    this.squash = k;
  }
  hurt(): void {
    this.hurtT = 1;
  }
  /** One heave against the slime. */
  heave(): void {
    this.side = -this.side;
    this.squash = Math.max(this.squash, 0.55);
    for (let i = 1; i < N; i++) (this.seg[i] as P).px -= this.side * 0.13 * Math.sin((i / (N - 1)) * Math.PI * 1.5);
  }

  /** How far through shedding a skin: 0 not begun, 1 done with it. */
  private shed(sim: Sim): number {
    return sim.larva.moult > 0 ? 1 - sim.larva.moult / SHAFT.MOULT : 1;
  }

  update(sim: Sim, dt: number): void {
    const l = sim.larva;
    this.t += dt;
    this.squash *= Math.exp(-9 * dt);
    this.hurtT = Math.max(0, this.hurtT - dt * 2.4);
    const u = this.shed(sim);
    // Until the old skin splits you are still the old size.
    const now = u < OPENS ? Math.max(0, l.instar - 1) : l.instar;
    if (now !== this.instar && u >= OPENS && u < 1) this.leave();
    this.instar = now;
    const to = SKINS[now] as Skin;
    const k = 1 - Math.exp(-(u < 1 ? 4 : 30) * dt);
    this.skin = { gap: this.skin.gap + (to.gap - this.skin.gap) * k, fat: this.skin.fat + (to.fat - this.skin.fat) * k, tint: mix3(this.skin.tint, to.tint, k) };
    this.stepHusk(u, dt);
    if (l.state === "zip") this.zip = { x: l.x, y: l.y, side: l.side, t: 0 };
    else if (this.zip && (this.zip.t += dt) > 0.4) this.zip = null;
    this.dark = sim.kept && sim.scene === "won" ? Math.min(1, this.dark + dt / 5) : 0;
    this.stepIdle(sim, dt);

    this.acc = Math.min(this.acc + dt, 0.05);
    while (this.acc >= 1 / 120) {
      this.acc -= 1 / 120;
      this.tick(sim, 1 / 120);
    }
    // The head is exactly where the simulation says it is.
    const h = this.seg[0] as P;
    h.x = l.x;
    h.y = l.y;
  }

  private stepIdle(sim: Sim, dt: number): void {
    const waiting = sim.phase === "rest" && sim.weaver.mode === "perch" && sim.larva.state === "air" && sim.larva.moult <= 0;
    this.idle = Math.max(0, this.idle - dt);
    if (!waiting) {
      this.glance *= Math.exp(-10 * dt);
      return;
    }
    this.nextIdle -= dt;
    if (this.nextIdle < 0) {
      this.nextIdle = 2 + Math.random() * 1.8;
      this.idle = 1.1;
      this.side = Math.random() < 0.5 ? -1 : 1;
    }
    // Up at her, mostly. Then round at the room.
    const to = this.idle > 0 ? this.side : 0;
    this.glance += (to - this.glance) * (1 - Math.exp(-9 * dt));
  }

  /** You are out. The skin keeps the shape you had. */
  private leave(): void {
    this.husk = { pts: this.seg.map(({ x, y }) => ({ x, y })), r: this.skin.fat, vx: 0, vy: 0, w: 0, t: 0 };
    this.squash = 0.8;
  }

  private stepHusk(u: number, dt: number): void {
    const h = this.husk;
    if (!h) return;
    h.t += dt;
    if (u < DROPS) {
      // It slides back off you, toward the tail, in three pushes.
      const k = (u - OPENS) / (DROPS - OPENS);
      const slide = 1.75 * ease(k) + 0.16 * Math.sin(k * Math.PI * 6) * k;
      const a = this.seg[1] as P;
      const b = this.seg[N - 2] as P;
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const ux = (b.x - a.x) / d;
      const uy = (b.y - a.y) / d;
      const gap = 0.24;
      h.pts.forEach((p, i) => {
        const s = i * gap + slide;
        const e = 1 - Math.exp(-24 * dt);
        p.x += (a.x + ux * (s - 0.25) - p.x) * e;
        p.y += (a.y + uy * (s - 0.25) - p.y) * e;
      });
      h.vx = -0.9;
      h.vy = 0.4;
      h.w = 1.1;
      return;
    }
    // Then it is just something that is falling, and there is nothing in it.
    h.vy += -13 * dt;
    h.vy *= Math.exp(-1.5 * dt);
    const c = h.pts[3] as { x: number; y: number };
    const cos = Math.cos(h.w * dt);
    const sin = Math.sin(h.w * dt);
    const { x: ox, y: oy } = c;
    const sway = h.vx + Math.sin(h.t * 5) * 1.4;
    for (const p of h.pts) {
      const dx = p.x - ox;
      const dy = p.y - oy;
      p.x = ox + dx * cos - dy * sin + sway * dt;
      p.y = oy + dx * sin + dy * cos + h.vy * dt;
    }
    if (c.y < -22) this.husk = null;
  }

  private tick(sim: Sim, dt: number): void {
    const l = sim.larva;
    const head = this.seg[0] as P;
    head.x = l.x;
    head.y = l.y;
    const cling = l.state === "cling";
    const soar = l.state === "soar";
    const arrow = soar || l.state === "zip" || l.state === "fling";
    const fast = arrow || l.state === "hauled";
    const strain = cling ? clamp(l.extra / SLIME.EXTRA, 0, 1) : 0;
    this.stretch += ((fast ? 1.45 : cling ? 1 + l.tension * 0.16 + strain * 0.22 : 1) - this.stretch) * (1 - Math.exp(-16 * dt));
    const gap = this.skin.gap * this.stretch * (1 - this.squash * 0.35);
    const speed = Math.hypot(l.vx, l.vy) || 1;
    for (let i = 1; i < N; i++) {
      const s = this.seg[i] as P;
      const drag = fast ? 0.9 : 0.965;
      const vx = (s.x - s.px) * drag;
      const vy = (s.y - s.py) * drag;
      s.px = s.x;
      s.py = s.y;
      s.x += vx;
      s.y += vy - (l.state === "bite" ? 14 : 42) * dt * dt;
      if (cling) {
        // Flat to the wall, inching.
        const inch = Math.max(0, Math.sin(this.t * 7 - i * 0.9)) * -0.06;
        // On a lantern the body follows its round belly.
        const u = (i * 7) / (N - 1);
        const wall = l.on ? l.x + l.side * (0.02 + 0.035 * u * u * 0.5 + inch) : l.side * (ARENA.W - 0.4 + inch);
        s.x += (wall - s.x) * (l.gum > 0 ? 0.1 : 0.22);
        s.y += (l.y - i * gap - s.y) * 0.1;
        if (strain > 0) s.x += Math.sin(this.t * 90 + i * 1.7) * 0.02 * strain;
      } else if (arrow && speed > 6) {
        // Out behind you, straight as the line was, with a ripple of pure pleasure in it.
        const wave = soar ? Math.sin(this.t * 24 - i * 1.1) * 0.05 * i : 0;
        const ux = l.vx / speed;
        const uy = l.vy / speed;
        s.x += (l.x - ux * i * gap - uy * wave - s.x) * 0.3;
        s.y += (l.y - uy * i * gap + ux * wave - s.y) * 0.3;
      } else if (l.state === "bite") {
        // She throws herself about, and you are on the end of it.
        const dx = l.x - sim.weaver.x;
        const dy = l.y - sim.weaver.y;
        const d = Math.hypot(dx, dy) || 1;
        const whip = Math.sin(this.t * 17 - i * 0.75) * 0.022 * i;
        s.x += (dx / d) * 0.012 * i + (-dy / d) * whip;
        s.y += (dy / d) * 0.012 * i + (dx / d) * whip;
      } else if (!fast) {
        s.x += Math.sin(this.t * 2.4 - i * 0.7) * 0.0004 * i;
        // Curling its tail up, for something to do.
        if (this.idle > 0 && i > 3) {
          s.x += this.side * 0.0013 * (i - 3) * Math.sin(this.idle * 2.8);
          s.y += 0.0014 * (i - 3) * Math.sin(this.idle * 2.8);
        }
        if (l.moult > 0) s.x += Math.sin(this.t * 38 + i * 1.4) * 0.009 * (1.2 - this.shed(sim));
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
        const min = gap * 1.76;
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
      for (let i = 3; i < N; i++) {
        const a = this.seg[i - 3] as P;
        const b = this.seg[i] as P;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1e-3;
        const min = gap * 2.35;
        if (d < min) {
          b.x -= (dx * (d - min)) / d;
          b.y -= (dy * (d - min)) / d;
        }
      }
    }
    for (const s of this.seg) s.x = Math.max(-ARENA.W + 0.2, Math.min(ARENA.W - 0.2, s.x));
  }

  private radius(i: number): number {
    return (RADII[i] as number) * this.skin.fat;
  }
  /** The next joint along, and the unit vector across the body there. */
  private across(i: number): [number, number] {
    const a = this.seg[Math.max(0, i - 1)] as P;
    const b = this.seg[Math.min(N - 1, i + 1)] as P;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    return [-dy / d, dx / d];
  }

  // ── Drawing ─────────────────────────────────────────────────────────────

  draw(s: Shapes, sim: Sim, time: number): void {
    const l = sim.larva;
    const ghost = l.inv > 0 && l.hp > 0 && this.hurtT <= 0.3 && sim.scene === "fight" && sim.stats.hurts > 0 && l.inv < 1.2 && l.state !== "bite";
    const flick = ghost ? 0.72 + 0.28 * Math.sin(time * 38) : 1;
    const strain = l.state === "cling" ? clamp(l.extra / SLIME.EXTRA, 0, 1) : 0;
    const charge = l.state === "cling" ? Math.max(0, (l.tension - 0.45) / 0.55) : l.state === "fling" || l.state === "soar" ? l.power : 0;
    const clear = clamp(this.instar - 2, 0, 1) * (1 - ease(this.dark * 1.6)) * (this.husk && this.shed(sim) < 1 ? this.shed(sim) : 1);
    const u = this.shed(sim);
    /** Fresh out of a skin: damp, and a little too big for yourself. */
    const damp = l.moult > 0 && u > OPENS ? 1 - u * 0.6 : 0;
    const swell = damp > 0 ? 1 + 0.16 * Math.sin(ease((u - OPENS) / 0.3) * Math.PI) + 0.03 * Math.sin(time * 9) : l.moult > 0 ? 1 + 0.12 * ease(u / OPENS) : 1;
    let body = mix3(this.skin.tint, [1, 0.72, 0.42], charge * (0.4 - 0.25 * clear));
    if (l.moult > 0 && u < OPENS) body = mix3(body, [0.52, 0.46, 0.4], 0.75 * ease(u / OPENS));
    if (this.dark > 0) body = mix3(body, INK, ease(this.dark * 1.3));
    const lift = (0.2 + charge * 0.35 + this.hurtT * 1.1 + clear * (strain * 0.7 - 0.02)) * flick * (1 - this.dark * 0.95);

    this.drawZip(s, sim, time);
    if (this.dark > 0) this.drawLegs(s, time);
    // A dark halo keeps the silhouette clean over any part of the shaft or her.
    const mid = this.seg[3] as P;
    s.shade(mid.x, mid.y, 1.7 + this.instar * 0.12, 0.42);
    s.glow(mid.x, mid.y, 2.4 + strain, charge > 0.02 || clear > 0 ? mix3(PALE, GOLD, 0.8) : PALE, (0.055 + charge * 0.16 + clear * 0.05 + strain * 0.2) * (1 - this.dark));
    for (let i = N - 1; i >= 0; i--) {
      const a = this.seg[i] as P;
      s.shade(a.x, a.y, this.radius(i) + 0.3, 0.5, [0.006, 0.008, 0.012]);
    }
    if (clear > 0.02) this.drawInside(s, clear, strain);
    const skin = 1 - clear * 0.56;
    for (let i = N - 1; i >= 0; i--) {
      const a = this.seg[i] as P;
      const b = this.seg[Math.min(N - 1, i + 1)] as P;
      const puff = 1 + Math.sin(time * 5 - i * 0.8) * 0.035 + this.squash * 0.35;
      const r = this.radius(i) * puff * swell * (this.stretch > 1.2 ? 0.88 : 1) * (1 - 0.05 * strain * Math.sin(time * 60 + i));
      const ring = this.instar >= 2 && i > 0 && i % 2 === 0 ? 0.86 : 1;
      const c: Rgb = ring < 1 ? mix3(body, [0.6, 0.5, 0.42], 0.22) : body;
      s.limb(a.x, a.y, a.x + (b.x - a.x) * 0.3, a.y + (b.y - a.y) * 0.3, r, r * 0.95, c, 0.4 + clear * 0.7, 0.05 + damp * 1.1 + clear * 0.5, lift, skin);
    }
    if (clear > 0.02) this.drawBuds(s, time, clear);
    this.drawMarks(s, time, charge, strain, clear);
    if (l.moult > 0 && u < OPENS + 0.12) this.drawSplit(s, u);
    this.drawHusk(s, u);
    if (l.gum > 0) this.drawWrap(s, sim, time);
    this.drawFace(s, sim, time);
  }

  /** What light does to somebody you can see through. */
  private drawInside(s: Shapes, k: number, strain: number): void {
    for (let i = 1; i < N - 1; i++) {
      const a = this.seg[i] as P;
      s.ball(a.x, a.y, this.radius(i) * 0.8, [0.5, 0.24, 0.1], 0, 0, (0.55 + strain * 1.2) * k, k);
    }
  }

  private drawBuds(s: Shapes, time: number, k: number): void {
    // Laid along the back, small as buds: the same wings the moth will have.
    const a = this.seg[1] as P;
    const b = this.seg[5] as P;
    const m = this.seg[3] as P;
    const [nx, ny] = this.across(3);
    const breathe = 0.94 + 0.05 * Math.sin(time * 1.6);
    for (const o of [-1, 1]) {
      const w = this.radius(3) * 0.92 * breathe * o;
      // Rooted at the shoulder, bent with the body.
      const rx = a.x + (m.x - (a.x + b.x) / 2) * 0.3 + nx * w * 0.12;
      const ry = a.y + (m.y - (a.y + b.y) / 2) * 0.3 + ny * w * 0.12;
      s.wing(rx, ry, (b.x - a.x) * 1.15, (b.y - a.y) * 1.15, nx * w, ny * w, false, 0.12, 0, 2.1, mix3(BONE, PALE, 0.8), 0.5 * k);
    }
  }

  private drawMarks(s: Shapes, time: number, charge: number, strain: number, clear: number): void {
    const light = 1 - this.dark;
    for (let i = 1; i < N - 1; i++) {
      const a = this.seg[i] as P;
      const p = this.seg[i - 1] as P;
      const [nx, ny] = this.across(i);
      const r = this.radius(i) * 0.7;
      const mx = (a.x + p.x) / 2;
      const my = (a.y + p.y) / 2;
      s.line(mx - nx * r, my - ny * r, mx + nx * r, my + ny * r, 0.022, 0.022, CREASE, (0.5 - clear * 0.2) * light);
      // The row of breathing holes every silkworm has.
      if (this.instar >= 1) for (const o of [-1, 1]) s.ball(a.x + nx * r * 0.92 * o, a.y + ny * r * 0.92 * o, 0.032, CREASE, 0, 0, 0, 0.75 * light);
    }
    if (this.instar < 2 || clear > 0.6) return;
    // Two glands of raw silk run the length of you, and something is moving in them.
    for (const o of [-1, 1]) {
      let px = 0;
      let py = 0;
      for (let i = 1; i < N - 1; i++) {
        const a = this.seg[i] as P;
        const [nx, ny] = this.across(i);
        const w = this.radius(i) * (0.36 + 0.09 * Math.sin(i * 1.9)) * o;
        const x = a.x + nx * w;
        const y = a.y + ny * w;
        const glint = Math.pow(Math.max(0, Math.sin(time * 2.2 - i * 0.8 + o * 0.6)), 6);
        if (i > 1) s.line(px, py, x, y, 0.034, 0.034, mix3(GOLD, PALE, 0.45), (0.5 + 0.5 * glint + strain) * light, 0.25 + glint * 0.5);
        if (glint > 0.3) s.glow(x, y, 0.28, mix3(PALE, GOLD, 0.5), glint * 0.3 * (1 + charge));
        px = x;
        py = y;
      }
    }
  }

  private drawFace(s: Shapes, sim: Sim, time: number): void {
    const l = sim.larva;
    // Looks along the line, at her.
    const m = sim.scene === "finale" || sim.scene === "won" ? sim.weaver : sim.mouth;
    const h = this.seg[0] as P;
    let fx = m.x - h.x;
    let fy = m.y - h.y;
    if (l.state === "soar" || l.state === "zip") {
      fx = l.vx;
      fy = l.vy;
    }
    const fd = Math.hypot(fx, fy) || 1;
    const g = this.glance;
    fx = fx / fd + g * 0.6;
    fy = fy / fd - Math.abs(g) * 0.1;
    const f2 = Math.hypot(fx, fy) || 1;
    fx /= f2;
    fy /= f2;
    if (this.instar >= 1) {
      // Small dark jaws. Open a little when there is something to bite.
      const gape = l.state === "bite" ? 0.05 + 0.05 * Math.sin(time * 26) : l.state === "fling" ? 0.16 : 0.08;
      const r = this.radius(0) * 0.86;
      for (const o of [-1, 1]) {
        const ax = h.x + fx * r - fy * o * 0.15;
        const ay = h.y + fy * r + fx * o * 0.15;
        const bx = h.x + fx * (r + 0.13) - fy * o * (0.1 + gape);
        const by = h.y + fy * (r + 0.13) + fx * o * (0.1 + gape);
        const cx = h.x + fx * (r + 0.25) - fy * o * gape * 0.5;
        const cy = h.y + fy * (r + 0.25) + fx * o * gape * 0.5;
        s.limb(ax, ay, bx, by, 0.075, 0.06, [0.05, 0.034, 0.036], 0.8, 0.8);
        s.limb(bx, by, cx, cy, 0.06, 0.016, [0.05, 0.034, 0.036], 0.8, 0.8);
      }
    }
    const old = this.dark;
    const joy = l.state === "soar" && l.power > 0.4;
    const tight = l.state === "bite" || (l.gum > 0 && this.squash > 0.2) || (l.state === "cling" && l.extra > 0.12) || (l.moult > 0 && this.shed(sim) < 0.62 && this.shed(sim) > 0.12);
    const blink = Math.sin(time * 0.9) > 0.985 || l.state === "tumble" || l.state === "dead";
    const size = (this.instar === 0 ? 0.1 : 0.09) * (l.moult > 0 && this.shed(sim) > 0.62 ? 1.2 : 1);
    const ink: Rgb = old > 0 ? mix3(EYE, [0.72, 0.78, 0.74], ease((old - 0.45) * 3)) : EYE;
    for (const o of [-1, 1]) {
      const ex = h.x + fx * 0.14 - fy * o * 0.19;
      const ey = h.y + fy * 0.14 + fx * o * 0.19;
      if (joy) {
        // Eyes shut, for the pleasure of it.
        s.line(ex - 0.085, ey - 0.03, ex, ey + 0.045, 0.026, 0.026, EYE, 1);
        s.line(ex, ey + 0.045, ex + 0.085, ey - 0.03, 0.026, 0.026, EYE, 1);
      } else if (tight) {
        // Screwed up tight.
        s.line(ex - o * 0.07, ey + 0.055, ex + o * 0.05, ey, 0.025, 0.025, EYE, 1);
        s.line(ex + o * 0.05, ey, ex - o * 0.07, ey - 0.055, 0.025, 0.025, EYE, 1);
      } else if (blink) s.line(ex - 0.07, ey, ex + 0.07, ey, 0.025, 0.025, EYE, 1);
      else s.ball(ex, ey, size, ink, 0.2, 0.9, ease((old - 0.45) * 3) * 0.6);
      if (this.instar === 0 && old === 0) s.ball(h.x - fx * 0.03 - fy * o * 0.29, h.y - fy * 0.03 + fx * o * 0.29, 0.06, [0.95, 0.5, 0.36], 0, 0, 0.1, 0.4);
      // And then there are more of them.
      for (const [a, b, r, at] of [[0.27, 0.1, 0.05, 0.6], [0.02, 0.3, 0.035, 0.75], [0.3, 0.27, 0.03, 0.88]] as const) {
        const k = ease((old - at) * 9);
        if (k > 0) s.ball(h.x + fx * a - fy * o * b, h.y + fy * a + fx * o * b, r * k, [0.72, 0.78, 0.74], 0, 0, 0.6);
      }
    }
  }

  /** If you never let go: eight of them, thin and new, feeling for the beam. */
  private drawLegs(s: Shapes, time: number): void {
    for (let i = 0; i < 8; i++) {
      const o = i < 4 ? -1 : 1;
      const p = i % 4;
      const k = ease((this.dark - 0.28 - p * 0.07) * 2.6);
      if (k <= 0) continue;
      const a = this.seg[1 + (p >> 1)] as P;
      const reach = (1.1 + p * 0.5) * k;
      const knee = 0.75 * k + 0.08 * Math.sin(time * 3 + i * 2);
      const kx = a.x + o * reach * 0.6;
      const ky = a.y + knee - p * 0.12;
      const fx = a.x + o * reach * 1.25;
      const fy = a.y + knee - (0.75 + p * 0.42) * k + 0.05 * Math.sin(time * 4 + i);
      s.limb(a.x, a.y, kx, ky, 0.1, 0.075, INK, 1.2, 0.5);
      s.limb(kx, ky, fx, fy, 0.075, 0.018, INK, 1.2, 0.5);
    }
  }

  /** A thread of your own, shot across to the wall ahead of you. It is a snap, not a climb. */
  private drawZip(s: Shapes, sim: Sim, time: number): void {
    const z = this.zip;
    if (!z) return;
    const l = sim.larva;
    const wall = z.side * ARENA.W;
    if (l.state === "zip") {
      s.glowLine(l.x, l.y, wall, z.y, 0.34, 0.2, PALE, 0.22);
      s.line(l.x, l.y, wall, z.y, 0.05, 0.05, PALE, 1, 0.4);
      for (let i = -2; i <= 2; i++) s.line(wall - z.side * 0.3, z.y, wall, z.y + i * 0.24, 0.03, 0.016, PALE, 0.95, 0.2);
      return;
    }
    // Spent: it hangs off the wall for a moment and is gone.
    const k = z.t / 0.4;
    let px = wall;
    let py = z.y;
    for (let i = 1; i <= 8; i++) {
      const u = i / 8;
      const x = wall - z.side * u * 1.8 * (1 - k * 0.5);
      const y = z.y - u * u * 2.6 * k + Math.sin(u * 8 + time * 20) * 0.12 * (1 - k);
      s.line(px, py, x, y, 0.035, 0.03, BONE, 0.9 * (1 - k));
      px = x;
      py = y;
    }
  }

  /** Down the back it goes, with the new one bright underneath. */
  private drawSplit(s: Shapes, u: number): void {
    const k = ease((u - OPENS * 0.45) / (OPENS * 0.6));
    if (k <= 0) return;
    const last = 1 + k * (N - 3);
    for (let i = 0; i < last; i++) {
      const a = this.seg[i] as P;
      const b = this.seg[i + 1] as P;
      const v = Math.min(1, last - i);
      const x = a.x + (b.x - a.x) * v;
      const y = a.y + (b.y - a.y) * v;
      const w = 0.05 + 0.15 * k * Math.sin(((i + 0.6) / (N - 1)) * Math.PI);
      s.line(a.x, a.y, x, y, w + 0.03, w + 0.03, [0.12, 0.08, 0.06], 0.9);
      s.line(a.x, a.y, x, y, w, w * 0.9, PALE, 1, 0.35);
    }
    s.glow((this.seg[2] as P).x, (this.seg[2] as P).y, 1.6, PALE, 0.25 * k);
  }

  private drawHusk(s: Shapes, u: number): void {
    const h = this.husk;
    if (!h) return;
    // Empty, papery, still ringed where you were.
    const a = u < DROPS ? 0.62 : Math.max(0, 0.62 - Math.max(0, h.t - 2.2) * 0.4);
    const paper: Rgb = [0.6, 0.5, 0.4];
    for (let i = N - 1; i >= 1; i--) {
      const p = h.pts[i] as { x: number; y: number };
      const q = h.pts[i - 1] as { x: number; y: number };
      const r = (RADII[i] as number) * h.r * 1.1;
      s.limb(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2, r, r * 0.94, paper, 1.3, 0.25, 0.1, a);
    }
    for (let i = 1; i < N - 1; i++) {
      const p = h.pts[i] as { x: number; y: number };
      const q = h.pts[i + 1] as { x: number; y: number };
      const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const nx = -(q.y - p.y) / d;
      const ny = (q.x - p.x) / d;
      const r = (RADII[i] as number) * h.r;
      s.line(p.x - nx * r, p.y - ny * r, p.x + nx * r, p.y + ny * r, 0.024, 0.024, CREASE, a * 0.9);
      const w = 0.13 * Math.sin((i / (N - 1)) * Math.PI) + 0.02;
      s.line(p.x, p.y, q.x, q.y, w, w, [0.1, 0.07, 0.055], a);
    }
  }

  /** The slime you are in, with one band of silk round you for every wriggle still to go. */
  private drawWrap(s: Shapes, sim: Sim, time: number): void {
    const l = sim.larva;
    const wet = WET;
    if (l.state === "cling") {
      // Strings of it hold you to the wall, thinner as they stretch.
      for (let i = 0; i < 6; i++) {
        const a = this.seg[Math.min(N - 1, i)] as P;
        const y = a.y + Math.sin(i * 2.4) * 0.7 + 0.2;
        const wall = l.side * ARENA.W;
        const mx = (a.x + wall) / 2;
        s.limb(a.x, a.y, mx, (a.y + y) / 2 - 0.05, 0.14, 0.055, wet, 0.5, 1.1, 0.06, 0.9);
        s.limb(mx, (a.y + y) / 2 - 0.05, wall, y, 0.055, 0.2, wet, 0.5, 1.1, 0.06, 0.9);
      }
    }
    for (let i = N - 1; i >= 0; i--) {
      const a = this.seg[i] as P;
      const wob = 1 + 0.07 * Math.sin(time * 6 + i * 1.3) + this.squash * 0.25;
      s.ball(a.x, a.y, (this.radius(i) + 0.2) * wob, wet, 0.8, 1.5, 0, i ? 0.24 : 0.14);
    }
    for (let j = 0; j < l.gum; j++) {
      const i = 1 + Math.min(N - 3, Math.round((j * (N - 2)) / Math.max(4, l.gum)));
      const a = this.seg[i] as P;
      const b = this.seg[i - 1] as P;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      const tilt = j % 2 ? 0.55 : -0.55;
      const nx = -dy / d + (dx / d) * tilt;
      const ny = dx / d + (dy / d) * tilt;
      const r = this.radius(i) + 0.13;
      s.limb(a.x - nx * r, a.y - ny * r, a.x + nx * r, a.y + ny * r, 0.07, 0.07, mix3(wet, BONE, 0.5), 0.6, 1.2, 0.12);
      // Its loose end hangs in a curl.
      const o = j % 2 ? 1 : -1;
      let ex = a.x + nx * r * o;
      let ey = a.y + ny * r * o;
      for (let k = 1; k <= 4; k++) {
        const an = -1.57 + Math.sin(k * 1.1 + time * 3 + j) * 0.7;
        const qx = ex + Math.cos(an) * 0.12;
        const qy = ey + Math.sin(an) * 0.12;
        s.line(ex, ey, qx, qy, 0.032, 0.03, wet, 0.8);
        ex = qx;
        ey = qy;
      }
    }
    s.glow((this.seg[2] as P).x, (this.seg[2] as P).y, 1.5, [0.7, 0.8, 0.8], 0.07);
  }
}
