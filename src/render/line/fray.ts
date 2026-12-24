/** What is on the line, and coming off it: dew, light, loose fibres, her intent, and at the last its own two ends. */
import { clamp01, distance, ease, vary } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, PALE, RED } from "../palette.ts";

/** Finds the point this far along the line, from her to you. */
export type Along = (u: number) => Point;

const DROPS = 9;

/** Dew hangs under it while it is slack. As it tightens the drops gather toward you, and when it is full each one is a light. */
export function drawBeads(s: ShapeBatch, at: Along, tense: number, gold: number, full: boolean, colour: Rgb, t: number): void {
  for (let i = 0; i < DROPS; i++) {
    const u = (i + 0.7) / (DROPS + 0.6);
    const { x, y } = at(u + (1 - u) * 0.12 * tense);
    const twinkle = 0.62 + 0.38 * Math.sin(t * (2.4 + tense * 12) + i * 2.4);
    const r = 0.052 + 0.032 * ((i * 7) % 3) * 0.5 + 0.016 * gold;
    // A drop, until the line is too tight to hang from.
    const hang = 0.075 * (1 - ease(tense * 2.2));
    if (hang > 0.02) s.cord(x, y, x, y - hang, 0.02, 0.014, colour, 0.9, 0, 0, 0, 0);
    s.pearl(x, y - hang, r * 1.08, colour, 0.08 + gold * 0.8 * twinkle);
    if (full) s.glow(x, y, 0.42, GOLD, 0.3 * twinkle);
  }
}

const FIBRES = 13;

/** One after another they let go of the rest, and stand up off it. There are thirteen, and then your grip goes. */
export function drawFibres(s: ShapeBatch, at: Along, fray: number, colour: Rgb, t: number): void {
  for (let i = 0; i < FIBRES; i++) {
    const since = fray * (FIBRES + 1) - i;
    if (since <= 0) break;
    // Most of them near you, where the strain is.
    const u = 1 - vary(i, 1) ** 1.6 * 0.72 - 0.05;
    const p = at(u);
    const q = at(u + 0.02);
    const d = distance(q.x - p.x, q.y - p.y) || 1;
    const ux = (p.x - q.x) / d;
    const uy = (p.y - q.y) / d;
    const o = i % 2 ? 1 : -1;
    const up = ease(since * 1.5);
    const l = (0.2 + 0.26 * vary(i, 2)) * up;
    const lift = (0.35 + 0.4 * up + 0.12 * Math.sin(t * 11 + i * 2.7)) * o;
    const mx = p.x + (ux - uy * lift) * l;
    const my = p.y + (uy + ux * lift) * l;
    const ex = mx + (ux * 0.45 - uy * lift * 1.5) * l;
    const ey = my + (uy * 0.45 + ux * lift * 1.5) * l;
    // A whole ply comes away, and at its end it is only filaments.
    s.cord(p.x, p.y, mx, my, 0.03, 0.024, colour, 1, 0.2, 0, 9, 1.2);
    for (const f of [-0.35, 0, 0.35]) s.cord(mx, my, ex - uy * f * l, ey + ux * f * l, 0.016, 0.006, PALE, 0.95, 0.3, 0, 0, 0, 0.4);
  }
}

/** The pull itself, on its way down to you: a knot of it, and what it drags behind. */
export function drawPulse(s: ShapeBatch, at: Along, red: number, t: number): void {
  const { x, y } = at(red);
  const near = clamp01((red - 0.55) / 0.45);
  for (let i = 1; i <= 4; i++) {
    const p = at(red - i * 0.022);
    const q = at(red - (i - 1) * 0.022);
    s.limb(p.x, p.y, q.x, q.y, 0.1 - i * 0.02, 0.12 - i * 0.02, RED, 0, 0, 1.2 - i * 0.22);
  }
  s.glow(x, y, 0.95 + 0.35 * near + 0.06 * Math.sin(t * 11), RED, 0.6);
  s.ball(x, y, 0.13 + 0.03 * near, RED, 0, 0, 1.5);
}

/** A loose end, recoiling from where it parted, and then only hanging. `dir` is which way it falls. */
export function drawParted(s: ShapeBatch, { x, y }: Point, dir: number, age: number, fade: number, t: number): void {
  if (fade <= 0) return;
  const joints = 16;
  const whip = Math.exp(-age * 2.2);
  const step = (2.1 + 1.5 * whip) / joints;
  let px = x;
  let py = y;
  // It curls up on itself like hair near a flame, and then lets that go too.
  let a = dir * 1.571 + 0.25 * Math.sin(t * 0.9);
  for (let i = 1; i <= joints; i++) {
    const u = i / joints;
    a += (0.42 * whip * u + 0.16 * u * Math.sin(t * 1.7 - u * 4) + 0.5 * whip * Math.sin(age * 17 - u * 6) * u) * dir;
    const nx = px + Math.cos(a) * step;
    const ny = py + Math.sin(a) * step;
    s.cord(px, py, nx, ny, 0.052 - 0.014 * u, 0.051 - 0.014 * u, BONE, fade, 0.05, i * step, 4.6, 1 + u);
    px = nx;
    py = ny;
  }
  // The end of it has come unlaid, like a brush.
  for (let i = -3; i <= 3; i++) {
    const b = a + i * (0.16 + 0.1 * whip) + 0.1 * Math.sin(t * 2 + i);
    const long = 0.34 - 0.03 * Math.abs(i) + 0.05 * Math.sin(i * 5.1);
    s.cord(px, py, px + Math.cos(b) * long, py + Math.sin(b) * long, 0.017, 0.006, i % 2 ? BONE : PALE, 0.95 * fade, 0.05, 0, 0, 0, 0.6);
  }
}
