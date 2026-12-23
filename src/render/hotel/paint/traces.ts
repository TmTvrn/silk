/** What the guests brought with them. Nobody ever checked out. Everything stands on `y`, or hangs from it. */
import type { Pad } from "./pad.ts";
import type { Pigment } from "./pigments.ts";
import { BRASS, LINEN, OAK, SOOT, WALNUT } from "./pigments.ts";

/** A case, strapped, with the corners gone and a label nobody ever read. */
export function suitcase(p: Pad, x: number, y: number, w: number, h: number, t: Pigment, a = 0.42): void {
  const q = new Path2D();
  q.roundRect(x - w / 2, y - h, w, h, 0.12);
  p.wash("C", x, y, w * 0.7, 0.25, 0, 0.6);
  p.fill(q, { h: 0.72, a, e: 0, t });
  p.rect(x - w / 2, y - h * 0.56, w, 0.05, { h: 0.3, a: a * 0.5 });
  for (const s of [-0.28, 0.28]) {
    p.rect(x + w * s - 0.06, y - h, 0.12, h, { h: 0.85, a: a * 0.6, t: WALNUT });
    p.rect(x + w * s - 0.07, y - h * 0.62, 0.14, 0.12, { h: 1, a: 0.6, t: BRASS });
  }
  for (const s of [-1, 1]) for (const v of [0.08, 0.92]) p.oval(x + s * (w / 2 - 0.07), y - h * v, 0.09, 0.08, { h: 0.9, a: a * 0.75, t: BRASS });
  p.line([[x - 0.18, y - h], [x - 0.14, y - h - 0.14], [x + 0.14, y - h - 0.14], [x + 0.18, y - h]], 0.055, { h: 0.9, a: a * 0.8, t: WALNUT });
  p.rect(x - 0.02, y - h * 0.46, 0.34, 0.22, { h: 0.8, a: 0.62, t: LINEN });
}

/** For a hat with room for feelers. */
export function hatbox(p: Pad, x: number, y: number, r: number, t: Pigment, a = 0.5): void {
  p.wash("C", x, y, r * 1.4, 0.24, 0, 0.6);
  p.rect(x - r, y - r * 1.05, r * 2, r * 1.05, { h: 0.7, a, e: 0, t });
  for (let i = -2; i <= 2; i++) p.rect(x + i * r * 0.4 - r * 0.06, y - r * 0.8, r * 0.12, r * 0.8, { h: 0.74, a: a * 0.7 });
  p.rect(x - r * 1.08, y - r * 1.25, r * 2.16, r * 0.42, { h: 0.86, a: a * 1.15, t });
  p.oval(x, y - r * 1.25, r * 1.08, r * 0.2, { h: 0.95, a: a * 1.25, t });
  for (const s of [-1, 1]) p.oval(x + s * r * 0.24, y - r * 1.42, r * 0.26, r * 0.13, { h: 1, a: a * 1.3 }, 1, s * 0.5);
}

/** Put out to be cleaned, in sixes. The last one never came off. */
export function shoes(p: Pad, x: number, y: number, k: number, n = 6, a = 0.34): void {
  for (let i = 0; i < n; i++) {
    const at = x + (i + Math.floor(i / 2) * 0.35) * k * 0.62;
    const q = new Path2D();
    q.moveTo(at, y);
    q.lineTo(at, y - k * 0.42);
    q.quadraticCurveTo(at + k * 0.12, y - k * 0.5, at + k * 0.24, y - k * 0.42);
    q.quadraticCurveTo(at + k * 0.28, y - k * 0.2, at + k * 0.56, y - k * 0.16);
    q.quadraticCurveTo(at + k * 0.62, y - k * 0.06, at + k * 0.58, y);
    q.closePath();
    p.fill(q, { h: 0.8, a, e: 0, t: WALNUT });
    p.oval(at + k * 0.12, y - k * 0.42, k * 0.1, k * 0.035, { h: 0.1, a: 0.05 });
    p.line([[at + k * 0.3, y - k * 0.24], [at + k * 0.5, y - k * 0.13]], k * 0.04, { h: 1, a: a * 2 });
  }
}

