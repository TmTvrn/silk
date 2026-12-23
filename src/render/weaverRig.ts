/**
 * The Weaver. She climbs backwards, braced across the shaft on eight needle
 * legs, facing down at you with your line in her palps and her silk wound on
 * her back like thread on a spindle. Every foot is planted and re-planted for
 * real, so losing legs changes how she carries herself.
 */
import type { Sim } from "../sim/sim.ts";
import { FLOORS } from "../sim/floors.ts";
import { LEG_ORDER } from "../sim/sim.ts";
import { ARENA } from "../sim/tuning.ts";
import { BONE, GOLD, INK, PALE, RED, mix3 } from "./palette.ts";
import type { Rgb, Shapes } from "./shapes.ts";

const SIDE = (i: number): number => (i < 4 ? -1 : 1);
const PAIR = (i: number): number => i % 4;

const FEMUR = 4.9;
const TIBIA = 4.5;
const TARSUS = 2.7;
/** Body scale. */
const B = 1.16;
/** Resting reach of each pair, front (toward you) to back. */
const SPAN = [6.6, 9.2, 9.0, 6.2] as const;
const RISE = [-5.4, -1.6, 4.6, 8.6] as const;
const HIP: readonly (readonly [number, number])[] = [
  [0.86, 0.62], [1.12, 0.2], [1.14, -0.3], [0.86, -0.74]
];

interface Leg {
  /** Foot. */
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Step progress; 1 is planted. */
  t: number;
  pace: number;
  hip: [number, number];
  knee: [number, number];
  ankle: [number, number];
  bend: number;
}

interface Severed {
  pts: { x: number; y: number; px: number; py: number }[];
  len: number[];
  t: number;
}

interface Pt {
  x: number;
  y: number;
}

