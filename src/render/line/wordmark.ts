/**
 * The title is the line itself: one unbroken thread that leaves her palps,
 * writes the word, and ends at you. It winds itself into the word each time you
 * come to it, heavier where a pen would lean, and pulling on it unravels it.
 */
import { clamp01, distance, ease, lerp, smooth } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { PALE } from "../palette.ts";

type Pt = readonly [number, number];

const LETTERS: readonly Pt[] = [
  // s
  [-5.35, 0.12], [-4.85, 0.75], [-4.38, 1.62], [-4.12, 1.2], [-3.92, 0.55], [-4.18, 0.04], [-4.72, 0.02], [-4.98, 0.34],
  [-4.55, 0.16], [-3.7, 0.05], [-3.12, 0.55],
  // i
  [-2.76, 1.42], [-2.84, 0.8], [-2.8, 0.2], [-2.45, 0.0], [-1.98, 0.35],
  // l
  [-1.5, 1.3], [-1.02, 2.65], [-0.98, 3.42], [-1.32, 3.5], [-1.56, 2.7], [-1.58, 1.3], [-1.44, 0.28], [-1.02, 0.0], [-0.5, 0.34],
  // k
  [0.02, 1.3], [0.5, 2.65], [0.54, 3.42], [0.2, 3.5], [-0.04, 2.7], [-0.08, 1.3], [-0.09, 0.03], [0.1, 0.72], [0.58, 1.42],
  [1.06, 1.42], [1.1, 0.96], [0.58, 0.74], [0.98, 0.46], [1.38, 0.06], [1.86, 0.0], [2.6, 0.42]
];
const SCALE = 1.34;
const OX = 1.78;
const BASELINE = -2.75;
export const DOT: Pt = [(-2.72 + OX) * SCALE, 2.2 * SCALE + BASELINE];

/** Written from its last stroke to its first, so she holds the k and you hang from the s. */
const WORD = LETTERS.map(([x, y]): Pt => [(x + OX) * SCALE, y * SCALE + BASELINE]).reverse();

const catmull = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** Steps between one point of the pen and the next, and room for all of them. */
const FINE = 18;
const dense = new Float64Array((LETTERS.length + 16) * FINE * 2);
const dist = new Float64Array((LETTERS.length + 16) * FINE);

/** Resamples the word, from her mouth to the larva, into `n` evenly spaced points. */
export function writeWord(mx: number, my: number, lx: number, ly: number, n: number): Float32Array {
  const pts: Pt[] = [
    [mx - 0.4, my + 0.9], [mx, my], [mx + 1.9, my - 0.42], [mx + 4.7, my - 1.0], [7.1, 0.35], [7.55, -1.5], [6.95, BASELINE + 0.42],
    ...WORD,
    [-5.65, BASELINE - 0.5], [-5.75, BASELINE - 1.05], [-4.7, BASELINE - 1.35], [-2.4, BASELINE - 1.12], [-0.7, BASELINE - 1.18],
    [lx - 0.06, ly + 0.8], [lx, ly], [lx, ly - 0.6]
  ];
  let m = 0;
  for (let i = 1; i < pts.length - 2; i++) {
    const [a, b, c, d] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]] as [Pt, Pt, Pt, Pt];
    for (let k = 0; k < FINE; k++, m++) {
      dense[m * 2] = catmull(a[0], b[0], c[0], d[0], k / FINE);
      dense[m * 2 + 1] = catmull(a[1], b[1], c[1], d[1], k / FINE);
    }
  }
  dense[m * 2] = lx;
  dense[m * 2 + 1] = ly;
  m++;
  dist[0] = 0;
  for (let i = 1; i < m; i++) {
    dist[i] = (dist[i - 1] as number) + distance(
      (dense[i * 2] as number) - (dense[i * 2 - 2] as number), (dense[i * 2 + 1] as number) - (dense[i * 2 - 1] as number)
    );
  }
  const out = new Float32Array(n * 2);
  const total = dist[m - 1] as number;
  let j = 0;
  for (let i = 0; i < n; i++) {
    const want = (total * i) / (n - 1);
    while (j < m - 2 && (dist[j + 1] as number) < want) j++;
    const span = (dist[j + 1] as number) - (dist[j] as number) || 1;
    const k = Math.max(0, Math.min(1, (want - (dist[j] as number)) / span));
    out[i * 2] = (dense[j * 2] as number) * (1 - k) + (dense[j * 2 + 2] as number) * k;
    out[i * 2 + 1] = (dense[j * 2 + 1] as number) * (1 - k) + (dense[j * 2 + 3] as number) * k;
  }
  return out;
}

const POINTS = 380;
/** Turns to a unit, as in the line it becomes (thread.ts). */
const TWIST = 4.6;
/** How many pieces ahead its shadow is laid, so that it falls on the strokes it crosses and not on itself. */
const AHEAD = 7;
/** Seconds it takes to wind itself into the word, and how long it has to be out of sight to do it again. */
const WRITES = 0.95;
const AWAY = 0.3;
/** Down and to the right of it, on whatever it hangs before. */
const [CAST_X, CAST_Y] = [0.17, -0.24];

let began = 0;
let seen = -AWAY;
let still = false;

