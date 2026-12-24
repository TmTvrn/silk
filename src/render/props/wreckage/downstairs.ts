/** What is broken across the shaft on the first four floors. */
import type { Rgb } from "../../engine/colour.ts";
import { BONE, PALE } from "../../palette.ts";
import { EDGE, IRON, quirk } from "./ironwork.ts";
import type { Span } from "./span.ts";

const BRASS: Rgb = [0.15, 0.108, 0.055];
const VELVET: Rgb = [0.12, 0.034, 0.045];
const POLE: Rgb = [0.085, 0.062, 0.05];
const SHEET: Rgb = [0.135, 0.145, 0.185];
const SHADOW: Rgb = [0.075, 0.08, 0.11];
const HEM: Rgb = [0.3, 0.32, 0.38];
const COPPER: Rgb = [0.14, 0.062, 0.032];
const GILT: Rgb = [0.1, 0.066, 0.036];
const CRYSTAL: Rgb = [0.24, 0.2, 0.23];
const WAX: Rgb = [BONE[0] * 0.42, BONE[1] * 0.4, BONE[2] * 0.4];

const FOLDS = [-0.23, -0.05, 0.16];
/** The towel being drawn: where it hangs, how it leans, and how the air has it. */
const fall = { u: 0, lean: 0, lift: 0 };

/** Lobby: a joist, riveted, with the scrollwork still on it and a length of the velvet rope they kept people back with. */
export function joist(w: Span): void {
  const { s, at } = w;
  w.along(5.2, (u, i) => {
    if (i % 2) return;
    // The rope hangs in a swag, and the swag swings.
    const a = w.hang(i);
    let pu = u - 1.15;
    let pv = -0.34;
    for (let k = 1; k <= 6; k++) {
      const x = (k / 6) * 2 - 1;
      const deep = (1 - x * x) * 0.62;
      const nu = u + x * 1.15 + Math.sin(a) * deep;
      const nv = -0.34 - Math.cos(a) * deep;
      s.tube(at.X(pu, pv), at.Y(pu, pv), at.X(nu, nv), at.Y(nu, nv), 0.075, 0.075, VELVET, 0.7, 0.3);
      pu = nu;
      pv = nv;
    }
    for (const o of [-1.15, 1.15]) at.ball(s, u + o, -0.36, 0.1, BRASS, 1.2, 1);
  });
  at.limb(s, -w.half, 0, w.half, 0, 0.2, 0.2, [0.03, 0.029, 0.038], 0.3, 0.1);
  w.bar(0.24, 0.1);
  w.bar(-0.24, 0.1, IRON, 0.25);
  w.along(1.3, (u, i) => {
    at.ball(s, u, 0.03, 0.075, IRON, 1.3, 1);
    if (i % 3 !== 1) return;
    // A whiplash curl, from when this was a hotel.
    let pu = u + 0.3;
    let pv = -0.12;
    for (let k = 1; k <= 5; k++) {
      const t = k * 0.95;
      const r = 0.2 - k * 0.026;
      const nu = u + 0.42 + Math.sin(t) * r * 1.3;
      const nv = 0.02 - Math.cos(t) * r;
      at.line(s, pu, pv, nu, nv, 0.03, 0.026, BRASS, 1);
      pu = nu;
      pv = nv;
    }
  });
}

/** Linen: the pole off a curtain, or off a line, with some of the wash. */
export function curtainPole(w: Span): void {
  const { s, at } = w;
  w.along(1.7, (u, i) => {
    if (quirk(w.id, i) < 0.36) return;
    drawTowel(w, u, i);
    for (const o of [-0.3, 0.32]) at.limb(s, u + o, 0.2, u + o * 1.04, -0.32, 0.045, 0.055, [0.17, 0.12, 0.08], 0.9, 0.2);
  });
  w.bar(0, 0.23, POLE, 0.45);
  w.along(1.15, (u, i) => {
    // Rings, slid along to wherever they were last pushed.
    const x = u + w.light.at * 0.35 * (quirk(w.id, i + 30) - 0.2);
    at.limb(s, x - 0.03, 0.29, x + 0.03, -0.29, 0.05, 0.05, [0.12, 0.09, 0.07], 1.3, 0.7);
  });
}

/** It swings from the top, and the hem comes after. */
function drawTowel(w: Span, u: number, i: number): void {
  const { s, at } = w;
  fall.u = u;
  fall.lean = Math.sin(w.hang(i, true));
  fall.lift = w.light.speed * 0.05 + Math.sin(w.clock * 1.6 + i) * 0.04 * w.sway;
  const long = 0.62 + quirk(w.id, i + 9) * 0.34;
  // Wide strips laid edge to edge, the hem in points where it has gone.
  for (let k = -2; k <= 2; k++) {
    const l = long * (0.94 + 0.12 * quirk(w.id, i * 5 + k + 200));
    drawFall(w, k * 0.15, 0, l * 0.5, 0.095, 0.1, SHEET);
    drawFall(w, k * 0.15, l * 0.5, l, 0.1, 0.075, SHEET);
    drawFall(w, k * 0.15 + 0.03, l * 0.9, l + 0.2 * quirk(w.id, i * 9 + k), 0.06, 0.008, SHEET);
  }
  // Folds, a stripe for the hotel, and the light on the edge of it.
  for (const o of FOLDS) drawFall(w, o, 0.05, long * 0.92, 0.022, 0.05, SHADOW);
  drawFall(w, -0.33, 0.04, long * 0.9, 0.014, 0.012, HEM);
  const v = long * 0.72;
  const x = u + fall.lean * v + fall.lift * v * v;
  at.line(s, x - 0.36, -0.1 - v, x + 0.36, -0.1 - v, 0.026, 0.026, HEM, 0.5);
}