/** A good coat, with four sleeves, on a hook. */
export function coat(p: Pad, x: number, y: number, k: number, t: Pigment, a = 0.34): void {
  p.line([[x, y - 0.2 * k], [x, y + 0.1 * k]], 0.09 * k, { h: 1, a: 0.55, t: BRASS });
  const sleeve = (s: number, dy: number, l: number): void => {
    p.line([[x + s * 0.44 * k, y + dy * k], [x + s * 0.72 * k, y + (dy + l * 0.5) * k], [x + s * 0.66 * k, y + (dy + l) * k]], 0.26 * k, { h: 0.62, a: a * 0.9, e: 0, t });
    p.line([[x + s * 0.38 * k, y + dy * k], [x + s * 0.64 * k, y + (dy + l * 0.5) * k]], 0.06 * k, { h: 0.9, a: a * 1.35 }, 0.7);
  };
  for (const s of [-1, 1]) {
    sleeve(s, 0.95, 1.1);
    sleeve(s, 0.4, 1.3);
  }
  const q = new Path2D();
  q.moveTo(x - 0.14 * k, y + 0.06 * k);
  q.quadraticCurveTo(x - 0.62 * k, y + 0.24 * k, x - 0.46 * k, y + 1 * k);
  q.quadraticCurveTo(x - 0.4 * k, y + 1.8 * k, x - 0.62 * k, y + 2.7 * k);
  q.lineTo(x + 0.62 * k, y + 2.7 * k);
  q.quadraticCurveTo(x + 0.4 * k, y + 1.8 * k, x + 0.46 * k, y + 1 * k);
  q.quadraticCurveTo(x + 0.62 * k, y + 0.24 * k, x + 0.14 * k, y + 0.06 * k);
  q.closePath();
  p.fill(q, { h: 0.7, a, e: 0, t });
  p.line([[x, y + 0.3 * k], [x + 0.03 * k, y + 2.7 * k]], 0.05 * k, { h: 0.25, a: a * 0.4 });
  for (const s of [-1, 1]) p.line([[x + s * 0.12 * k, y + 0.12 * k], [x + s * 0.24 * k, y + 0.6 * k], [x, y + 1 * k]], 0.09 * k, { h: 0.95, a: a * 1.4 });
  for (let i = 0; i < 4; i++) p.oval(x + 0.14 * k, y + (1.15 + i * 0.32) * k, 0.045 * k, 0.045 * k, { h: 1, a: 0.6, t: BRASS });
}

/** A cricket's fiddle. It is in tune. */
export function fiddle(p: Pad, x: number, y: number, k: number, turn = 0): void {
  p.at(x, y, () => {
    const wood = { h: 0.8, a: 0.44, e: 0, t: OAK };
    p.oval(0, 0.36 * k, 0.4 * k, 0.4 * k, wood);
    p.oval(0, -0.28 * k, 0.31 * k, 0.34 * k, wood);
    p.rect(-0.24 * k, -0.2 * k, 0.48 * k, 0.4 * k, wood);
    for (const s of [-1, 1]) {
      p.oval(s * 0.34 * k, 0.02 * k, 0.12 * k, 0.17 * k, { h: 0.3, a: 0.16, t: SOOT });
      p.line([[s * 0.15 * k, 0.1 * k], [s * 0.19 * k, 0.26 * k], [s * 0.14 * k, 0.4 * k]], 0.035 * k, { h: 0.1, a: 0.06 });
    }
    p.rect(-0.05 * k, -1.35 * k, 0.1 * k, 1.75 * k, { h: 0.95, a: 0.2, t: SOOT });
    p.oval(0, -1.42 * k, 0.09 * k, 0.12 * k, { h: 1, a: 0.4, t: OAK });
    for (const s of [-0.03, 0.03]) p.line([[s * k, -1.3 * k], [s * k, 0.5 * k]], 0.014 * k, { h: 1, a: 0.9 });
    p.line([[0.62 * k, 0.8 * k], [0.5 * k, -1.2 * k]], 0.045 * k, { h: 0.95, a: 0.46, t: OAK });
  }, turn);
}

/** For a door handle. It asks not to be disturbed, and nobody has disturbed it. */
export function hanger(p: Pad, x: number, y: number, k: number, turn = 0): void {
  p.at(x, y, () => {
    const q = new Path2D();
    q.roundRect(-0.26 * k, -0.1 * k, 0.52 * k, 1.24 * k, 0.06 * k);
    p.fill(q, { h: 0.85, a: 0.68, t: LINEN });
    p.oval(0, 0.12 * k, 0.13 * k, 0.13 * k, { h: 0.2, a: 0.14 });
    p.oval(0, 0.5 * k, 0.12 * k, 0.12 * k, { h: 0.6, a: 0.3 });
    p.oval(0.05 * k, 0.47 * k, 0.1 * k, 0.1 * k, { h: 0.85, a: 0.68 });
    for (const [i, w] of [[0, 0.32], [1, 0.24], [2, 0.3]] as const) p.rect(-w * 0.5 * k, (0.72 + i * 0.12) * k, w * k, 0.045 * k, { h: 0.5, a: 0.24 });
  }, turn);
}

/** Somebody was counting. In sixes, for a while. */
export function tally(p: Pad, x: number, y: number, k: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const g = Math.floor(i / 6);
    const [gx, gy] = [x + (g % 3) * 0.86 * k, y + Math.floor(g / 3) * 0.62 * k];
    const u = i % 6;
    const [ax, ay, bx, by] = u < 5
      ? [gx + u * 0.12 * k, gy + p.rng.range(-0.04, 0.03) * k, gx + (u * 0.12 + 0.03) * k, gy + p.rng.range(0.36, 0.44) * k] as const
      : [gx - 0.08 * k, gy + 0.34 * k, gx + 0.58 * k, gy + 0.08 * k] as const;
    p.line([[ax, ay], [bx, by]], 0.05 * k, { h: 0.1, a: 0.14 }, 0.9, false);
    p.line([[ax + 0.03 * k, ay], [bx + 0.03 * k, by]], 0.03 * k, { h: 0.9, a: 0.74 }, 0.8, false);
  }
}

