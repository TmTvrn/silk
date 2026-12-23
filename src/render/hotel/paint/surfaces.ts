/** Stone and its mouldings, and what she has hung on it. What time has done to it is in age.ts. */
import type { Job } from "../../../shared/job.ts";
import type { Ink, Pad } from "./pad.ts";
import type { Pigment } from "./pigments.ts";
import { SILK } from "./pigments.ts";
import { BACK_WIDTH } from "./sizes.ts";

/** Coursed blocks, no two from quite the same quarry. */
export function masonry(p: Pad, x0: number, x1: number, bw: number, bh: number, base: number, jitter: number, stones: readonly Pigment[]): void {
  const rows = Math.round(p.uh / bh);
  for (let r = 0; r < rows; r++) {
    const y = r * bh;
    const off = (r % 2) * bw * 0.5;
    for (let x = x0 - bw + off; x < x1; x += bw) {
      const l = Math.max(x0, x);
      const e = Math.min(x1, x + bw);
      if (e - l < 0.05) continue;
      const h = base + (p.rng.next() - 0.5) * jitter;
      const a = 0.42 + (p.rng.next() - 0.5) * 0.16;
      const m = 0.035;
      const path = new Path2D();
      path.roundRect(l + m, y + m, e - l - m * 2, bh - m * 2, 0.05);
      p.fill(path, { h, a, t: p.rng.pick(stones) });
      if (p.rng.next() < 0.13) p.fill(path, { h: h - 0.1, a: a * 0.7 }, 0.8);
    }
  }
}

/** Sagging abandoned silk between two points. */
export function strand(p: Pad, ax: number, ay: number, bx: number, by: number, sag: number, w: number, alpha: number): void {
  const path = new Path2D();
  path.moveTo(ax, ay);
  path.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag * 2, bx, by);
  p.stroke(path, w, { h: 0.95, a: 1, t: SILK }, alpha);
}

export function cobweb(p: Pad, x: number, y: number, r: number, from: number, to: number, alpha: number): void {
  const spokes = 6;
  const ends: [number, number][] = [];
  for (let i = 0; i <= spokes; i++) {
    const a = from + ((to - from) * i) / spokes;
    const len = r * (0.75 + p.rng.next() * 0.4);
    ends.push([x + Math.cos(a) * len, y + Math.sin(a) * len]);
    strand(p, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 0.05, 0.035, alpha);
  }
  for (let k = 1; k < 5; k++) {
    const t = k / 5 + p.rng.next() * 0.05;
    for (let i = 0; i < spokes; i++) {
      const [ax, ay] = ends[i] as [number, number];
      const [bx, by] = ends[i + 1] as [number, number];
      strand(p, x + (ax - x) * t, y + (ay - y) * t, x + (bx - x) * t, y + (by - y) * t, 0.1 * t, 0.026, alpha * 0.8);
    }
  }
}

/** A doorway stepped in at its top corners, as cinemas had them. */
export function shoulder(cx: number, top: number, bottom: number, w: number, r: number): Path2D {
  const q = new Path2D();
  q.moveTo(cx - w, bottom);
  q.lineTo(cx - w, top + r);
  q.lineTo(cx - w + r, top);
  q.lineTo(cx + w - r, top);
  q.lineTo(cx + w, top + r);
  q.lineTo(cx + w, bottom);
  q.closePath();
  return q;
}
/** A tall arch with a round head. */
export function round(cx: number, top: number, bottom: number, w: number): Path2D {
  const q = new Path2D();
  q.moveTo(cx - w, bottom);
  q.lineTo(cx - w, top + w);
  q.arc(cx, top + w, w, Math.PI, 0);
  q.lineTo(cx + w, bottom);
  q.closePath();
  return q;
}

/** The ledge between two storeys. Its top is 0.95 above `y`: they walk along it. */
export function ledge(p: Pad, y: number, t: Pigment, x0 = 0, x1 = BACK_WIDTH): void {
  p.rect(x0, y - 0.75, x1 - x0, 1.5, { h: 0.55, a: 0.46, e: 0, t });
  p.rect(x0, y - 0.95, x1 - x0, 0.3, { h: 0.78, a: 0.55, e: 0 });
  p.rect(x0, y + 0.5, x1 - x0, 0.16, { h: 0.72, a: 0.52, e: 0 });
  for (let x = x0 + 0.5; x < x1; x += 1) p.rect(x - 0.22, y - 0.42, 0.44, 0.66, { h: 0.68, a: 0.5 });
  p.fade("C", x0, y + 0.75, x1 - x0, 1.6, 0, 0.42, 0);
}

/** A stem that could not leave without one more curl. The hotel was built the year these were the fashion. */
export function tendril(p: Pad, x: number, y: number, size: number, flip: number, ink: Ink): void {
  const k = size * flip;
  const at = (u: number, v: number): [number, number] => [x + k * u, y - size * v];
  const stem = new Path2D();
  stem.moveTo(x, y);
  stem.bezierCurveTo(...at(0.1, 0.7), ...at(0.9, 0.5), ...at(0.86, 1.05));
  stem.bezierCurveTo(...at(0.82, 1.5), ...at(0.3, 1.36), ...at(0.42, 1.08));
  stem.bezierCurveTo(...at(0.5, 0.92), ...at(0.68, 1.04), ...at(0.6, 1.16));
  p.stroke(stem, 0.08 * size, ink);
  const leaf = new Path2D();
  leaf.moveTo(...at(0.3, 0.52));
  leaf.bezierCurveTo(...at(0.1, 0.66), ...at(-0.06, 0.96), ...at(0.04, 1.2));
  leaf.bezierCurveTo(...at(0.2, 1), ...at(0.3, 0.76), ...at(0.3, 0.52));
  p.fill(leaf, ink);
}

/** Her housekeeping, over whatever was there. */
export function* silkOver(p: Pad, k: number, w: number): Job<void> {
  const cx = w / 2;
  const n = Math.round(k * 26);
  for (let i = 0; i < n; i++) {
    const side = p.rng.next() < 0.5 ? -1 : 1;
    const y = p.rng.range(0, p.uh);
    const ax = cx + side * p.rng.range(7, w / 2);
    const bx = cx - side * p.rng.range(-3, w / 2);
    const by = y + p.rng.range(-5, 6);
    const sag = p.rng.range(0.2, 1.6);
    p.wrap(() => strand(p, ax, y, bx, by, sag, 0.03, 0.2 + 0.35 * k));
    if (i % 6 === 5) yield;
  }
  for (let i = 0; i < Math.round(k * 7); i++) {
    const side = i % 2 ? 1 : -1;
    cobweb(p, cx + side * p.rng.range(8, 10), p.rng.range(4, p.uh - 4), p.rng.range(2, 4), side > 0 ? 1.7 : 0.05, side > 0 ? 3.1 : 1.45, 0.25 + 0.3 * k);
    yield;
  }
}
