/** A length of beam on wheels, hauled from wall to wall by a cable that never stops. */
import { clamp01, wrap } from "../../../shared/math.ts";
import { BARRIER } from "../../../sim/tuning.ts";
import type { Barrier } from "../../../sim/types.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, PALE, RED } from "../../palette.ts";
import { beamOf, drawBeam } from "./beams.ts";
import type { Barb } from "./ironwork.ts";
import { EDGE, IRON, WALL, drawBarb, drawBracket, drawBreak } from "./ironwork.ts";
import type { Rigging } from "./rigging.ts";
import type { Span } from "./span.ts";

export const LOOM = 7;
/** How far above it the track is, and the cable above that. */
export const TRACK = 0.62;
export const CABLE = 0.42;
/** How far ahead of itself it gives itself away, in radians of its run. */
const TELL = 0.45;
const WOOD: Rgb = [0.09, 0.062, 0.044];

/** How it is running: which way and how fast, how it strains as it turns, and how hot each end of it is. */
export interface Run {
  phase: number;
  v: number;
  strain: number;
  heat: (d: number) => number;
}
export function runOf(n: Barrier): Run {
  const phase = n.age * BARRIER.SLIDE_RATE;
  const v = Math.cos(phase);
  // The end it is about to lead with heats before it has turned round.
  const next = Math.cos(phase + TELL);
  return { phase, v, strain: clamp01(1 - Math.abs(v) / 0.34), heat: (d) => 0.25 + 0.75 * clamp01(0.4 + d * next * 1.6) };
}
/** It groans as it turns, before the weight comes over. */
export const groan = (m: Rigging, strain: number, sway: number): number => Math.sin(m.clock * 57) * 0.022 * strain * sway;

/** `w` is already where the thing is. */
export function drawSlide(w: Span, n: Barrier, m: Rigging, floor: number): void {
  const { s, half } = w;
  const mid = (n.x0 + n.x1) / 2;
  const { heat, phase, strain, v } = runOf(n);
  drawTrack(s, n, mid);

  w.at.y += groan(m, strain, w.sway);
  if (floor === LOOM) drawShuttle(w, n, phase, heat);
  else {
    drawBeam(w, floor, 0.35);
    const { grain } = beamOf(floor);
    for (const d of [-1, 1]) drawBreak(s, mid + d * half, n.y, d, n.id + d, m.clock, heat(d), grain);
  }
  drawTrolley(s, n, mid, v);
  drawSparks(s, n, strain, m.clock);
  drawAir(s, n, v);
}

/** It drags the air along behind it, harder the faster it runs. */
export function drawAir(s: ShapeBatch, n: Barrier, v: number): void {
  const o = Math.sign(v);
  const half = (n.x1 - n.x0) / 2;
  const tail = (n.x0 + n.x1) / 2 - o * half;
  for (let i = 0; i < 3; i++) {
    const y = n.y + (i - 1) * 0.3;
    s.line(tail - o * (0.5 + i * 0.3), y, tail - o * (0.6 + i * 0.3 + Math.abs(v) * 1.6), y, 0.02, 0.01, EDGE, 0.5 * Math.abs(v), 0.4, 0);
  }
}

/** The track goes all the way across, so you can see where it can be; the cable on it says which way. */
function drawTrack(s: ShapeBatch, n: Barrier, mid: number): void {
  const y = n.y + TRACK;
  s.limb(-WALL, y, WALL, y, 0.085, 0.085, IRON, 1.3, 0.7);
  s.line(-WALL, y + 0.06, WALL, y + 0.06, 0.022, 0.022, EDGE, 0.8);
  for (let x = -9; x <= 9; x += 2) s.limb(x, y, x, y + 0.24, 0.06, 0.045, IRON, 1, 0.4);
  const top = y + CABLE;
  s.line(-WALL + 0.5, top, WALL - 0.5, top, 0.02, 0.02, EDGE, 0.55);
  for (let i = 0; i < 9; i++) {
    const x = wrap(i * 2.1 + mid + 9.45, 18.9) - 9.45;
    s.limb(x - 0.09, top, x + 0.09, top, 0.05, 0.05, [0.2, 0.2, 0.22], 1.2, 0.8);
  }
  for (const d of [-1, 1]) {
    drawBracket(s, d, y - 0.2);
    drawWheel(s, d * (WALL - 0.55), y + CABLE - 0.24, 0.25, -mid / 0.25);
  }
}

/** What it hangs by. The wheels turn as it goes; the cable has it by the scruff. */
function drawTrolley(s: ShapeBatch, n: Barrier, mid: number, v: number): void {
  const half = (n.x1 - n.x0) / 2;
  const y = n.y + TRACK + 0.24;
  for (const d of [-0.62, 0.62]) {
    const x = mid + d * half;
    s.limb(x, n.y + 0.1, x, y, 0.08, 0.1, IRON, 1.2, 0.5);
    s.limb(x, y, x, n.y + TRACK + CABLE, 0.05, 0.06, IRON, 1.2, 0.5);
    drawWheel(s, x, y, 0.27, -mid / 0.27);
  }
  // Stooped a little toward where it is going.
  s.limb(mid - 0.62 * half, y + 0.02, mid + 0.62 * half, y + 0.02 - v * 0.03, 0.045, 0.045, IRON, 1.3, 0.5);
}

