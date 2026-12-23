import { lerp } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, GOLD, INK, PALE } from "../../palette.ts";
import type { Frame } from "../frame.ts";

const SIDES = [-1, 1] as const;
const CLOTH: Rgb = mix3([0.68, 0.635, 0.575], GOLD, 0.2);
const DOWN: Rgb = mix3([0.78, 0.7, 0.58], GOLD, 0.12);
const FACE: Rgb = [0.05, 0.036, 0.034];

/** What shows on its face, all 0 to 1. */
export interface Look {
  readonly clock: number;
  dismay: number;
  shy: number;
  pride: number;
  doze: number;
  dread: number;
  blink: number;
  gazeX: number;
  gazeY: number;
  /** Patting itself on the belly. */
  pat: number;
}

/** Four wings from the shoulders at (0, v). `beat` is where they are in the stroke, `effort` how far they swing, `fold` how nearly they are shut. */
export function drawWings(s: ShapeBatch, at: Frame, v: number, size: number, beat: number, effort: number, fold: number, alpha: number): void {
  const swing = lerp(0.5, 0.86, effort);
  for (const hind of [true, false]) {
    for (const o of SIDES) {
      // Down fast, up slow, and the hind pair after the fore.
      const p = beat - (hind ? 0.7 : 0);
      const stroke = p + 0.4 * Math.sin(p);
      const a = lerp((hind ? -0.16 : 0.3) + Math.sin(stroke) * swing * (hind ? 0.7 : 1), hind ? -1.0 : -0.72, fold);
      const len = (hind ? 1.45 : 2.0) * size;
      // Seen edge-on in the middle of the stroke.
      const wide = lerp(0.82 + 0.18 * Math.cos(stroke), 0.62, fold);
      const c = Math.cos(a);
      const n = Math.sin(a);
      const deep = len * lerp(0.92, 0.7, fold);
      const u = o * lerp(0.12, 0.34, fold);
      const tx = o * c * len * wide;
      const ty = n * len;
      const ex = -o * n * deep * 0.55;
      const ey = c * deep;
      const x = at.X(u, v);
      const y = at.Y(u, v);
      s.wing(x, y, at.X(u + tx, v + ty) - x, at.Y(u + tx, v + ty) - y, at.X(u + ex, v + ey) - x, at.Y(u + ex, v + ey) - y, hind, fold * 0.25, Math.sin(stroke - 0.9) * 0.24 * (1 - fold), o * 2.1, CLOTH, alpha);
    }
  }
}

/** Head, ruff, feelers and hands, with the neck at (0, v). */
export function drawGrubHead(s: ShapeBatch, at: Frame, v: number, k: number, look: Look): void {
  // A ruff, for warmth.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.06 + (0.88 * i) / 8);
    const l = (0.33 + (i % 2) * 0.05) * k;
    at.limb(s, Math.cos(a) * 0.16 * k, v + (0.02 + Math.sin(a) * 0.05) * k, Math.cos(a) * l * 1.12, v + (Math.sin(a) * 0.3 - 0.12) * l, 0.085 * k, 0.03 * k, DOWN, 0.2, 0, 0.2);
  }
  const chin = look.pride * 0.07 - look.dismay * 0.03 - look.doze * 0.08;
  const hu = look.gazeX * 0.05 * k;
  const hv = v + (0.29 + chin) * k;
  drawFeelers(s, at, hu, hv, k, look);
  at.limb(s, hu - 0.03 * k, hv, hu + 0.03 * k, hv, 0.29 * k, 0.29 * k, FACE, 1.1, 0.55);
  drawEyes(s, at, hu, hv, k, look);
  drawHands(s, at, v, hu, hv, k, look);
}

/** Two ferns: up when it is pleased with itself, down when it is not. */
function drawFeelers(s: ShapeBatch, at: Frame, hu: number, hv: number, k: number, look: Look): void {
  const droop = Math.max(look.dismay * 0.8, look.shy, look.doze * 0.8, look.dread) - look.pride * 0.35;
  for (const o of SIDES) {
    let pu = hu + o * 0.1 * k;
    let pv = hv + 0.24 * k;
    const quiver = Math.sin(look.clock * 11 + o) * 0.03 * (1 + look.dismay * 2);
    for (let i = 1; i <= 4; i++) {
      const a = 1.15 - droop * 0.5 - i * (0.24 + droop * 0.34) + quiver * i;
      const l = 0.21 * k;
      const nu = pu + o * Math.cos(a) * l;
      const nv = pv + Math.sin(a) * l;
      at.line(s, pu, pv, nu, nv, 0.03 * k, 0.026 * k, FACE, 1);
      if (i > 1) for (const e of SIDES) at.line(s, nu, nv, nu + (o * Math.cos(a) * 0.6 - Math.sin(a) * e * 0.9) * 0.13 * k, nv + (Math.sin(a) * 0.6 + o * Math.cos(a) * e * 0.9) * 0.13 * k, 0.022 * k, 0.01 * k, BONE, 0.75);
      pu = nu;
      pv = nv;
    }
  }
}

