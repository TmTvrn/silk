/**
 * What all of this was for: a silk moth. A heavy furred body that the wings can
 * hardly lift, so it falls a little on every upstroke and is thrown up on the down.
 */
import { distance, lerp } from "../../shared/math.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { PALE } from "../palette.ts";
import { Frame } from "./frame.ts";

/** What a moth is made of: the cloth of the wings, the hem of them, and the fur. */
export interface Coat {
  wing: Rgb;
  hem: Rgb;
  fur: Rgb;
}
/** By lamplight. */
const LAMPLIT: Coat = { wing: [0.68, 0.635, 0.575], hem: [0.36, 0.27, 0.2], fur: [0.78, 0.735, 0.67] };
/** With the sun behind it: the light comes through the wings and goes round the fur. */
export const SUNLIT: Coat = { wing: [0.6, 0.385, 0.205], hem: [0.17, 0.09, 0.055], fur: [0.44, 0.31, 0.215] };

const at = new Frame();

/**
 * One moth. `spread` 0 is a wet crumple on the back and 1 fully open; `beat` is the
 * angle of the wingbeat in radians, two pi to a beat; `alpha` lets it be far away;
 * `lean` is how far over it is; `coat` is what light it is seen in.
 */
export function drawMoth(s: ShapeBatch, x: number, y: number, scale: number, spread: number, beat: number, alpha: number, lean = 0, coat = LAMPLIT): void {
  const { wing: cloth, hem, fur } = coat;
  const k = scale;
  // Far off, nobody counts the hairs.
  const fine = k > 0.8;
  const cos = Math.cos(lean);
  const sin = Math.sin(lean);
  const stroke = beat + 0.35 * Math.sin(beat);
  const by = y - Math.sin(stroke) * 0.16 * k * spread;
  at.set(x, by, lean, k);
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
    const rx = at.X(o * 0.13, hind ? 0.14 : 0.42);
    const ry = at.Y(o * 0.13, hind ? 0.14 : 0.42);
    const lx = o * c * len * wide * lerp(1.9, 1, spread);
    const ly = n * len * lerp(0.62, 1, spread);
    const dx = -o * n * deep * 0.5 * wide;
    const dy = c * deep;
    s.wing(
      rx, ry, lx * cos - ly * sin, lx * sin + ly * cos, dx * cos - dy * sin, dx * sin + dy * cos,
      hind, 1 - spread, flex, o * 2.1, hind ? mix3(cloth, hem, 0.12) : cloth, alpha
    );
  };
  for (const o of [-1, 1]) wing(o, true, 0.45);
  for (const o of [-1, 1]) wing(o, false, 0);

  // The abdomen hangs, and swings behind the stroke. All fur: the rings only show as parting.
  const tail = Math.sin(beat - 1.1) * 0.09 * spread;
  const hair = (hx: number, hy: number, a: number, l: number, c: Rgb): void => {
    at.limb(s, hx, hy, hx + Math.cos(a) * l, hy + Math.sin(a) * l, 0.062 * k, 0.012 * k, c, 0.1, 0, 0.2, alpha);
  };
  const rings = fine ? 6 : 3;
  for (let i = rings; i >= 0; i--) {
    const u = i / rings;
    // Over it goes, and the tail comes after.
    const cx = Math.sin(beat - 0.6) * 0.05 * u - lean * 0.28 * u * u;
    const cy = 0.16 - u * 1.16 - tail * u;
    const r = 0.31 - 0.17 * u * u;
    at.ball(s, cx, cy, r * k, mix3(fur, hem, 0.12 + 0.12 * u), 0.1, 0, 0.14, alpha);
    if (fine) for (let h = -3; h <= 3; h++) hair(cx + h * r * 0.27, cy - r * 0.35, -1.57 + h * 0.24, 0.19 - 0.05 * u, mix3(fur, h % 2 ? cloth : hem, 0.3));
  }
  // A ruff you would want to put your face in.
  const ruff = fine ? 44 : 9;
  for (let i = 0; i < ruff; i++) {
    const u = 1 - (i + 0.5) / ruff;
    const a = i * 2.399 + Math.sin(beat - 0.9) * 0.06;
    const r = Math.sqrt(u) * 0.36;
    hair(Math.cos(a) * r, 0.38 + Math.sin(a) * r * 0.9, a - 0.25 * Math.cos(a), 0.13 + 0.12 * u, mix3(fur, i % 3 ? cloth : PALE, 0.35));
  }
  const hy = 0.76;
  at.ball(s, 0, hy, 0.2 * k, mix3(fur, cloth, 0.5), 0.1, 0, 0.14, alpha);
  for (let h = -3; h <= 3; h++) hair(h * 0.05, hy + 0.12, 1.57 - h * 0.32, 0.17, fur);
  for (const o of [-1, 1]) {
    at.ball(s, o * 0.17, hy - 0.01, 0.075 * k, [0.02, 0.015, 0.02], 0.2, 0.9, 0, alpha);
    // Antennae like two ferns.
    let px = o * 0.07;
    let py = hy + 0.17;
    const quiver = Math.sin(beat * 2 + o) * 0.02 * spread;
    const joints = fine ? 9 : 3;
    for (let i = 1; i <= joints; i++) {
      const u = i / joints;
      const qx = o * (0.07 + 0.78 * Math.pow(u, 0.85) * lerp(0.55, 1, spread));
      const qy = hy + 0.17 + 0.62 * u - 0.34 * u * u + quiver * u;
      at.line(s, px, py, qx, qy, 0.032 * k, 0.022 * k, mix3(cloth, hem, 0.8), alpha);
      const d = distance(qx - px, qy - py) || 1;
      const ux = (qx - px) / d;
      const uy = (qy - py) / d;
      const l = 0.25 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.92 + 0.12) * lerp(0.4, 1, spread);
      if (fine) for (const e of [-1, 1]) at.line(s, qx, qy, qx + (ux * 0.55 - uy * e) * l, qy + (uy * 0.55 + ux * e) * l, 0.024 * k, 0.01 * k, mix3(cloth, hem, 0.55), 0.9 * alpha);
      px = qx;
      py = qy;
    }
  }
}