export interface Footfall {
  x: number;
  y: number;
  hard: boolean;
}

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const ease = (k: number): number => k * k * (3 - 2 * k);
const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export class WeaverRig {
  legs: Leg[] = [];
  severed: Severed[] = [];
  footfalls: Footfall[] = [];
  /** 0 curled and asleep, 1 fully braced. */
  open = 0;
  private abdomen = 0;
  private abdomenV = 0;
  private abdomenY = 0;
  private spin = 0;
  private menace = 0;
  private dim = 0;
  private gold = 0;
  private blink = 0;
  private nextBlink = 2;
  private t = 0;
  private lastX = 0;
  private stump: number[] = new Array<number>(8).fill(0);
  private crackFlash: number[] = new Array<number>(8).fill(0);
  mouthHand: { x: number; y: number } = { x: 0, y: 0 };
  private hands: { x: number; y: number }[] = [];
  private was: Pt | null = null;
  private moved: Pt = { x: 0, y: 0 };

  constructor() {
    for (let i = 0; i < 8; i++) {
      this.legs.push({
        x: SIDE(i) * 0.6, y: 5, fromX: 0, fromY: 0, toX: 0, toY: 0, t: 1, pace: 0.15,
        hip: [0, 0], knee: [0, 0], ankle: [0, 0], bend: 0
      });
    }
  }

  crack(i: number): void {
    this.crackFlash[i] = 1;
  }

  sever(i: number, dx: number): void {
    const l = this.legs[i] as Leg;
    const pts = [l.hip, l.knee, l.ankle, [l.x, l.y] as [number, number]];
    const out = SIDE(i);
    this.severed.push({
      pts: pts.map(([x, y], k) => ({
        x, y, px: x - (out * (5 + k * 2.4) + dx * 6) / 120, py: y - (13 - k * 5) / 120
      })),
      len: [FEMUR, TIBIA, TARSUS],
      t: 0
    });
    this.stump[i] = 1;
  }

  private local(sim: Sim, lx: number, ly: number): [number, number] {
    const w = sim.weaver;
    const c = Math.cos(w.tilt);
    const s = Math.sin(w.tilt);
    return [w.x + (lx * c + ly * s) * B, w.y + (lx * s - ly * c) * B];
  }

  update(sim: Sim, dt: number): void {
    const w = sim.weaver;
    this.t += dt;
    this.moved = this.was ? { x: w.x - this.was.x, y: w.y - this.was.y } : { x: 0, y: 0 };
    this.was = { x: w.x, y: w.y };
    const mode = w.mode;
    const awake = mode !== "sleep";
    this.open += ((awake ? 1 : 0) - this.open) * damp(mode === "wake" ? 7 : 4, dt);

    const wind = sim.winding;
    const wantMenace = wind || mode === "drop" || mode === "yank" || mode === "reel" ? 1 : mode === "wake" ? 0.7 : 0;
    this.menace += (wantMenace - this.menace) * damp(wantMenace > this.menace ? 13 : 5, dt);
    const out = mode === "stagger" ? 0.75 : mode === "hang" || mode === "slip" || mode === "fall" ? 0.4 : 0;
    this.dim += (out - this.dim) * damp(6, dt);
    const open = sim.exposed ? 1 : wind === "spit" ? 0.55 * (w.t / w.dur) : 0;
    this.gold += (open - this.gold) * damp(8, dt);

    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.nextBlink = 1.6 + Math.random() * 4;
      this.blink = 1;
    }
    this.blink = Math.max(0, this.blink - dt * 7);

    // The abdomen trails her body like a weight on a stalk.
    const accel = ((w.x - this.lastX) / Math.max(dt, 1e-4)) * 0.045;
    this.lastX = w.x;
    const hang = mode === "hang" || mode === "slip" || mode === "fall";
    const target = hang ? w.tilt * 0.5 : wind === "spit" ? -w.tilt * 1.3 : -accel * 0.6 - w.tilt * 0.7;
    this.abdomenV += ((target - this.abdomen) * 60 - this.abdomenV * 7) * dt;
    this.abdomen += this.abdomenV * dt;
    const squash = wind === "spit" ? 0.28 : mode === "dropWind" ? 0.42 : 0;
    this.abdomenY += (squash - this.abdomenY) * damp(9, dt);
    const pay = sim.larva.state === "cling" ? 0.12 + sim.larva.tension * 0.25 : 0.05;
    this.spin += dt * (pay + (mode === "yankWind" || mode === "reel" ? -1.6 : 0) + (mode === "shift" ? 0.9 : 0));

    for (let i = 0; i < 8; i++) {
      this.stump[i] = Math.max(0, (this.stump[i] as number) - dt * 0.25);
      this.crackFlash[i] = Math.max(0, (this.crackFlash[i] as number) - dt * 2.2);
      if ((w.legs[i] as number) > 0) this.moveLeg(sim, i, dt);
    }
    this.solve(sim);
    this.stepSevered(dt);
    const haul = mode === "yankWind" || mode === "yank" ? Math.sin(this.t * 15) : mode === "reel" ? Math.sin(this.t * 9) : 0;
    const m = sim.mouth;
    const l = sim.larva;
    const lost = mode === "hang" || mode === "slip";
    const dx = l.x - m.x;
    const dy = l.y - m.y;
    const d = (Math.hypot(dx, dy) || 1) * (lost ? -1 : 1);
    this.hands = [-1, 1].map((o) => {
      const grip = 0.3 + o * haul * 0.42;
      return { x: m.x + (dx / d) * grip, y: m.y + (dy / d) * grip };
    });
    this.mouthHand = this.hands[1] as { x: number; y: number };
  }

  /** Where a foot wants to be, and whether it should grip or simply reach. */
  private goal(sim: Sim, i: number): { x: number; y: number; grip: boolean; rate: number } {
    const w = sim.weaver;
    const s = SIDE(i);
    const p = PAIR(i);
    const wall = ARENA.W - 0.12;
    const alive = sim.legsLeft;
    const plant = (dx: number, dy: number): { x: number; y: number; grip: boolean; rate: number } => {
      // Close to a wall she reaches further along it instead of folding up.
      const room = Math.max(0.5, wall - s * w.x);
      const x = Math.min(dx, room);
      const want = Math.hypot(dx, dy);
      const far = Math.sqrt(Math.max(0, want * want - x * x));
      const y = dy + Math.sign(dy) * Math.max(0, far - Math.abs(dy)) * 0.62;
      return { x: w.x + s * x, y: w.y + y, grip: true, rate: 0 };
    };
    const reach = (dx: number, dy: number, rate = 14): { x: number; y: number; grip: boolean; rate: number } => ({
      x: Math.max(-wall, Math.min(wall, w.x + s * dx)), y: w.y + dy, grip: false, rate
    });
    const front = p === 0 || (p === 1 && (w.legs[s < 0 ? 0 : 4] as number) <= 0);
    switch (w.mode) {
      case "sleep":
        return reach(0.3 + p * 0.12, -2.9 + p * 0.5, 9);
      case "spitWind":
        if (front) return reach(5.6 - (w.t / w.dur) * 1.4, -1.2 + Math.sin(this.t * 24) * 0.05, 11);
        break;
      case "dropWind":
        if (front) return reach(1.55, -5.4 + Math.sin(this.t * 31 + i) * 0.1, 15);
        return plant(SPAN[p] as number, (RISE[p] as number) + 1.4);
      case "drop":
        return reach(front ? 1.3 : 2.2 + p * 0.9, front ? -5.6 : 4.4 + p * 1.6, 26);
      case "dropped":
        return plant([6.2, 8.4, 8.6, 6.4][p] as number, [-1.6, 1.4, 5.0, 8.2][p] as number);
      case "yankWind":
        if (front) return reach(0.75, -3.4 - (Math.sin(this.t * 15 + (s > 0 ? Math.PI : 0)) * 0.5 + 0.5) * 2.2, 20);
        break;
      case "reel":
        // Hand over hand, unhurried.
        if (front) return reach(0.7, -3.2 - (Math.sin(this.t * 9 + (s > 0 ? Math.PI : 0)) * 0.5 + 0.5) * 2.0, 15);
        break;
      case "stagger": {
        const slack = Math.sin(this.t * 6 + i * 1.9) * 0.6;
        if (p === 0 || p === 2) return reach((SPAN[p] as number) * 0.62, -4.4 + p * 1.1 + slack, 7);
        break;
      }
      default:
        break;
    }
    // With few legs left she hauls herself up by what remains.
    if (alive <= 2) return plant(7.6, 6.4 + (s > 0 ? 0.8 : 0));
    return plant(SPAN[p] as number, RISE[p] as number);
  }

  private moveLeg(sim: Sim, i: number, dt: number): void {
    const l = this.legs[i] as Leg;
    const g = this.goal(sim, i);
    const drift = sim.scrollV * dt;
    if (!g.grip) {
      // A foot in the air travels with her, then finds its place.
      const k = damp(g.rate, dt);
      const cx = l.x + this.moved.x;
      const cy = l.y + this.moved.y;
      l.x = cx + (g.x - cx) * k;
      l.y = cy + (g.y - cy) * k;
      l.t = 1;
      l.pace = 0;
      return;
    }
    if (l.t < 1) {
      l.t = Math.min(1, l.t + dt / l.pace);
      l.fromY -= drift;
      l.toY -= drift;
      const k = ease(l.t);
      const arc = Math.sin(l.t * Math.PI);
      const wx = sim.weaver.x;
      l.x = lerp(l.fromX, l.toX, k) + (wx - l.toX) * 0.13 * arc;
      l.y = lerp(l.fromY, l.toY, k) + arc * 0.7;
      if (l.t >= 1) this.footfalls.push({ x: l.toX, y: l.toY, hard: sim.weaver.mode === "wake" || sim.weaver.mode === "dropped" });
      return;
    }
    // A planted foot goes with the wall.
    l.y -= drift;
    const lead = sim.scrollV * 0.2;
    const gx = g.x + sim.weaver.vx * 0.12;
    const gy = g.y + lead;
    const far = Math.hypot(gx - l.x, gy - l.y);
    const fresh = l.pace === 0;
    const limit = fresh ? 0.01 : 2.3;
    if (far < limit) return;
    // Neighbours take turns, unless she is stretched too far to wait.
    const s = i < 4 ? 0 : 4;
    const p = PAIR(i);
    const busy = [s + p - 1, s + p + 1, (4 - s) + p].some(
      (j) => j >= 0 && j < 8 && Math.floor(j / 4) * 4 === (j < 4 ? 0 : 4) && (sim.weaver.legs[j] as number) > 0 && (this.legs[j] as Leg).t < 0.55
    );
    if (busy && far < 4.6 && !fresh) return;
    l.fromX = l.x;
    l.fromY = l.y;
    l.toX = Math.max(-ARENA.W + 0.12, Math.min(ARENA.W - 0.12, gx + (Math.random() - 0.5) * 0.5));
    l.toY = gy + 0.5 + (Math.random() - 0.5) * 0.7;
    l.pace = fresh ? 0.13 + p * 0.025 : Math.max(0.085, 0.17 - sim.scrollV * 0.006);
    l.t = 0;
  }

  private solve(sim: Sim): void {
    const w = sim.weaver;
    const size = 0.4 + 0.6 * this.open;
    for (let i = 0; i < 8; i++) {
      const l = this.legs[i] as Leg;
      const s = SIDE(i);
      const [hx, hy] = HIP[PAIR(i)] as readonly [number, number];
      l.hip = this.local(sim, s * hx, hy);
      const up = l.y > w.y + 2 ? 0.35 : 1;
      const f = FEMUR * size;
      const t = TIBIA * size;
      const n = TARSUS * size;
      // The last segment comes down onto the foot like a needle.
      const ax = l.x - s * 0.34 * n * (w.mode === "drop" ? -0.4 : 1);
      const ay = l.y + (PAIR(i) === 3 ? -0.35 : 0.94) * n * (w.mode === "drop" && PAIR(i) > 0 ? -1 : 1) * up;
      let dx = ax - (l.hip[0] as number);
      let dy = ay - (l.hip[1] as number);
      let d = Math.hypot(dx, dy) || 1;
      const max = (f + t) * 0.985;
      if (d > max) {
        dx *= max / d;
        dy *= max / d;
        d = max;
      }
      l.ankle = [l.hip[0] + dx, l.hip[1] + dy];
      const cos = Math.max(-1, Math.min(1, (f * f + d * d - t * t) / (2 * f * d)));
      const along = f * cos;
      const off = f * Math.sqrt(1 - cos * cos);
      const nx = -dy / d;
      const ny = dx / d;
      const sign = nx * s * 0.55 + ny >= 0 ? 1 : -1;
      l.knee = [l.hip[0] + (dx / d) * along + nx * off * sign, l.hip[1] + (dy / d) * along + ny * off * sign];
      l.bend = off;
    }
  }

  private stepSevered(dt: number): void {
    const steps = Math.max(1, Math.round(dt * 120));
    for (const leg of this.severed) {
      leg.t += dt;
      for (let k = 0; k < steps; k++) {
        for (const p of leg.pts) {
          const vx = (p.x - p.px) * 0.998;
          const vy = (p.y - p.py) * 0.998;
          p.px = p.x;
          p.py = p.y;
          p.x += vx;
          p.y += vy - 34 / 14400;
          if (Math.abs(p.x) > ARENA.W - 0.1) {
            p.x = Math.sign(p.x) * (ARENA.W - 0.1);
            p.px = p.x + vx * 0.4;
          }
        }
        for (let it = 0; it < 4; it++) {
          for (let j = 0; j < 3; j++) {
            const a = leg.pts[j] as { x: number; y: number };
            const b = leg.pts[j + 1] as { x: number; y: number };
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 1;
            const e = ((d - (leg.len[j] as number)) / d) * 0.5;
            a.x += dx * e;
            a.y += dy * e;
            b.x -= dx * e;
            b.y -= dy * e;
          }
        }
      }
    }
    this.severed = this.severed.filter((l) => l.t < 4 && l.pts.some((p) => p.y > -24));
  }

  // ── Drawing ─────────────────────────────────────────────────────────────

  private drawLeg(
    s: Shapes, hip: readonly number[], knee: readonly number[], ankle: readonly number[], fx: number, fy: number,
    hurt: number, flash: number, claw: number, side: number, k: number
  ): void {
    const [hx, hy] = hip as [number, number];
    const [kx, ky] = knee as [number, number];
    const [ax, ay] = ankle as [number, number];
    // A continuous curve through the joints, bowed like bone rather than pipe.
    const bow = (x0: number, y0: number, x1: number, y1: number, b: number): [number, number] => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      return [(x0 + x1) / 2 - dy * b * side, (y0 + y1) / 2 + dx * b * side];
    };
    const m1 = bow(hx, hy, kx, ky, 0.055);
    const m2 = bow(kx, ky, ax, ay, 0.075);
    const m3 = bow(ax, ay, fx, fy, -0.05);
    const ctl: [number, number][] = [[hx, hy], m1, [kx, ky], m2, [ax, ay], m3, [fx, fy]];
    const rad = [0.36, 0.385, 0.235, 0.2, 0.115, 0.085, 0.016];
    const at = (i: number): [number, number] => ctl[Math.max(0, Math.min(6, i))] as [number, number];
    let px = hx;
    let py = hy;
    let pr = (rad[0] as number) * k;
    const N = 4;
    for (let i = 0; i < 6; i++) {
      const p0 = at(i - 1);
      const p1 = at(i);
      const p2 = at(i + 1);
      const p3 = at(i + 2);
      const tight = i === 1 || i === 2 ? 0.34 : 0.42;
      for (let j = 1; j <= N; j++) {
        const u = j / N;
        const u2 = u * u;
        const u3 = u2 * u;
        const h1 = 2 * u3 - 3 * u2 + 1;
        const h2 = -2 * u3 + 3 * u2;
        const h3 = u3 - 2 * u2 + u;
        const h4 = u3 - u2;
        const x = h1 * p1[0] + h2 * p2[0] + h3 * (p2[0] - p0[0]) * tight + h4 * (p3[0] - p1[0]) * tight;
        const y = h1 * p1[1] + h2 * p2[1] + h3 * (p2[1] - p0[1]) * tight + h4 * (p3[1] - p1[1]) * tight;
        const r = ((rad[i] as number) + ((rad[i + 1] as number) - (rad[i] as number)) * u) * k;
        const needle = i === 5 || (i === 4 && j > 2) ? Math.min(1, (i - 4 + u) * 0.8) : 0;
        const c = needle > 0 ? mix3(INK, mix3([0.3, 0.28, 0.26], RED, claw), needle) : INK;
        s.tube(px, py, x, y, pr, r, c, 1.0, 0.45, needle * (0.05 + claw * 2.2));
        if (i < 4 && (i * N + j) % 2 === 0) {
          // Sparse bristles, longest mid-limb.
          const dx = x - px;
          const dy = y - py;
          const d = Math.hypot(dx, dy) || 1;
          for (const o of [1, -1]) {
            const nx = (-dy / d) * o;
            const ny = (dx / d) * o;
            s.line(x + nx * r * 0.8, y + ny * r * 0.8, x + nx * (r + 0.2) + (dx / d) * 0.2, y + ny * (r + 0.2) + (dy / d) * 0.2, 0.02, 0.006, [0.07, 0.075, 0.09], 0.85 * k);
          }
        }
        px = x;
        py = y;
        pr = r;
      }
    }
    if (claw > 0.05) s.glowLine(ax, ay, fx, fy, 0.62, 0.3, RED, claw * 0.5);
    if (hurt > 0.01 || flash > 0.01) {
      // Split chitin at the knee: light, not lightning.
      const g = Math.min(1.8, hurt * 1.1 + flash * 1.8);
      const reach = 0.3 + hurt * 0.75;
      for (const [ox, oy] of [[m1[0], m1[1]], [m2[0], m2[1]]] as const) {
        const dx = (ox - kx) * reach;
        const dy = (oy - ky) * reach;
        const d = Math.hypot(dx, dy) || 1;
        let qx = kx;
        let qy = ky;
        for (let i = 1; i <= 7; i++) {
          const u = i / 7;
          const j = Math.sin(i * 23.7 + side * 3) * 0.085 * (1 - u * 0.4);
          const nx = kx + dx * u - (dy / d) * j;
          const ny = ky + dy * u + (dx / d) * j;
          const w0 = 0.05 * (1 - (i - 1) / 7);
          s.line(qx, qy, nx, ny, w0, w0 * 0.75, GOLD, g, 0.6);
          if (i % 3 === 1) s.line(nx, ny, nx - (dy / d) * j * 2.6 + dx * 0.05, ny + (dx / d) * j * 2.6 + dy * 0.05, 0.018, 0.004, GOLD, g * 0.8, 0.6);
          qx = nx;
          qy = ny;
        }
      }
      s.glow(kx, ky, 1.15, GOLD, g * 0.34);
    }
  }

  drawBehind(s: Shapes, sim: Sim): void {
    const w = sim.weaver;
    if (w.mode === "sleep" || w.mode === "wake") {
      // She sleeps hung from the dark by a line of her own.
      const [x, y] = this.tip(sim);
      s.line(x, y, x, 30, 0.05, 0.05, BONE, 0.5 * (1 - this.open * 0.9));
    }
    for (const i of [3, 7, 2, 6]) this.one(s, sim, i);
    this.drawAbdomen(s, sim);
    for (const i of [1, 5]) this.one(s, sim, i);
  }

  private one(s: Shapes, sim: Sim, i: number): void {
    const w = sim.weaver;
    const hp = w.legs[i] as number;
    const l = this.legs[i] as Leg;
    if (hp <= 0) {
      const g = this.stump[i] as number;
      const [hx, hy] = l.hip;
      const o = SIDE(i);
      s.limb(hx, hy, hx + o * 0.55, hy + 0.2, 0.34, 0.24, INK, 1, 0.3);
      if (g > 0) {
        s.ball(hx + o * 0.62, hy + 0.23, 0.15, GOLD, 0, 0, g * 1.4);
        s.glow(hx + o * 0.62, hy + 0.23, 0.9, GOLD, g * 0.5);
      }
      return;
    }
    const full = FLOORS[LEG_ORDER.indexOf(i as (typeof LEG_ORDER)[number])]?.leg ?? 1;
    const claw = (w.mode === "dropWind" || w.mode === "drop") && (PAIR(i) === 0 || (PAIR(i) === 1 && (w.legs[i - 1] as number) <= 0))
      ? this.menace : 0;
    this.drawLeg(s, l.hip, l.knee, l.ankle, l.x, l.y, 1 - hp / full, this.crackFlash[i] as number, claw, SIDE(i), 0.7 + 0.3 * this.open);
  }

  private tip(sim: Sim): [number, number] {
    const w = sim.weaver;
    const a = w.tilt + this.abdomen;
    const [bx, by] = this.local(sim, 0, -1.0);
    const len = 5.7 * (1 - this.abdomenY * 0.4);
    return [bx - Math.sin(a) * len, by + Math.cos(a) * len];
  }

  private drawAbdomen(s: Shapes, sim: Sim): void {
    const w = sim.weaver;
    const breath = Math.sin(this.t * (w.mode === "sleep" ? 1.3 : 2.6)) * 0.02;
    const [bx, by] = this.local(sim, 0, -1.0);
    const [tx, ty] = this.tip(sim);
    const wear = 1 - sim.legsLeft / 8;
    s.shade((bx + tx) / 2, (by + ty) / 2, 3.6, 0.5);
    // Waist and spinnerets.
    s.limb(...this.local(sim, 0, -0.4), bx, by, 0.34, 0.26, INK, 1, 0.3);
    const ux = (tx - bx) / 5.7;
    const uy = (ty - by) / 5.7;
    for (const o of [-0.2, 0, 0.2]) s.limb(tx - ux * 0.35 + uy * o, ty - uy * 0.35 - ux * o, tx + ux * 0.32 + uy * o * 1.6, ty + uy * 0.32 - ux * o * 1.6, 0.15, 0.04, INK, 1, 0.3);
    s.spool(bx, by, tx, ty, (2.35 + this.abdomenY * 0.8) * (1 + breath) * (0.8 + 0.2 * this.open), BONE, this.spin, this.gold, wear * 0.72 - 0.05, sim.larva.tension);
    if (this.gold > 0.02) s.glow((bx + tx) / 2, (by + ty) / 2, 3.4, GOLD, this.gold * 0.16);
  }

  drawFront(s: Shapes, sim: Sim): void {
    const w = sim.weaver;
    const P = (x: number, y: number): [number, number] => this.local(sim, x, y);
    const wind = sim.winding;
    const limb = (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, rim = 1, gloss = 0.5): void => {
      const a = P(x0, y0);
      const b = P(x1, y1);
      s.limb(a[0], a[1], b[0], b[1], r0 * B, r1 * B, INK, rim, gloss);
    };
    const c0 = P(0, 0);
    s.shade(c0[0], c0[1], 2.6, 0.5);
    for (let i = 0; i < 8; i++) {
      const [hx, hy] = HIP[PAIR(i)] as readonly [number, number];
      limb(SIDE(i) * hx * 0.5, hy * 0.7, SIDE(i) * hx, hy, 0.4, 0.3, 0.9, 0.3);
    }
    // The forelegs come out from under the shield and over everything else.
    for (const i of [0, 4]) this.one(s, sim, i);
    // Broad carapace, grooved outward from the middle.
    limb(-0.28, -0.42, 0.28, -0.42, 0.78, 0.78, 1.0, 0.25);
    limb(-0.3, 0.12, 0.3, 0.12, 0.92, 0.92, 1.0, 0.45);
    for (let i = 0; i < 8; i++) {
      const o = SIDE(i);
      const [hx, hy] = HIP[PAIR(i)] as readonly [number, number];
      const a = P(o * 0.1, -0.12);
      const b = P(o * hx * 0.86, hy * 0.92 - 0.04);
      s.line(a[0], a[1], b[0], b[1], 0.05, 0.02, [0.002, 0.002, 0.004], 0.8);
      s.line(a[0], a[1] - 0.05, b[0], b[1] - 0.05, 0.016, 0.008, [0.11, 0.12, 0.14], 0.55);
    }
    limb(0, 0.66, 0, 1.2, 0.8, 0.74, 0.95, 0.16);
    const f0 = P(0, 0.2);
    const f1 = P(0, 0.95);
    s.line(f0[0], f0[1], f1[0], f1[1], 0.045, 0.008, [0.002, 0.002, 0.004], 0.7);

    // Palps hold your line; hand over hand when she hauls.
    this.hands.forEach((h, i) => {
      const o = i ? 1 : -1;
      const a = P(o * 0.56, 1.2);
      const e = P(o * 1.12, 1.82);
      s.limb(a[0], a[1], e[0], e[1], 0.19, 0.15, INK, 1.0, 0.3);
      s.limb(e[0], e[1], h.x, h.y, 0.15, 0.055, INK, 1.0, 0.3);
    });
    // Jaws.
    const gape = wind === "spit" ? 0.12 + 0.26 * (w.t / w.dur) : wind || w.mode === "wake" ? 0.18 : 0;
    for (const o of [-1, 1]) {
      limb(o * 0.25, 1.62, o * (0.31 + gape), 2.02, 0.29, 0.2, 1.1, 0.6);
      const a = P(o * (0.33 + gape), 2.06);
      const m = P(o * (0.3 + gape), 2.36);
      const b = P(o * (0.08 + gape * 0.6), 2.56);
      s.limb(a[0], a[1], m[0], m[1], 0.12, 0.08, [0.2, 0.17, 0.15], 0.9, 0.6, 0.05);
      s.limb(m[0], m[1], b[0], b[1], 0.08, 0.012, [0.42, 0.36, 0.3], 0.9, 0.6, 0.1);
    }
    this.drawEyes(s, sim, P);
    // A hood over each eye gives the stare a temper.
    for (const o of [-1, 1]) {
      const k = this.menace * 0.07;
      limb(o * 0.1, 1.4 + k, o * 0.4, 1.24, 0.055, 0.085, 1.2, 0.5);
      limb(o * 0.4, 1.24, o * 0.68, 1.16, 0.085, 0.05, 1.2, 0.5);
    }

    if (wind === "spit") {
      // A bead of silk swells in her jaws: hit it before it leaves.
      const k = w.t / w.dur;
      const [gx, gy] = P(0, 2.42);
      const r = 0.12 + 0.36 * k + Math.sin(this.t * 40) * 0.02 * k;
      s.glow(gx, gy, 0.8 + 1.9 * k, GOLD, 0.5 * k);
      s.ball(gx, gy, r, PALE, 0.3, 0.2, 0.7 + k);
    }
  }

  private drawEyes(s: Shapes, sim: Sim, P: (x: number, y: number) => [number, number]): void {
    const w = sim.weaver;
    const l = sim.larva;
    const lookX = Math.max(-1, Math.min(1, (l.x - w.x) / 9)) * 0.05;
    const lookY = Math.max(-1, Math.min(1, (w.y - l.y) / 12)) * 0.03;
    const shut = w.mode === "sleep" ? 0.93 : Math.max(this.blink, this.dim * 0.55);
    const col: Rgb = mix3([0.72, 0.78, 0.74], RED, this.menace);
    const power = (0.42 + this.menace * 0.75) * (1 - this.dim * 0.8);
    for (const [ex, ey, r] of [
      [0.21, 1.5, 0.165], [0.52, 1.3, 0.105], [0.19, 1.06, 0.06], [0.42, 0.86, 0.052]
    ] as const) {
      for (const o of [-1, 1]) {
        const [x, y] = P(o * ex, ey);
        s.ball(x, y, r * 1.36, [0.004, 0.004, 0.006], 0.35, 0.5);
        if (shut > 0.9) {
          const a = P(o * ex - r * 0.7, ey);
          const b = P(o * ex + r * 0.7, ey);
          s.line(a[0], a[1], b[0], b[1], 0.014, 0.014, BONE, 0.35);
          continue;
        }
        const [gx, gy] = P(o * ex + lookX * (r / 0.15), ey + lookY);
        const open = 1 - shut;
        s.limb(gx - r * 0.35 * (1 - open), gy, gx + r * 0.35 * (1 - open), gy, r * open, r * open, col, 0, 0, power);
        if (r > 0.09) s.ball(gx + 0.03, gy + r * 0.38, r * 0.24, PALE, 0, 0, 1.4 * open);
        if (this.menace > 0.05) s.glow(gx, gy, r * 4.4, RED, this.menace * 0.2);
      }
    }
  }

  drawSevered(s: Shapes): void {
    for (const leg of this.severed) {
      const [a, b, c, d] = leg.pts as unknown as [Pt, Pt, Pt, Pt];
      const g = Math.max(0, 1 - leg.t * 0.7);
      this.drawLeg(s, [a.x, a.y], [b.x, b.y], [c.x, c.y], d.x, d.y, 0, 0, 0, 1, 1);
      s.ball(a.x, a.y, 0.28, GOLD, 0, 0, g * 1.5);
      s.glow(a.x, a.y, 1.3, GOLD, g * 0.7);
    }
  }
}
