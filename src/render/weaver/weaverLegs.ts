/**
 * Eight legs, and the logic of a climb.
 *
 * She hangs head down from her own line. The last pair works that line hand over
 * hand, feeding the spool; the other three brace across the shaft and haul. Two
 * sets take turns, locked to `sim.weaver.stride`: one is planted and pulling
 * while the other lifts, reaches, feels for a hold and grips. A planted foot
 * belongs to whatever it is holding, and moves only as that moves.
 */
import { ARENA } from "../../sim/tuning.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, INK, RED } from "../palette.ts";
import type { Dragline } from "./dragline.ts";

export const SIDE = (i: number): -1 | 1 => (i < 4 ? -1 : 1);
export const PAIR = (i: number): number => i % 4;
/** Left 1, right 2, left 3, right 4; and the others. */
export const SET = (i: number): 0 | 1 => ((PAIR(i) + (i < 4 ? 0 : 1)) % 2 === 0 ? 0 : 1);

export const FEMUR = 5.1;
export const TIBIA = 4.9;
export const TARSUS = 2.6;
const REACH = (FEMUR + TIBIA) * 0.98 + TARSUS * 0.86;

/**
 * What there is to hold, nearest the wall first: the wall itself, the lift's
 * guide rail, the pilaster, the jamb of the doorway. Each goes past at the pace
 * of the layer it is painted on (scene.ts). Never the dark of the doorway.
 */
const HOLDS = [
  { x: ARENA.HALF_WIDTH - 0.06, pace: 1 },
  { x: 8.55, pace: 0.86 },
  { x: 6.5, pace: 0.62 },
  { x: 4.1, pace: 0.62 }
] as const;

export interface Leg {
  /** Foot. */
  x: number;
  y: number;
  hip: [number, number];
  knee: [number, number];
  ankle: [number, number];
  state: "free" | "swing" | "plant";
  /** On her own line rather than the building. */
  rope: boolean;
  /** Where the foot is on whatever it holds, and how fast that goes past. */
  alt: number;
  pace: number;
  fromX: number;
  fromY: number;
  toX: number;
  t: number;
  dur: number;
  /** Which way the knee is thrown, -1 to 1; it folds through the middle toward you. */
  bulge: number;
  /** How hard it is holding, 0 to 1. */
  load: number;
}

export const newLeg = (i: number): Leg => ({
  x: SIDE(i) * 0.6, y: 5, hip: [0, 0], knee: [0, 0], ankle: [0, 0], state: "free", rope: false,
  alt: 0, pace: 1, fromX: 0, fromY: 0, toX: 0, t: 1, dur: 0.15, bulge: PAIR(i) === 3 ? -1 : 1, load: 0
});

/** What a leg has been asked to do. */
export type Goal =
  | { k: "free"; x: number; y: number; rate: number }
  /** Grip the side of the shaft, about this far above her middle. */
  | { k: "wall"; y: number }
  /** Grip her own line, about this far above the spinnerets. */
  | { k: "rope"; h: number };

export interface Stride {
  dt: number;
  /** Her middle, and how it is moving on screen. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  scroll: number;
  scrollV: number;
  /** Seconds in half a turn of the stride; large when she is not climbing. */
  half: number;
  /** The set told to reach on this frame, or -1. */
  turn: number;
  line: Dragline;
  tipY: number;
  /** Tiredness, 0 to 1: she takes longer to find each hold. */
  tired: number;
}

const ease = (k: number): number => k * k * (3 - 2 * k);
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const span = (l: Leg): number => Math.hypot(l.x - l.hip[0], l.y - l.hip[1]);

function begin(l: Leg, i: number, g: Goal, c: Stride): void {
  const fresh = l.state === "free";
  const moving = c.half < 5;
  l.fromX = l.x;
  l.fromY = l.y;
  l.dur = fresh ? 0.13 + PAIR(i) * 0.03 : moving ? clamp(c.half * (0.66 + 0.16 * c.tired), 0.07, 0.42) : 0.2;
  l.t = 0;
  l.state = "swing";
  const s = SIDE(i);
  const vy = clamp(c.vy, -26, 26);
  const stance = moving ? 2 * c.half - l.dur : 0.2;
  if (g.k === "rope") {
    l.rope = true;
    l.pace = 1;
    l.alt = c.tipY + vy * l.dur * 0.8 + g.h + clamp((c.scrollV + vy) * stance * 0.5, -1.3, 1.35) + c.scroll + c.scrollV * l.dur;
    l.toX = c.x;
  } else if (g.k === "wall") {
    l.rope = false;
    const x = c.x + c.vx * 0.3;
    for (const h of HOLDS) {
      let y = g.y + clamp((c.scrollV * h.pace + vy) * stance * 0.5, -3.2, 3.2);
      const wide = Math.max(0, h.x - s * x - 1.1);
      // Close to a wall she reaches along it rather than folding up.
      const want = REACH * 0.64;
      if (wide < want && Math.abs(g.y) > 2) y += Math.sign(g.y) * Math.max(0, Math.sqrt(want * want - wide * wide) - Math.abs(g.y)) * 0.75;
      l.pace = h.pace;
      l.toX = s * h.x;
      l.alt = c.y + vy * l.dur * 0.8 + y + Math.sin(i * 7.3 + c.scroll) * 0.3 + (c.scroll + c.scrollV * l.dur) * h.pace;
      if (Math.hypot(wide, y) < REACH * 0.93) break;
    }
  }
}