/** Sheets, knotted end to end, out of a window. They stop halfway. */
export function knotted(p: Pad, x: number, y: number, n: number, k: number, a = 0.6): void {
  let at = x;
  const foot = y + n * 1.15 * k;
  for (let i = 0; i < n; i++) {
    const next = at + Math.sin(i * 1.9 + x) * 0.16 * k;
    const [t, b] = [y + i * 1.15 * k, y + (i + 1) * 1.15 * k];
    const q = new Path2D();
    q.moveTo(at - 0.08 * k, t);
    q.bezierCurveTo(at - 0.34 * k, t + 0.4 * k, next - 0.32 * k, b - 0.4 * k, next - 0.08 * k, b);
    q.lineTo(next + 0.08 * k, b);
    q.bezierCurveTo(next + 0.3 * k, b - 0.4 * k, at + 0.36 * k, t + 0.4 * k, at + 0.08 * k, t);
    q.closePath();
    p.fill(q, { h: 0.66, a, e: 0, t: LINEN });
    p.line([[at, t + 0.1 * k], [(at + next) / 2 + 0.08 * k, (t + b) / 2], [next, b - 0.1 * k]], 0.05 * k, { h: 0.35, a: a * 0.6 }, 0.8);
    p.slacken(q, y, foot, 0.9);
    p.oval(next, b, 0.17 * k, 0.13 * k, { h: 0.95, a: a * 1.15, t: LINEN }, 1, 0.4);
    at = next;
  }
  p.poly([[at - 0.05 * k, foot], [at - 0.3 * k, foot + 0.7 * k], [at + 0.02 * k, foot + 0.56 * k], [at + 0.24 * k, foot + 0.8 * k], [at + 0.06 * k, foot]], { h: 0.6, a: a * 0.9, t: LINEN });
}

/** On the inside of the glass, a little lower each time. */
export function claws(p: Pad, x: number, y: number, k: number, h: number, a: number): void {
  for (const [dx, dy, l] of [[0, 0, 1.5], [0.9, 0.7, 1.1]] as const) for (let i = 0; i < 4; i++) {
    const u = x + (dx + i * 0.16) * k;
    const v = y + (dy + Math.abs(i - 1.4) * 0.08) * k;
    p.line([[u, v], [u + 0.05 * k, v + l * 0.5 * k], [u - 0.03 * k, v + (l - i * 0.09) * k]], 0.045 * k, { h, a }, 0.85, false);
  }
}

/** For the ferns. Put down full; it rusted through. */
export function wateringCan(p: Pad, x: number, y: number, k: number, t: Pigment, a = 0.34): void {
  p.wash("C", x, y, k * 1.3, 0.22, 0, 0.6);
  p.poly([[x - 0.5 * k, y], [x + 0.5 * k, y], [x + 0.42 * k, y - 0.95 * k], [x - 0.42 * k, y - 0.95 * k]], { h: 0.8, a, e: 0, t });
  p.line([[x + 0.42 * k, y - 0.3 * k], [x + 1.05 * k, y - 1.06 * k]], 0.14 * k, { h: 0.8, a, e: 0 });
  p.oval(x + 1.08 * k, y - 1.1 * k, 0.12 * k, 0.24 * k, { h: 1, a: a * 1.4 }, 1, -0.7);
  p.hoop(x - 0.46 * k, y - 0.66 * k, 0.36 * k, 0.44 * k, 0.08 * k, { h: 0.9, a: a * 1.2, e: 0 });
  for (const v of [0.12, 0.8]) p.rect(x - 0.5 * k, y - v * k, k, 0.05 * k, { h: 1, a: a * 1.4 });
}

/** Somebody small was measured against the wall, every spring. Every spring there were more feet to stand on. */
export function growth(p: Pad, x: number, y: number, n: number, ink: { h: number; a: number }): void {
  p.line([[x, y], [x, y - n * 0.62 - 0.5]], 0.05, ink, 0.9, false);
  for (let i = 1; i <= n; i++) {
    const v = y - i * 0.62;
    p.line([[x - 0.18, v], [x + 0.5, v + p.rng.range(-0.04, 0.04)]], 0.06, ink, 0.9, false);
    // Beside each, how many.
    for (let k = 0; k < Math.min(6, i); k++) p.line([[x + 0.66 + k * 0.1, v - 0.12], [x + 0.64 + k * 0.1, v + 0.1]], 0.04, ink, 0.8, false);
  }
}
