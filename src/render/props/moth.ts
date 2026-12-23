/**
 * What all of this was for: a silk moth. A heavy furred body that the wings can
 * hardly lift, so it falls a little on every upstroke and is thrown up on the down.
 */
import { distance, lerp } from "../../shared/math.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { PALE } from "../palette.ts";

const CREAM: Rgb = [0.68, 0.635, 0.575];
const HEM: Rgb = [0.36, 0.27, 0.2];
const FUR: Rgb = [0.78, 0.735, 0.67];

/**
 * One moth. `spread` 0 is a wet crumple on the back and 1 fully open; `beat` is the
 * angle of the wingbeat in radians, two pi to a beat; `alpha` lets it be far away.
 */
export function drawMoth(s: ShapeBatch, x: number, y: number, scale: number, spread: number, beat: number, alpha: number): void {
  const k = scale;
  // Far off, nobody counts the hairs.
  const fine = k > 0.8;
  const stroke = beat + 0.35 * Math.sin(beat);
  const by = y - Math.sin(stroke) * 0.16 * k * spread;
  s.shade(x, by, 2.6 * k * (0.4 + 0.6 * spread), 0.34 * alpha, [0.02, 0.014, 0.01]);
  const wing = (o: number, hind: boolean, lag: number): void => {
    // Down fast, up slow; the hind pair follows the fore.
    const up = Math.cos(stroke - lag);
    const wide = lerp(0.2, 0.7 + 0.3 * up, spread);
    const len = (hind ? 2.75 : 2.95) * k;
    const deep = lerp(hind ? 0.5 : 0.62, 1, spread) * len;
    // Tips lifted at the top of the stroke, dragged at the bottom; folded down the back when wet.
    const a = lerp(-1.15, 0.05 + 0.2 * Math.sin(stroke - lag), spread) * (hind ? 0.8 : 1);
    const c = Math.cos(a);
    const n = Math.sin(a);
    const flex = Math.sin(stroke - lag - 0.8) * 0.2 * spread;
    s.wing(
      x + o * 0.13 * k, by + (hind ? 0.14 : 0.42) * k,
      o * c * len * wide * lerp(1.9, 1, spread), n * len * lerp(0.62, 1, spread), -o * n * deep * 0.5 * wide, c * deep,
      hind, 1 - spread, flex, o * 2.1, hind ? mix3(CREAM, HEM, 0.12) : CREAM, alpha
    );
  };
  for (const o of [-1, 1]) wing(o, true, 0.45);
  for (const o of [-1, 1]) wing(o, false, 0);

  // The abdomen hangs, and swings behind the stroke. All fur: the rings only show as parting.
  const tail = Math.sin(beat - 1.1) * 0.09 * spread;
  const hair = (hx: number, hy: number, a: number, l: number, c: Rgb): void => {
    s.limb(hx, hy, hx + Math.cos(a) * l, hy + Math.sin(a) * l, 0.062 * k, 0.012 * k, c, 0.1, 0, 0.2, alpha);
  };
  const rings = fine ? 6 : 3;
  for (let i = rings; i >= 0; i--) {
    const u = i / rings;
    const cx = x + Math.sin(beat - 0.6) * 0.05 * u * k;
    const cy = by + (0.16 - u * 1.16 - tail * u) * k;
    const r = (0.31 - 0.17 * u * u) * k;
    s.ball(cx, cy, r, mix3(FUR, HEM, 0.12 + 0.12 * u), 0.1, 0, 0.14, alpha);
    if (fine) for (let h = -3; h <= 3; h++) hair(cx + h * r * 0.27, cy - r * 0.35, -1.57 + h * 0.24, (0.19 - 0.05 * u) * k, mix3(FUR, h % 2 ? CREAM : HEM, 0.3));
  }
  // A ruff you would want to put your face in.
  const ruff = fine ? 44 : 9;
  for (let i = 0; i < ruff; i++) {
    const u = 1 - (i + 0.5) / ruff;
    const a = i * 2.399 + Math.sin(beat - 0.9) * 0.06;
    const r = Math.sqrt(u) * 0.36 * k;
    hair(x + Math.cos(a) * r, by + 0.38 * k + Math.sin(a) * r * 0.9, a - 0.25 * Math.cos(a), (0.13 + 0.12 * u) * k, mix3(FUR, i % 3 ? CREAM : PALE, 0.35));
  }
  const hy = by + 0.76 * k;
  s.ball(x, hy, 0.2 * k, mix3(FUR, CREAM, 0.5), 0.1, 0, 0.14, alpha);
  for (let h = -3; h <= 3; h++) hair(x + h * 0.05 * k, hy + 0.12 * k, 1.57 - h * 0.32, 0.17 * k, FUR);
  for (const o of [-1, 1]) {
    s.ball(x + o * 0.17 * k, hy - 0.01 * k, 0.075 * k, [0.02, 0.015, 0.02], 0.2, 0.9, 0, alpha);
    // Antennae like two ferns.
    let px = x + o * 0.07 * k;
    let py = hy + 0.17 * k;
    const quiver = Math.sin(beat * 2 + o) * 0.02 * spread;
    const joints = fine ? 9 : 3;
    for (let i = 1; i <= joints; i++) {
      const u = i / joints;
      const qx = x + o * (0.07 + 0.78 * Math.pow(u, 0.85) * lerp(0.55, 1, spread)) * k;
      const qy = hy + (0.17 + 0.62 * u - 0.34 * u * u + quiver * u) * k;
      s.line(px, py, qx, qy, 0.032 * k, 0.022 * k, mix3(CREAM, HEM, 0.8), alpha);
      const d = distance(qx - px, qy - py) || 1;
      const ux = (qx - px) / d;
      const uy = (qy - py) / d;
      const l = 0.25 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.92 + 0.12) * k * lerp(0.4, 1, spread);
      if (fine) for (const e of [-1, 1]) s.line(qx, qy, qx + (ux * 0.55 - uy * e) * l, qy + (uy * 0.55 + ux * e) * l, 0.024 * k, 0.01 * k, mix3(CREAM, HEM, 0.55), 0.9 * alpha);
      px = qx;
      py = qy;
    }
  }
}
