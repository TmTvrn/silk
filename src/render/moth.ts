/**
 * What all of this was for: a silk moth. A heavy furred body that the wings can
 * hardly lift, so it falls a little on every upstroke and is thrown up on the down.
 */
import { BONE, PALE, mix3 } from "./palette.ts";
import type { Rgb, Shapes } from "./shapes.ts";

const CREAM: Rgb = [0.86, 0.77, 0.63];
const HEM: Rgb = [0.55, 0.42, 0.3];
const FUR: Rgb = [0.93, 0.87, 0.77];

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/**
 * One moth. `spread` 0 is a wet crumple on the back and 1 fully open; `beat` is the
 * angle of the wingbeat in radians, two pi to a beat; `alpha` lets it be far away.
 */
export function drawMoth(s: Shapes, x: number, y: number, scale: number, spread: number, beat: number, alpha: number): void {
  const k = scale;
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

  // The abdomen hangs, and swings behind the stroke.
  const tail = Math.sin(beat - 1.1) * 0.07 * spread;
  for (let i = 6; i >= 0; i--) {
    const u = i / 6;
    const cx = x + Math.sin(beat * 0.5 + u) * 0.02 * k;
    const cy = by + (0.12 - u * 1.12 - tail * u) * k;
    const r = (0.27 - 0.14 * u * u) * k;
    s.ball(cx, cy, r, i % 2 ? mix3(FUR, HEM, 0.35) : FUR, 0.35, 0.02, 0.08, alpha);
    for (const o of [-1, 1]) s.line(cx + o * r * 0.75, cy, cx + o * (r + 0.07 * k), cy - 0.09 * k, 0.035 * k, 0.012 * k, FUR, 0.8 * alpha);
  }
  // A ruff you would want to put your face in.
  for (let i = 0; i < 26; i++) {
    const a = i * 2.399;
    const r = Math.sqrt((i + 0.5) / 26) * 0.3 * k;
    const tx = x + Math.cos(a) * r;
    const ty = by + 0.4 * k + Math.sin(a) * r * 0.95;
    const l = 0.17 * k;
    const c = mix3(FUR, i % 3 ? CREAM : PALE, 0.5);
    s.limb(tx, ty, tx + Math.cos(a) * l * 0.75, ty + Math.sin(a) * l * 0.6 - l * 0.3, 0.12 * k, 0.03 * k, c, 0.35, 0, 0.1, alpha);
  }
  const hy = by + 0.84 * k;
  s.ball(x, hy, 0.23 * k, mix3(FUR, CREAM, 0.3), 0.4, 0.05, 0.1, alpha);
  for (const o of [-1, 1]) {
    s.ball(x + o * 0.155 * k, hy + 0.02 * k, 0.088 * k, [0.02, 0.015, 0.02], 0.2, 0.9, 0, alpha);
    // Antennae like two ferns.
    let px = x + o * 0.07 * k;
    let py = hy + 0.17 * k;
    const quiver = Math.sin(beat * 2 + o) * 0.02 * spread;
    for (let i = 1; i <= 9; i++) {
      const u = i / 9;
      const qx = x + o * (0.07 + 0.78 * Math.pow(u, 0.85) * lerp(0.55, 1, spread)) * k;
      const qy = hy + (0.17 + 0.62 * u - 0.34 * u * u + quiver * u) * k;
      s.line(px, py, qx, qy, 0.026 * k, 0.018 * k, mix3(BONE, HEM, 0.4), alpha);
      const d = Math.hypot(qx - px, qy - py) || 1;
      const ux = (qx - px) / d;
      const uy = (qy - py) / d;
      const l = 0.25 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.92 + 0.12) * k * lerp(0.4, 1, spread);
      for (const e of [-1, 1]) s.line(qx, qy, qx + (ux * 0.55 - uy * e) * l, qy + (uy * 0.55 + ux * e) * l, 0.017 * k, 0.006 * k, mix3(BONE, HEM, 0.25), 0.9 * alpha);
      px = qx;
      py = qy;
    }
  }
}
