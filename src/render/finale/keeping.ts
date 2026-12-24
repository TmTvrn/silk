/**
 * You hold on: she mends the roof, and it is quiet, and it is not right. The
 * last picture is the first one again with you in her place: somebody hanging
 * from a thread in a shaft, and somebody very small beginning to pull.
 */
import { clamp01, ease } from "../../shared/math.ts";
import { FINALE } from "../../sim/tuning.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { DOT, glintAt, writeWord } from "../line/wordmark.ts";
import { BONE, INK, PALE } from "../palette.ts";
import type { Girth } from "./shroud.ts";
import { drawShroud } from "./shroud.ts";

/** Silk over the skylight, strand by strand. */
function mend(s: ShapeBatch, t: number, y: number): void {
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

/** Legs, eight of them, though so far they are only thread. They already know how: up and out, and down on to something. */
function reach(s: ShapeBatch, t: number, clock: number): void {
  const { x, y } = FINALE.PERCH;
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const j = i % 4;
    const k = clamp01((t - 5.4 - j * 0.35 - (side > 0 ? 0.17 : 0)) / 1.8);
    if (k <= 0) continue;
    const hx = x + side * 0.2;
    const hy = y - 0.2 - j * 0.24;
    const kx = x + side * (3.2 + j * 0.7);
    const ky = y + 1.5 - j * 1.55 + Math.sin(clock * 0.7 + i) * 0.04;
    const a = ease(k * 2);
    const b = ease(k * 2 - 1);
    limb(s, hx, hy, hx + (kx - hx) * a, hy + (ky - hy) * a, side * 0.3 * a, 0.065, 0.05);
    if (b <= 0) continue;
    const fx = kx + (side * 9.95 - kx) * b;
    const fy = ky + (y - 0.6 - j * 3.1 - ky) * b;
    limb(s, kx, ky, fx, fy, side * 0.42 * b, 0.05, 0.026);
    s.ball(kx, ky, 0.09, BONE, 0.6, 0.3);
    // A foot that shuts on what it finds.
    const grip = ease(k * 8 - 7);
    for (const o of [-1, 1]) s.line(fx, fy, fx + side * 0.05, fy + o * (0.26 - 0.1 * grip), 0.028, 0.01, BONE, 0.9 * b);
  }
}

/** One bone of it, bowed. */
function limb(s: ShapeBatch, ax: number, ay: number, bx: number, by: number, bow: number, ra: number, rb: number): void {
  const n = 4;
  let px = ax;
  let py = ay;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const x = ax + (bx - ax) * u;
    const y = ay + (by - ay) * u + Math.abs(bow) * Math.sin(u * Math.PI);
    s.line(px, py, x, y, ra + (rb - ra) * (u - 1 / n), ra + (rb - ra) * u, BONE, 0.95, 0.1);
    px = x;
    py = y;
  }
}

/** You held on. `t` counts from the moment you never let go. */
export function drawKept(s: ShapeBatch, t: number, roof: number, moon: Rgb, clock: number, wx: number, wy: number, calm: number, shroud: Girth | null): void {
  mend(s, t, roof);
  drawShroud(s, t, clock, wx, wy, roof, FINALE.PERCH.x, FINALE.PERCH.y - 0.9, calm, shroud);
  // What is left of the light, through her work.
  s.glow(0, roof + 1.5, 9, moon, 0.1 * ease((t - 3) / 3));
  reach(s, t, clock);

  // And far below, a thread of your own goes tight.
  const k = ease((t - 10.6) / 2.6);
  if (k <= 0) return;
  const tug = Math.max(0, Math.sin(clock * 2.4)) ** 6 * Math.max(0, Math.min(1, (t - 13.7) * 0.7));
  const lx = Math.sin(clock * 0.9) * 0.5 + tug * 0.5;
  const ly = -5.9 + tug * 0.3;
  const word = writeWord(FINALE.PERCH.x, FINALE.PERCH.y - 2.2, lx, ly, 260);
  const shown = Math.floor(260 * k);
  for (let i = 1; i < shown; i++) {
    const v = i / 259;
    const sway = Math.sin(clock * 1.1 + v * 9) * 0.03;
    const glint = glintAt(v, clock);
    s.line((word[i * 2 - 2] as number) + sway, (word[i * 2 - 1] as number) + sway * 0.6, (word[i * 2] as number) + sway, (word[i * 2 + 1] as number) + sway * 0.6, 0.05, 0.05, mix3(BONE, PALE, glint), 0.85, glint * 0.3);
  }
  const dot = ease((t - 12.6) / 0.6);
  if (dot > 0) s.ball(DOT[0], DOT[1], 0.15 * dot, BONE, 0.8, 0.9, 0.35);
  const born = ease((t - 12.8) / 1);
  if (born <= 0) return;
  // Someone very small.
  s.glow(lx, ly - 0.4, 2.2, PALE, 0.12 * born);
  for (let i = 5; i >= 0; i--) {
    const wag = Math.sin(clock * 5 - i * 0.7) * 0.05 * (0.4 + tug * 2) * i;
    s.ball(lx + wag, ly - i * 0.17, (0.22 - i * 0.022) * born, i ? mix3(BONE, INK, i * 0.03) : PALE, 0.5, 0.2, 0.18);
  }
  for (const o of [-1, 1]) s.ball(lx + o * 0.075, ly + 0.02, 0.034 * born, INK, 0, 0.8);
}