/** Moves one leg. Returns true on the frame its foot takes hold. */
export function moveLeg(legs: readonly Leg[], alive: readonly number[], i: number, g: Goal, moved: { x: number; y: number }, c: Stride): boolean {
  const l = legs[i] as Leg;
  if (g.k === "free") {
    // A foot in the air travels with her, then finds its place.
    const k = 1 - Math.exp(-g.rate * c.dt);
    const cx = l.x + moved.x;
    const cy = l.y + moved.y;
    l.x = cx + (g.x - cx) * k;
    l.y = cy + (g.y - cy) * k;
    l.state = "free";
    l.load += (0 - l.load) * Math.min(1, c.dt * 12);
    return false;
  }
  if (l.state === "free" || l.rope !== (g.k === "rope")) begin(l, i, g, c);
  if (l.state === "plant") {
    l.y = l.alt - c.scroll * l.pace;
    const h = l.y - c.tipY;
    if (l.rope) l.x = c.line.at(h).x;
    l.load += (1 - l.load) * Math.min(1, c.dt * 14);
    const far = span(l);
    const astray = l.rope ? h < 0.12 || h > 4.8 : far > REACH || Math.abs(l.y - c.y - (g.k === "wall" ? g.y : 0)) > 6.4;
    const p = PAIR(i);
    const b = i < 4 ? 0 : 4;
    // Neighbours take turns, unless this one cannot wait.
    const busy = [p - 1, p + 1].some((q) => q >= 0 && q < 4 && (alive[b + q] as number) > 0 && (legs[b + q] as Leg).state === "swing");
    if (c.turn !== SET(i) && !(astray && (!busy || l.rope || far > REACH * 1.05))) return false;
    begin(l, i, g, c);
  }
  // Lift, reach past it, feel, grip.
  l.t = Math.min(1, l.t + c.dt / l.dur);
  l.load += (0 - l.load) * Math.min(1, c.dt * 16);
  l.fromX += moved.x * 0.5;
  l.fromY += moved.y * 0.5;
  const ty = l.alt - c.scroll * l.pace;
  if (l.rope) l.toX = c.line.at(ty - c.tipY).x;
  const s = SIDE(i);
  const k = ease(Math.min(1, l.t / 0.74));
  const off = Math.sin(Math.min(1, l.t / 0.8) * Math.PI);
  const feel = l.t > 0.7 && l.t < 1 ? Math.abs(Math.sin((l.t - 0.7) * 21)) * 0.3 * (1 - (l.t - 0.7) / 0.3) : 0;
  l.x = l.fromX + (l.toX - l.fromX) * k + (l.rope ? s * (off * 1.5 + feel) : -s * (off * 1.7 + feel));
  l.y = l.fromY + (ty - l.fromY) * k + off * 0.35 + Math.sin(k * Math.PI * 0.5) * 0.4 * (1 - l.t);
  if (l.t < 1) return false;
  l.state = "plant";
  l.x = l.toX;
  l.y = ty;
  return true;
}

/** Bends the leg from hip to foot. `size` shrinks it while she is curled up. */
export function solveLeg(l: Leg, i: number, size: number, claw: number, dt: number): void {
  const s = SIDE(i);
  const f = FEMUR * size;
  const t = TIBIA * size;
  const n = TARSUS * size;
  const [hx, hy] = l.hip;
  let dx = l.x - hx;
  let dy = l.y - hy;
  let d = Math.hypot(dx, dy) || 1;
  // Knees ride high, but a leg reaching straight up throws them outward.
  const steep = Math.atan2(dy, s * dx);
  const want = steep > (l.bulge < 0 ? 0.85 : 1.12) || steep < -2.6 ? -1 : 1;
  l.bulge += clamp(want - l.bulge, -9 * dt, 9 * dt);
  const nx = (-dy / d) * s * l.bulge;
  const ny = (dx / d) * s * l.bulge;
  // The last joint comes down on to the hold like a needle.
  const hook = 0.62 * (1 - claw * 0.7);
  const ax = l.x + (-(dx / d) * Math.cos(hook) + nx * Math.sin(hook)) * n;
  const ay = l.y + (-(dy / d) * Math.cos(hook) + ny * Math.sin(hook)) * n;
  dx = ax - hx;
  dy = ay - hy;
  d = Math.hypot(dx, dy) || 1;
  const max = (f + t) * 0.99;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  l.ankle = [hx + dx, hy + dy];
  const cos = clamp((f * f + d * d - t * t) / (2 * f * d), -1, 1);
  const along = f * cos;
  // Folded tight, it comes toward you as much as out to the side.
  const off = f * Math.sqrt(1 - cos * cos) * (0.4 + 0.6 * Math.min(1, d / (max * 0.78))) * l.bulge;
  l.knee = [hx + (dx / d) * along - (dy / d) * s * off, hy + (dy / d) * along + (dx / d) * s * off];
}