function drawEyes(s: ShapeBatch, at: Frame, hu: number, hv: number, k: number, look: Look): void {
  const proud = look.pride * (1 - look.dismay);
  const lids = Math.max(Math.sin(look.blink * Math.PI), look.doze, proud * 0.55);
  const wide = 0.108 * (1 + 0.28 * look.dismay + 0.2 * look.dread) * k;
  const gu = at.inwardX(look.gazeX, look.gazeY);
  const gv = at.inwardY(look.gazeX, look.gazeY);
  for (const o of SIDES) {
    const u = hu + o * 0.135 * k;
    const v = hv + 0.01 * k;
    if (lids > 0.8) {
      // Shut, and quite content about it.
      at.line(s, u - 0.09 * k, v - o * 0.012 * k, u - 0.035 * k, v - 0.045 * k, 0.017 * k, 0.017 * k, PALE, 0.7);
      at.line(s, u - 0.035 * k, v - 0.045 * k, u + 0.035 * k, v - 0.045 * k, 0.017 * k, 0.017 * k, PALE, 0.7);
      at.line(s, u + 0.035 * k, v - 0.045 * k, u + 0.09 * k, v + o * 0.012 * k, 0.017 * k, 0.017 * k, PALE, 0.7);
      continue;
    }
    at.ball(s, u, v, wide, PALE, 0.1, 0.3, 0.55);
    at.ball(s, u + gu * 0.045 * k, v + gv * 0.045 * k, wide * (0.56 - 0.14 * look.dismay), INK, 0, 0.8);
    at.ball(s, u + 0.03 * k, v + 0.04 * k, wide * 0.2, PALE, 0, 0, 1);
    // Lids come down from the top; brows go up in the middle.
    if (lids > 0.05) at.limb(s, u - wide * 0.8, v + wide * (1.35 - lids), u + wide * 0.8, v + wide * (1.35 - lids), wide * 0.72, wide * 0.72, FACE, 0.6, 0.3);
    const worry = Math.max(look.dismay, look.dread);
    if (worry > 0.1) at.line(s, u - o * 0.06 * k, v + (0.15 + worry * 0.05) * k, u + o * 0.1 * k, v + 0.12 * k, 0.024 * k, 0.016 * k, DOWN, 0.9 * worry);
  }
}

/** Wringing them, over its eyes, or on its hips. */
function drawHands(s: ShapeBatch, at: Frame, v: number, hu: number, hv: number, k: number, look: Look): void {
  const fret = Math.sin(look.clock * 13) * 0.05 * look.dismay;
  for (const o of SIDES) {
    let eu = o * 0.42;
    let ev = -0.2;
    let fu = o * 0.24 + fret * o;
    let fv = -0.3;
    const go = (a: number, b: number, c: number, d: number, w: number): void => {
      eu = lerp(eu, a, w);
      ev = lerp(ev, b, w);
      fu = lerp(fu, c, w);
      fv = lerp(fv, d, w);
    };
    go(o * 0.4, -0.12, o * 0.05 + fret, -0.12 + fret * o, look.dismay);
    go(o * 0.56, -0.12, o * 0.34, -0.34, look.pride);
    go(o * 0.42, 0.16, (hu / k) + o * 0.12, (hv - v) / k + 0.01, Math.min(1, look.shy * 1.6));
    const slap = Math.abs(Math.sin(look.clock * 9)) * 0.12;
    go(o * 0.58, -0.3, o * 0.3, -0.62 - slap, look.pat);
    at.limb(s, o * 0.17 * k, v - 0.02 * k, eu * k, v + ev * k, 0.055 * k, 0.045 * k, FACE, 1.1, 0.3);
    at.limb(s, eu * k, v + ev * k, fu * k, v + fv * k, 0.045 * k, 0.03 * k, FACE, 1.1, 0.3);
    if (look.shy > 0.3) at.ball(s, fu * k, v + fv * k, 0.05 * k, FACE, 1, 0.3);
  }
}