/** Metal on metal. */
export function drawSparks(s: ShapeBatch, n: Barrier, strain: number, t: number): void {
  if (strain < 0.35) return;
  for (const d of [-0.62, 0.62]) {
    const x = (n.x0 + n.x1) / 2 + (d * (n.x1 - n.x0)) / 2;
    for (let i = 0; i < 3; i++) {
      const k = wrap(t * 5.3 + i * 0.37 + d, 1);
      const a = 1.2 + i * 0.55 + Math.sin(Math.floor(t * 5.3 + i * 0.37 + d) * 9.1) * 0.5;
      const l = 0.25 + 0.65 * k;
      s.line(x + Math.cos(a) * l, n.y + TRACK + Math.sin(a) * l * 0.6 - k * k * 0.5, x + Math.cos(a) * (l + 0.12), n.y + TRACK + Math.sin(a) * (l + 0.12) * 0.6 - k * k * 0.56, 0.018, 0.01, PALE, 0.8 * strain * (1 - k), 0.7);
    }
  }
}

function drawWheel(s: ShapeBatch, x: number, y: number, r: number, a: number): void {
  s.ball(x, y, r, IRON, 1.4, 0.7);
  s.ball(x, y, r * 0.72, [0.075, 0.073, 0.088], 0.6, 0.3);
  for (let i = 0; i < 3; i++) {
    const c = Math.cos(a + i * 1.0472) * r * 0.7;
    const n = Math.sin(a + i * 1.0472) * r * 0.7;
    s.line(x - c, y - n, x + c, y + n, 0.026, 0.026, IRON, 1);
  }
  s.ball(x, y, r * 0.24, EDGE, 0.8, 1);
}

/** The weft: tight as it runs out, slack as it comes home. */
export function drawWeft(s: ShapeBatch, n: Barrier, v: number): void {
  const sag = 0.15 + 0.75 * clamp01(-v);
  let px = -WALL;
  let py = n.y + 0.1;
  for (let i = 1; i <= 7; i++) {
    const k = i / 7;
    const x = -WALL + (n.x0 + WALL) * k;
    const y = n.y + 0.1 * (1 - k) - Math.sin(k * Math.PI) * sag;
    s.line(px, py, x, y, 0.03, 0.03, BONE, 0.85);
    px = x;
    py = y;
  }
}

/** Every thorn along the shuttle, and then the one at each end of it. */
export function shuttleBarbs({ at, half }: Span, v: number, each: Barb): void {
  const c = Math.round(half * 2.6);
  for (let i = 0; i < c; i++) {
    const u = ((i + 0.5) / c) * 2 - 1;
    const h = 0.4 * Math.min(1, (1 - Math.abs(u)) * 2.2 + 0.2);
    for (const o of [-1, 1]) each(at.X(u * half, 0), at.y + o * h, o * 1.5708 - v * 0.24 * o, 0.46, -v * o * 0.4);
  }
}
export function shuttleTips({ at, half }: Span, each: (d: number, x: number, y: number, a: number, len: number) => void): void {
  for (const d of [-1, 1]) each(d, at.X(d * (half - 0.3), 0), at.y, d > 0 ? 0 : Math.PI, 0.9);
}

/** On her own floor it is her shuttle, thread and all. */
function drawShuttle(w: Span, n: Barrier, phase: number, heat: (d: number) => number): void {
  const { s, at, half } = w;
  const v = Math.cos(phase);
  for (let u = 0.6 - half; u < half; u += 1.7) s.shade(at.X(u, 0), at.Y(u, 0), 1.7, 0.42);
  drawWeft(s, n, v);
  at.limb(s, -half * 0.55, 0, half * 0.55, 0, 0.5, 0.5, WOOD, 1, 0.5);
  for (const d of [-1, 1]) at.limb(s, d * half * 0.5, 0, d * half, 0, 0.48, 0.07, WOOD, 1, 0.5);
  // The hollow in it, and the grain either side.
  at.limb(s, -half * 0.42, 0, half * 0.42, 0, 0.4, 0.4, [0.024, 0.018, 0.016], 0.1, 0);
  for (const o of [-1, 1]) at.line(s, -half * 0.74, o * 0.3, half * 0.74, o * 0.3, 0.016, 0.016, [0.17, 0.12, 0.085], 0.8);
  s.spool(at.X(-half * 0.46, 0), at.Y(0, 0), at.X(half * 0.46, 0), at.Y(0, 0), 0.38, BONE, phase * 0.8, 0, 0, 0);
  s.glowLine(n.x0, n.y, n.x1, n.y, 0.9, 0.9, RED, 0.07);
  shuttleBarbs(w, v, (x, y, a, len, hook) => {
    drawBarb(s, x, y, a, len, 0.4, hook);
  });
  shuttleTips(w, (d, x, y, a, len) => {
    drawBarb(s, x, y, a, len, heat(d));
  });
}