/** How far through being written it is, 0 to 1. */
function written(t: number): number {
  if (t < seen || t - seen > AWAY) {
    began = t;
    still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  seen = t;
  return still ? 1 : clamp01((t - began) / WRITES);
}

/** Into its place, a little past it, and back. */
const settle = (k: number): number => 1 + (k - 1) * (k - 1) * (2.1 * (k - 1) + 1.1);

/** How hard the pen leans at a point, 0 to 1: hardly at all going up, with all its weight coming down. */
function weight(at: Float32Array, i: number): number {
  const [a, b] = [Math.max(0, i - 3) * 2, Math.min(POINTS - 1, i + 3) * 2];
  const dy = (at[b + 1] as number) - (at[a + 1] as number);
  return ease(0.5 + (0.55 * dy) / (distance((at[b] as number) - (at[a] as number), dy) || 1));
}

/** Where all of it is this frame, x and y in turn. */
const now = new Float32Array(POINTS * 2);
/** What the word is spun from, and what its dot is. */
const SOFT: Rgb = [0.8, 0.72, 0.59];
const PEARL: Rgb = [0.7, 0.62, 0.52];

/** The word, coming undone into the rope behind it as `unravelled` goes from 0 to 1. */
export function drawWord(s: ShapeBatch, her: Point, you: Point, rope: readonly Point[], unravelled: number, t: number): void {
  const word = writeWord(her.x, her.y, you.x, you.y, POINTS);
  const w = written(t);
  const k = smooth(unravelled);
  const last = rope.length - 1;
  for (let i = 0; i < POINTS; i++) {
    const v = i / (POINTS - 1);
    const r = v * last;
    const j = Math.min(last - 1, Math.floor(r));
    const p = rope[j] as Point;
    const q = rope[j + 1] as Point;
    const sway = Math.sin(t * 1.1 + v * 9) * 0.03;
    // It is written from the s, and it pulls out from there first.
    const e = Math.max(1 - settle(clamp01(w * 1.7 - (1 - v) * 0.7)), unravelled > 0 ? ease(k * 1.6 - (1 - v) * 0.6) : -1);
    now[i * 2] = lerp((word[i * 2] as number) + sway, p.x + (q.x - p.x) * (r - j), e);
    now[i * 2 + 1] = lerp((word[i * 2 + 1] as number) + sway * 0.6, p.y + (q.y - p.y) * (r - j), e);
  }
  const there = w * (1 - k);
  s.shade(0.1, BASELINE + 1.7, 6.4, 0.34 * there);
  for (let i = 0; i < POINTS; i += 2) s.shade((now[i * 2] as number) + CAST_X, (now[i * 2 + 1] as number) + CAST_Y, 0.38, 0.5 * there);
  for (let i = 3; i < POINTS; i += 3) {
    const [x0, y0, x1, y1] = [now[i * 2 - 6], now[i * 2 - 5], now[i * 2], now[i * 2 + 1]] as [number, number, number, number];
    const lit = glintAt(i / POINTS, t);
    s.glowLine(x0, y0, x1, y1, 0.22, 0.22, PALE, (0.03 + lit * 0.13) * (1 - k));
  }
  let wide = 0.03;
  let far = 0;
  for (let i = 1; i < POINTS; i++) {
    const [x0, y0, x1, y1] = [now[i * 2 - 2], now[i * 2 - 1], now[i * 2], now[i * 2 + 1]] as [number, number, number, number];
    const lit = glintAt(i / POINTS, t);
    // Thick and soft in the word, and drawn out to the thickness of the line as it comes undone.
    const next = lerp(0.098 + 0.02 * weight(now, i), 0.054, k) * Math.min(1, 0.5 + i / 16);
    const n = i + AHEAD;
    if (there > 0.05 && n < POINTS) s.cast((now[n * 2 - 2] as number) + 0.05, (now[n * 2 - 1] as number) - 0.08, (now[n * 2] as number) + 0.05, (now[n * 2 + 1] as number) - 0.08, 0.2, 0.2, 0.5 * there);
    s.cord(x0, y0, x1, y1, wide, next, lit > 0.02 ? mix3(SOFT, PALE, lit) : SOFT, 1, lit * 0.25 * (1 - k), far, TWIST, 0.9);
    far += distance(x1 - x0, y1 - y0);
    wide = next;
  }
  drawDot(s, w, unravelled);
}

/** The dot, and the light at the end of the pen. */
function drawDot(s: ShapeBatch, w: number, unravelled: number): void {
  const at = (v: number): [number, number] => {
    const i = Math.min(POINTS - 1, Math.round(v * POINTS)) * 2;
    return [now[i] as number, now[i + 1] as number];
  };
  if (w < 1) s.glow(...at(1 - clamp01((w * 1.7 - 0.35) / 0.7)), 0.9, PALE, 0.5 * (1 - w));
  const f = 1 - unravelled * 2;
  if (f <= 0) return;
  // The dot is not on the thread. It comes last, and when the word goes it simply drops.
  const dot = settle(clamp01(w * 3 - 2)) * f;
  const y = DOT[1] - (1 - f) * (1 - f) * 1.8;
  s.shade(DOT[0] + CAST_X, y + CAST_Y, 0.42, 0.6 * clamp01(dot));
  s.glow(DOT[0], y, 0.85, PALE, 0.09 * clamp01(dot));
  if (dot > 0) s.pearl(DOT[0], y, 0.23 * dot, PEARL);
}

/** The light that runs along it now and then. */
export const glintAt = (v: number, t: number): number => Math.exp(-Math.pow((((t * 0.16) % 1.3) - v) * 14, 2));
