/**
 * The two ways it can end.
 *
 * You let go: morning, and everyone you freed is already out in it.
 * You hold on: she mends the roof, and it is quiet, and it is not right. The
 * last picture is the first one again with you in her place: somebody hanging
 * from a thread in a shaft, and somebody very small beginning to pull.
 */
import { PERCH } from "../sim/sim.ts";
import { drawMoth } from "./fauna.ts";
import { BONE, INK, PALE, mix3 } from "./palette.ts";
import type { Rgb, Shapes } from "./shapes.ts";
import { DOT, writeWord } from "./wordmark.ts";

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v: number): number => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const vary = (i: number, k: number): number => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Everyone who got out before you, going round and round in the light. `t` counts from the moment she falls. */
export function drawFlock(s: Shapes, freed: readonly number[], t: number, front: boolean): void {
  for (const id of freed) {
    const deep = vary(id, 1);
    if (deep > 0.5 !== front) continue;
    const come = ease((t - 0.4 - vary(id, 2) * 2.6) / 2.4);
    if (come <= 0) continue;
    // Wide loops round the light, no two alike, drifting in from over the edge of the roof.
    const turn = t * (0.34 + vary(id, 3) * 0.3) * (vary(id, 4) > 0.5 ? 1 : -1) + id * 2.399;
    const rx = 3.4 + vary(id, 5) * 6.4;
    const ry = 1.6 + vary(id, 6) * 5;
    const cy = 4.4 + (vary(id, 7) - 0.5) * 13;
    const x = Math.cos(turn) * rx + Math.sin(t * 2.1 + id) * 0.35;
    const y = cy + Math.sin(turn) * ry * 0.7 + Math.sin(t * 3.3 + id * 1.7) * 0.3 + (1 - come) * 14;
    const beat = Math.abs(Math.sin(t * (7 + vary(id, 8) * 4) + id));
    const size = front ? 0.5 + deep * 0.34 : 0.24 + deep * 0.36;
    s.glow(x, y, size * 1.7, PALE, 0.09 * come);
    drawMoth(s, x, y, size, 1, beat, come * (front ? 1 : 0.75));
  }
}

/** Silk over the skylight, strand by strand. */
function mend(s: Shapes, t: number, y: number): void {
  const spokes = 17;
  for (let i = 0; i < spokes; i++) {
    const k = ease((t - 0.8 - i * 0.14) / 0.9);
    if (k <= 0) continue;
    const a = Math.PI * ((i * 7) % spokes) / (spokes - 1);
    s.line(Math.cos(a) * 11, y + 0.4 + Math.sin(a) * 6.4, Math.cos(a) * 11 * (1 - k), y + 0.4 + Math.sin(a) * 6.4 * (1 - k), 0.05, 0.05, BONE, 0.8, 0.1);
  }
  for (let r = 1; r <= 7; r++) {
    const k = ease((t - 2.4 - r * 0.3) / 1.4);
    if (k <= 0) continue;
    const n = 64;
    const R = 1 - r * 0.13;
    const at = (u: number): [number, number] => {
      // Each thread hangs in a little toward the middle between two spokes.
      const v = (u * (spokes - 1)) % 1;
      const q = R * (1 - 0.16 * v * (1 - v));
      return [Math.cos(Math.PI * u) * 11 * q, y + 0.4 + Math.sin(Math.PI * u) * 6.4 * q];
    };
    for (let i = 0; i < n * k; i++) {
      const [ax, ay] = at(i / n);
      const [bx, by] = at(Math.min(i + 1, n * k) / n);
      s.line(ax, ay, bx, by, 0.04, 0.04, BONE, 0.7, 0.08);
    }
  }
}

/** Legs, eight of them, though so far they are only thread. */
function reach(s: Shapes, t: number): void {
  const { x, y } = PERCH;
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const j = i % 4;
    const k = ease((t - 5.4 - j * 0.35 - (side > 0 ? 0.17 : 0)) / 1.8);
    if (k <= 0) continue;
    const kx = x + side * (3.2 + j * 0.7);
    const ky = y + 1.5 - j * 1.55;
    const fx = side * 10;
    const fy = y - 0.6 - j * 3.1;
    const a = Math.min(1, k * 2);
    const b = Math.max(0, k * 2 - 1);
    s.line(x + side * 0.2, y - 0.2 - j * 0.24, x + (kx - x) * a, y - 0.2 + (ky - y + 0.2) * a, 0.06, 0.045, BONE, 0.95, 0.12);
    if (b > 0) {
      s.line(kx, ky, kx + (fx - kx) * b, ky + (fy - ky) * b, 0.045, 0.03, BONE, 0.95, 0.12);
      s.ball(kx, ky, 0.08, BONE, 0.6, 0.3);
    }
  }
}

/** You held on. `t` counts from the moment you never let go. */
export function drawKept(s: Shapes, t: number, roof: number, moon: Rgb, clock: number): void {
  mend(s, t, roof);
  // What is left of the light, through her work.
  s.glow(0, roof + 1.5, 9, moon, 0.1 * ease((t - 3) / 3));
  reach(s, t);

  // And far below, a thread of your own goes tight.
  const k = ease((t - 7.4) / 2.6);
  if (k <= 0) return;
  const tug = Math.max(0, Math.sin(clock * 2.4)) ** 6 * Math.max(0, Math.min(1, (t - 10.5) * 0.7));
  const lx = Math.sin(clock * 0.9) * 0.5 + tug * 0.5;
  const ly = -9.4 + tug * 0.3;
  const word = writeWord(PERCH.x, PERCH.y - 2.2, lx, ly, 260);
  const shown = Math.floor(260 * k);
  for (let i = 1; i < shown; i++) {
    const v = i / 259;
    const sway = Math.sin(clock * 1.1 + v * 9) * 0.03;
    const glint = Math.exp(-Math.pow((((clock * 0.16) % 1.3) - v) * 14, 2));
    s.line((word[i * 2 - 2] as number) + sway, (word[i * 2 - 1] as number) + sway * 0.6, (word[i * 2] as number) + sway, (word[i * 2 + 1] as number) + sway * 0.6, 0.05, 0.05, mix3(BONE, PALE, glint), 0.85, glint * 0.3);
  }
  const dot = ease((t - 9.4) / 0.6);
  if (dot > 0) s.ball(DOT[0], DOT[1], 0.15 * dot, BONE, 0.8, 0.9, 0.35);
  const born = ease((t - 9.6) / 1);
  if (born <= 0) return;
  // Someone very small.
  s.glow(lx, ly - 0.4, 2.2, PALE, 0.12 * born);
  for (let i = 5; i >= 0; i--) {
    const wag = Math.sin(clock * 5 - i * 0.7) * 0.05 * (0.4 + tug * 2) * i;
    s.ball(lx + wag, ly - i * 0.17, (0.22 - i * 0.022) * born, i ? mix3(BONE, INK, i * 0.03) : PALE, 0.5, 0.2, 0.18);
  }
  for (const o of [-1, 1]) s.ball(lx + o * 0.075, ly + 0.02, 0.034 * born, INK, 0, 0.8);
}