/** A strip of the towel in hand, `o` along from its middle, between two depths. */
function drawFall(w: Span, o: number, from: number, to: number, r0: number, r1: number, c: Rgb): void {
  const { u, lean, lift } = fall;
  w.at.line(w.s, u + o + lean * from + lift * from * from, -0.1 - from, u + o * 1.06 + lean * to + lift * to * to, -0.1 - to, r0, r1, c, 1);
}

/** Kitchens: a rail, and what they hung on it. */
export function meatRail(w: Span): void {
  const { s, at } = w;
  w.along(1.45, (u, i) => {
    const what = Math.floor(quirk(w.id, i + 3) * 4);
    if (what === 3) return;
    const a = w.hang(i);
    const c = Math.cos(a);
    const n = Math.sin(a);
    // Along it, and down it, from where it hangs.
    const X = (x: number, d: number): number => u + x * c + d * n;
    const Y = (x: number, d: number): number => -0.12 + x * n - d * c;
    at.limb(s, u, 0.2, u, -0.14, 0.045, 0.045, IRON, 1.6, 1);
    if (what === 0) {
      // A hook, with nothing on it.
      at.limb(s, X(0, 0), Y(0, 0), X(0, 0.5), Y(0, 0.5), 0.05, 0.055, IRON, 1.7, 1);
      at.limb(s, X(0, 0.5), Y(0, 0.5), X(0.16, 0.72), Y(0.16, 0.72), 0.055, 0.05, IRON, 1.7, 1);
      at.limb(s, X(0.16, 0.72), Y(0.16, 0.72), X(0.32, 0.5), Y(0.32, 0.5), 0.05, 0.012, IRON, 1.7, 1.2);
    } else if (what === 1) {
      // A ladle.
      at.limb(s, X(0, 0), Y(0, 0), X(0, 0.62), Y(0, 0.62), 0.032, 0.036, IRON, 1.7, 1);
      at.limb(s, X(-0.07, 0.74), Y(-0.07, 0.74), X(0.09, 0.74), Y(0.09, 0.74), 0.15, 0.15, IRON, 1.5, 1.2);
    } else {
      // A pan, bottom out.
      at.limb(s, X(0, 0), Y(0, 0), X(0, 0.42), Y(0, 0.42), 0.045, 0.045, IRON, 1.5, 0.8);
      at.ball(s, X(0, 0.7), Y(0, 0.7), 0.29, COPPER, 1.3, 0.9);
      at.ball(s, X(0.01, 0.71), Y(0.01, 0.71), 0.2, [0.09, 0.04, 0.024], 0.7, 0.7);
    }
  });
  w.bar(0.14, 0.15);
  w.bar(-0.2, 0.085, IRON, 0.35);
  w.along(2.6, (u) => at.limb(s, u, 0.28, u, -0.28, 0.1, 0.08, IRON, 1.2, 0.5));
}

/** What is left of the chandelier's own. */
export function crystals(w: Span): void {
  w.along(2.3, (u, i) => {
    for (const j of [0, 1]) drawDrops(w, u + (j ? 0.72 : -0.72), i * 2 + j);
  });
}

/** Ballroom: an arm of the big chandelier. Its candles are out. */
export function chandelierArm(w: Span): void {
  const { s, at } = w;
  crystals(w);
  w.bar(0, 0.17, GILT, 0.4);
  w.along(2.3, (u) => {
    // A cup, a stub, and the wick.
    for (const o of [-1, 1]) {
      at.limb(s, u, 0, u + o * 0.42, 0.1, 0.1, 0.055, GILT, 1.2, 0.8);
      at.limb(s, u + o * 0.42, 0.1, u + o * 0.3, 0.24, 0.055, 0.03, GILT, 1.2, 0.8);
    }
    at.ball(s, u, 0, 0.29, GILT, 1.2, 0.9);
    at.ball(s, u, 0, 0.13, [0.15, 0.1, 0.055], 1, 1.4);
    at.limb(s, u, 0.26, u, 0.38, 0.1, 0.085, WAX, 0.4, 0.2);
    at.line(s, u, 0.44, u + 0.02, 0.54, 0.016, 0.012, IRON, 1);
  });
}

/** Crystals on a wire, turning to the light one at a time. */
function drawDrops(w: Span, u: number, i: number): void {
  const { s, at } = w;
  const a = w.hang(i, true);
  const long = 2 + (i % 3 ? 1 : 0);
  let pu = u;
  let pv = -0.12;
  for (let k = 1; k <= long; k++) {
    const l = 0.2 + k * 0.03;
    const nu = pu + Math.sin(a * (0.75 + k * 0.25)) * l;
    const nv = pv - Math.cos(a) * l;
    const last = k === long;
    at.line(s, pu, pv, nu, nv, 0.014, 0.014, EDGE, 0.7);
    at.limb(s, nu, nv + 0.03, nu + Math.sin(a) * 0.1, nv - (last ? 0.17 : 0.05), last ? 0.1 : 0.075, last ? 0.02 : 0.05, CRYSTAL, 1.3, 2.2, 0.06);
    pu = nu;
    pv = nv;
  }
  const g = Math.pow(Math.max(0, Math.sin(w.clock * 0.9 + i * 1.9 + a * 5)), 24) * 0.2;
  if (g < 0.01) return;
  at.line(s, pu - g, pv - 0.04, pu + g, pv - 0.04, 0.014, 0.014, PALE, 4 * g, 0.8);
  at.line(s, pu, pv - 0.04 - g, pu, pv - 0.04 + g, 0.014, 0.014, PALE, 4 * g, 0.8);
}
