/** What is broken across the shaft on the last four. */
import { wrap } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { BONE, WET } from "../../palette.ts";
import { EDGE, IRON, quirk } from "./ironwork.ts";
import type { Span } from "./span.ts";

const BARK: Rgb = [0.044, 0.036, 0.03];
const LEAF: Rgb = [0.06, 0.12, 0.065];
const DEAD_LEAF: Rgb = [0.13, 0.09, 0.045];
const PAINT: Rgb = [0.075, 0.073, 0.115];
const LATH: Rgb = [0.07, 0.052, 0.04];
/** Counting beads, the paint long since gone dull. */
const BEADS: readonly Rgb[] = [[0.2, 0.12, 0.13], [0.11, 0.15, 0.2], [0.2, 0.17, 0.1], [0.12, 0.17, 0.14]];

/** What still grows on it, for a bough that is straight. */
export function tendrils(w: Span): void {
  const n = Math.max(3, Math.round((w.half * 2) / 1.1));
  for (let i = 1; i < n; i++) if (quirk(w.id, i + 20) > 0.35) drawTendril(w, -w.half + (i * w.half * 2) / n, -0.1, i);
}

/** Winter Garden: a bough. It broke off, and she wired it back. */
export function bough(w: Span): void {
  const { s, at, half, id } = w;
  const n = Math.max(3, Math.round((half * 2) / 1.1));
  const bend = (i: number): number => (i <= 0 || i >= n ? 0 : (quirk(id, i) - 0.5) * 0.34);
  for (let i = 1; i <= n; i++) {
    const u0 = -half + ((i - 1) * half * 2) / n;
    const u1 = -half + (i * half * 2) / n;
    const v0 = bend(i - 1);
    const v1 = bend(i);
    if (i < n && quirk(id, i + 20) > 0.35) drawTendril(w, u1, v1 - 0.1, i);
    s.tube(at.X(u0, v0), at.Y(u0, v0), at.X(u1, v1), at.Y(u1, v1), 0.28, 0.27, BARK, 1, 0.1);
    at.ball(s, u1, v1, 0.29, BARK, 0.7, 0.1);
    // Bark, and what moss there is on the top of it.
    for (const o of [-0.09, 0.07]) at.line(s, u0 + 0.15, v0 + o, u1 - 0.2, v1 + o * 1.4, 0.018, 0.01, [0.09, 0.075, 0.06], 0.9);
    at.limb(s, u0 + 0.2, v0 + 0.2, u1 - 0.25, v1 + 0.2, 0.07, 0.05, LEAF, 0.7, 0);
    if (i % 3 === 1) at.ball(s, (u0 + u1) / 2, (v0 + v1) / 2 - 0.02, 0.1, [0.02, 0.016, 0.014], 1.2, 0);
  }
}

function drawTendril(w: Span, u: number, v: number, i: number): void {
  const { s, at } = w;
  const a = w.hang(i, true);
  let pu = u;
  let pv = v;
  const long = 3 + Math.floor(quirk(w.id, i + 60) * 2);
  for (let k = 1; k <= long; k++) {
    const nu = pu + Math.sin(a * k * 0.8 + Math.sin(k * 1.4 + i) * 0.5) * 0.24;
    const nv = pv - 0.22;
    at.line(s, pu, pv, nu, nv, 0.03, 0.024, BARK, 1);
    const o = k % 2 ? 1 : -1;
    const flutter = a * 1.4 + Math.sin(w.clock * 3.1 + k + i) * 0.12 * w.sway;
    const lu = nu + o * 0.22 * Math.cos(flutter);
    const lv = nv - 0.09 + o * Math.sin(flutter) * 0.2;
    const leaf = quirk(w.id, i * 7 + k) > 0.6 ? DEAD_LEAF : LEAF;
    at.limb(s, nu, nv, lu, lv, 0.022, 0.07, leaf, 0.9, 0.5);
    at.limb(s, lu, lv, lu + o * 0.12, lv - 0.05, 0.07, 0.008, leaf, 0.9, 0.5);
    pu = nu;
    pv = nv;
  }
  // It has been raining in here.
  const k = wrap(w.clock * 0.4 + quirk(w.id, i + 90), 1);
  if (k < 0.8) at.ball(s, pu, pv - 0.05, 0.05 * Math.min(1, k * 1.6), WET, 1, 1.8, 0.15);
}

/** What turned above the cot. */
export function mobiles(w: Span): void {
  w.along(4.6, (u, i) => {
    drawStar(w, u - 0.5, w.hang(i * 2, true), w.clock * 0.5 + i);
    drawMoon(w, u + 0.62, w.hang(i * 2 + 1, true));
  });
}

/** Nursery: the side of a cot, beads and all, and what used to turn above it. */
export function cotSide(w: Span): void {
  const { s, at } = w;
  mobiles(w);
  w.along(0.62, (u, i) => {
    // Turned spindles: thin, a bulge, thin.
    at.limb(s, u, -0.3, u, 0.3, 0.05, 0.05, PAINT, 1, 0.3);
    if (i % 2) at.limb(s, u, -0.06, u, 0.06, 0.09, 0.09, PAINT, 1.1, 0.4);
  });
  w.bar(0.3, 0.115, PAINT, 0.45);
  w.bar(-0.3, 0.115, PAINT, 0.25);
  w.along(4.6, (u, i) => {
    // They slide along to whichever is the low end.
    for (let k = 0; k < 4; k++) {
      const x = u + 1.6 + (k - 1.5) * 0.2 + w.heavy.at * (0.7 + k * 0.12);
      at.limb(s, x, 0.24, x, 0.36, 0.1, 0.1, BEADS[(k + i) % BEADS.length] as Rgb, 1.1, 0.8);
    }
  });
}