/** Where a joint is hurt, how it shines, and whether the end of it is a weapon. */
export interface LegLook {
  hurt: number;
  flash: number;
  claw: number;
  side: number;
  size: number;
  /** How firmly the hooks at the end are closed on something. */
  grip: number;
  rope: boolean;
}

type V = readonly [number, number];

export function drawLeg(s: ShapeBatch, hip: V, knee: V, ankle: V, fx: number, fy: number, o: LegLook): void {
  const { hurt, flash, claw, side, size } = o;
  const [hx, hy] = hip;
  const [kx, ky] = knee;
  const [ax, ay] = ankle;
  // A continuous curve through the joints, bowed like bone rather than pipe.
  const bow = (x0: number, y0: number, x1: number, y1: number, b: number): [number, number] => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    return [(x0 + x1) / 2 - dy * b * side, (y0 + y1) / 2 + dx * b * side];
  };
  const m1 = bow(hx, hy, kx, ky, 0.055);
  const m2 = bow(kx, ky, ax, ay, 0.075);
  const m3 = bow(ax, ay, fx, fy, -0.05);
  const ctl: V[] = [[hx, hy], m1, [kx, ky], m2, [ax, ay], m3, [fx, fy]];
  const rad = [0.36, 0.4, 0.25, 0.215, 0.125, 0.092, 0.03 - claw * 0.014];
  const at = (i: number): V => ctl[Math.max(0, Math.min(6, i))] as V;
  let px = hx;
  let py = hy;
  let pr = (rad[0] as number) * size;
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
      const r = ((rad[i] as number) + ((rad[i + 1] as number) - (rad[i] as number)) * u) * size;
      const needle = i === 5 || (i === 4 && j > 2) ? Math.min(1, (i - 4 + u) * 0.8) : 0;
      const c = needle > 0 ? mix3(INK, mix3([0.3, 0.28, 0.26], RED, claw), needle) : INK;
      s.tube(px, py, x, y, pr, r, c, 1.0, 0.45, needle * (0.05 + claw * 2.2));
      if (i < 4 && (i * N + j) % 2 === 0) {
        // Sparse bristles, longest mid-limb.
        const dx = x - px;
        const dy = y - py;
        const d = Math.hypot(dx, dy) || 1;
        for (const q of [1, -1]) {
          const nx = (-dy / d) * q;
          const ny = (dx / d) * q;
          s.line(x + nx * r * 0.8, y + ny * r * 0.8, x + nx * (r + 0.2) + (dx / d) * 0.2, y + ny * (r + 0.2) + (dy / d) * 0.2, 0.02, 0.006, [0.07, 0.075, 0.09], 0.85 * size);
        }
      }
      px = x;
      py = y;
      pr = r;
    }
  }
  if (claw < 0.05 && o.grip > 0.1) {
    // Paired hooks: shut round her line, or dug into the stone.
    const horn = mix3(INK, [0.42, 0.39, 0.36], 0.8);
    const g = o.grip;
    for (const q of [-1, 1]) {
      if (o.rope) {
        s.limb(fx + side * 0.24, fy + q * 0.13 + 0.08, fx - side * 0.17 * g, fy + q * 0.13, 0.06, 0.045, horn, 1, 0.5, 0.04);
        s.limb(fx - side * 0.17 * g, fy + q * 0.13, fx - side * 0.05, fy + q * 0.13 - 0.16, 0.045, 0.015, horn, 1, 0.5, 0.04);
      } else {
        const open = 0.21 - 0.05 * g;
        s.limb(fx - side * 0.1, fy, fx + side * 0.06, fy + q * open, 0.05, 0.03, horn, 1, 0.5, 0.05);
        s.limb(fx + side * 0.06, fy + q * open, fx + side * 0.19, fy + q * open * 0.7, 0.03, 0.01, horn, 1, 0.5, 0.05);
      }
    }
  }
  if (claw > 0.05) s.glowLine(ax, ay, fx, fy, 0.62, 0.3, RED, claw * 0.5);
  if (hurt > 0.01 || flash > 0.01) {
    // Split chitin at the knee: light, not lightning.
    const g = Math.min(1.8, hurt * 1.1 + flash * 1.8);
    const reach = 0.3 + hurt * 0.75;
    for (const [ox, oy] of [m1, m2]) {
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