function drawStar(w: Span, u: number, a: number, spin: number): void {
  const x = u + Math.sin(a) * 0.72;
  const y = -0.34 - Math.cos(a) * 0.72;
  w.at.line(w.s, u, -0.34, x, y, 0.014, 0.014, BONE, 0.5);
  for (let k = 0; k < 5; k++) w.at.limb(w.s, x, y - 0.12, x + Math.cos(spin + k * 1.2566) * 0.19, y - 0.12 + Math.sin(spin + k * 1.2566) * 0.19, 0.07, 0.012, PAINT, 1.1, 0.3);
}

function drawMoon(w: Span, u: number, a: number): void {
  const x = u + Math.sin(a) * 0.5;
  const y = -0.34 - Math.cos(a) * 0.5;
  w.at.line(w.s, u, -0.34, x, y, 0.014, 0.014, BONE, 0.5);
  for (let k = 0; k < 4; k++) {
    // A crescent, a chord at a time, fat in the middle.
    const b = 2 + k * 0.75;
    w.at.limb(w.s, x + Math.cos(b) * 0.13, y - 0.14 + Math.sin(b) * 0.15, x + Math.cos(b + 0.75) * 0.13, y - 0.14 + Math.sin(b + 0.75) * 0.15, k === 0 ? 0.012 : 0.06, k === 3 ? 0.012 : 0.06, PAINT, 1.1, 0.3);
  }
}

/** What was being made. */
export function warp(w: Span): void {
  const { s, at } = w;
  w.along(0.46, (u, i) => {
    // The warp goes through the eyes, and most of it has snapped.
    if (quirk(w.id, i) < 0.5) return;
    const a = w.hang(i, true);
    const l = 0.5 + quirk(w.id, i + 50) * 0.55;
    const mu = u + Math.sin(a) * l;
    at.line(s, u, 0, mu, -0.4 - l * 0.55, 0.016, 0.015, BONE, 0.5);
    at.line(s, mu, -0.4 - l * 0.55, u + Math.sin(a * 1.7) * l * 1.2, -0.4 - l, 0.015, 0.008, BONE, 0.42);
  });
}

/** Loom: a shaft of heddles, still threaded, with whatever was being made. */
export function heddles(w: Span): void {
  const { s, at } = w;
  warp(w);
  at.limb(s, -w.half, 0, w.half, 0, 0.26, 0.26, [0.026, 0.022, 0.022], 0.15, 0);
  w.along(0.46, (u, i) => {
    at.line(s, u, -0.24, u, 0.24, 0.014, 0.014, EDGE, 0.5);
    at.ball(s, u, 0.02 + (i % 2) * 0.05, 0.042, [0.2, 0.19, 0.18], 1, 1);
  });
  w.bar(0.29, 0.13, LATH, 0.4);
  w.bar(-0.29, 0.13, LATH, 0.22);
  w.along(3.4, (u) => {
    at.limb(s, u, -0.42, u, 0.42, 0.085, 0.085, LATH, 1.1, 0.4);
    at.ball(s, u, 0.29, 0.05, EDGE, 0.8, 1);
  });
}

/** What something hung from. */
export function chains(w: Span): void {
  const { s, at } = w;
  w.along(5.4, (u, i) => {
    const a = w.hang(i);
    let pu = u;
    let pv = -0.3;
    const links = 3 + Math.floor(quirk(w.id, i + 8) * 2);
    for (let k = 0; k < links; k++) {
      const nu = pu + Math.sin(a * (1 + k * 0.3)) * 0.2;
      const nv = pv - Math.cos(a) * 0.2;
      // Every other link is edge on.
      if (k % 2) at.limb(s, pu, pv, nu, nv, 0.038, 0.038, IRON, 1.7, 1);
      else for (const o of [-0.055, 0.055]) at.limb(s, pu + o, pv, nu + o, nv, 0.032, 0.032, IRON, 1.7, 1);
      pu = nu;
      pv = nv;
    }
    at.limb(s, pu - 0.09, pv - 0.05, pu + 0.09, pv - 0.05, 0.05, 0.05, IRON, 1.7, 1);
  });
}

/** Roof: girder, and the chain something hung from. */
export function girder(w: Span): void {
  const { s, at } = w;
  chains(w);
  w.along(0.86, (u, i) => {
    const o = i % 2 ? 1 : -1;
    at.limb(s, u - 0.42, -0.27 * o, u + 0.42, 0.27 * o, 0.065, 0.065, IRON, 1.1, 0.3);
  });
  w.bar(0.29, 0.11);
  w.bar(-0.29, 0.11, IRON, 0.3);
  w.along(1.72, (u) => {
    for (const o of [-0.29, 0.29]) {
      at.limb(s, u - 0.12, o, u + 0.12, o, 0.13, 0.13, IRON, 1.2, 0.5);
      for (const d of [-0.12, 0.12]) at.ball(s, u + d, o, 0.036, EDGE, 0.8, 1);
    }
  });
}
