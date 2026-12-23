/**
 * What the shaft of the Hotel Mori is made of, floor by floor.
 *
 * Every floor is three storeys of back wall, the rails with whatever hangs in
 * front of it, and the near wall in section with rooms beyond. They repeat for
 * as long as the climb takes. The higher you go, the less hotel there is and
 * the more of her work: `SILK` grows with the floor, and by the Loom it is what
 * the place is made of. On the Roof it thins out again, because there is sky.
 */
import type { Job } from "../../shared/job.ts";
import { Rng } from "../../sim/rng.ts";
import type { Relief } from "../engine/relief.ts";
import type { Ink, Pts } from "./painter.ts";
import { Pad, cobweb, masonry, strand } from "./painter.ts";

const STOREY = 13;
/** Height of a floor's tile. */
const TILE = STOREY * 3;
const RIG_TILE = 40;
const WB = 28;
const CX = WB / 2;

/** How much of her there is on each floor, 0..1. */
const SILK = [0.12, 0.22, 0.26, 0.38, 0.55, 0.8, 1, 0.35] as const;

const DARK: Ink = { h: 0.06, a: 0.1, e: 0 };

function shoulder(cx: number, top: number, bottom: number, w: number, r: number): Path2D {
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
function round(cx: number, top: number, bottom: number, w: number): Path2D {
  const q = new Path2D();
  q.moveTo(cx - w, bottom);
  q.lineTo(cx - w, top + w);
  q.arc(cx, top + w, w, Math.PI, 0);
  q.lineTo(cx + w, bottom);
  q.closePath();
  return q;
}

// ── Pieces ────────────────────────────────────────────────────────────────

/** The ledge between two storeys. */
function ledge(p: Pad, y: number, x0 = 0, x1 = WB): void {
  p.rect(x0, y - 0.75, x1 - x0, 1.5, { h: 0.55, a: 0.46, e: 0 });
  p.rect(x0, y - 0.95, x1 - x0, 0.3, { h: 0.78, a: 0.55, e: 0 });
  p.rect(x0, y + 0.5, x1 - x0, 0.16, { h: 0.72, a: 0.52, e: 0 });
  for (let x = x0 + 0.5; x < x1; x += 1) p.rect(x - 0.22, y - 0.42, 0.44, 0.66, { h: 0.68, a: 0.5 });
}

/** A hung cloth: pegged along a sagging line, folded, lit from one side of every fold. */
export function sheet(p: Pad, x: number, y: number, w: number, h: number, a: number, lift = 0, alpha = 1): void {
  const top = (u: number): number => y + Math.sin(u * Math.PI) * w * 0.05 + lift * u;
  const hem = (u: number): number => top(u) + h * (0.94 + 0.05 * Math.sin(u * 9 + x) + 0.07 * Math.sin(u * 3.1 + x * 2));
  const q = new Path2D();
  q.moveTo(x, top(0));
  for (let i = 1; i <= 12; i++) q.lineTo(x + (w * i) / 12, top(i / 12) + (i % 3 ? 0.12 : 0));
  for (let i = 16; i >= 0; i--) q.lineTo(x + (w * i) / 16 + Math.sin(i * 1.3) * 0.08, hem(i / 16));
  q.closePath();
  p.fill(q, { h: 0.55, a, e: 0 }, alpha);
  p.within(q, () => {
    const n = Math.max(4, Math.round(w * 1.5));
    for (let i = 0; i <= n; i++) {
      const u = (i + p.rng.range(-0.25, 0.25)) / n;
      const fx = x + w * u;
      const lean = p.rng.range(-0.25, 0.25);
      const wide = p.rng.range(0.16, 0.42);
      p.line([[fx, top(u) - 0.2], [fx + lean, y + h * 0.55], [fx + lean * 1.8, hem(u) + 0.3]], wide, { h: 0.74, a: Math.min(1, a * 1.16) }, 0.55 * alpha, false);
      p.line([[fx + wide * 0.8, top(u) - 0.2], [fx + lean + wide, y + h * 0.55], [fx + lean * 1.8 + wide * 1.1, hem(u) + 0.3]], wide * 0.5, { h: 0.34, a: a * 0.6 }, 0.6 * alpha, false);
    }
    p.line([[x, hem(0) - 0.24], [x + w * 0.5, hem(0.5) - 0.24], [x + w, hem(1) - 0.24]], 0.05, { h: 0.8, a: a * 0.75 }, 0.5 * alpha, false);
  });
}

/** Bare wood: a wandering limb that divides. Here and there it is tied up with silk. */
export function branch(p: Pad, x: number, y: number, a: number, len: number, w: number, bound: number, depth = 0): void {
  const pts: [number, number][] = [[x, y]];
  let ang = a;
  const n = 5;
  for (let i = 0; i < n; i++) {
    ang += p.rng.range(-0.28, 0.28);
    x += Math.cos(ang) * (len / n);
    y += Math.sin(ang) * (len / n);
    pts.push([x, y]);
    if (depth < 3 && i > 0 && p.rng.next() < 0.78) {
      branch(p, x, y, ang + (p.rng.next() < 0.5 ? -1 : 1) * p.rng.range(0.45, 0.95), len * p.rng.range(0.42, 0.62), w * 0.55, bound, depth + 1);
    }
  }
  p.line(pts, w, { h: 0.5, a: 0.2, e: 0 });
  p.line(pts.map(([u, v]) => [u - w * 0.16, v - w * 0.2] as const), w * 0.34, { h: 0.85, a: 0.34 }, 0.8);
  if (p.rng.next() < bound) {
    const [bx, by] = pts[2 + Math.floor(p.rng.next() * 3)] as [number, number];
    const nx = -Math.sin(ang) * w * 0.7;
    const ny = Math.cos(ang) * w * 0.7;
    for (let i = -2; i <= 2; i++) {
      const c = bx + Math.cos(ang) * i * 0.09;
      const s = by + Math.sin(ang) * i * 0.09;
      p.line([[c + nx, s + ny], [c - nx, s - ny]], 0.06, { h: 1, a: 0.9 }, 0.85);
    }
  }
}

/** Somebody she has put away: a wrapped shape. */
export function parcel(p: Pad, x: number, y: number, r: number, a = 0.6): void {
  p.oval(x, y, r * 0.62, r, { h: 0.6, a, e: 0 });
  p.oval(x - r * 0.14, y - r * 0.12, r * 0.38, r * 0.7, { h: 0.85, a: Math.min(1, a * 1.2) }, 0.7);
  for (let i = -3; i <= 3; i++) {
    const w = Math.sqrt(Math.max(0, 1 - (i / 3.8) ** 2)) * r * 0.62;
    p.line([[x - w, y + i * r * 0.25], [x + w, y + i * r * 0.25 - r * 0.16]], r * 0.05, { h: 0.4, a: a * 0.65 }, 0.8);
  }
}

/** A cradle woven of thread, hung by its two ends. */
export function cradle(p: Pad, x: number, y: number, r: number, a: number, turn = 0): void {
  p.at(x, y, () => {
    const q = new Path2D();
    q.moveTo(-r, 0);
    q.bezierCurveTo(-r * 0.92, r * 0.86, r * 0.92, r * 0.86, r, 0);
    q.quadraticCurveTo(0, r * 0.3, -r, 0);
    p.fill(q, { h: 0.68, a, e: 0 });
    p.within(q, () => {
      for (let i = -4; i <= 4; i++) p.line([[i * r * 0.26, -r * 0.1], [i * r * 0.16, r]], r * 0.05, { h: 0.4, a: a * 0.55 }, 0.8);
      for (let i = 1; i < 4; i++) p.hoop(0, -r * 0.2, r * 1.05, r * (0.3 + i * 0.2), r * 0.045, { h: 0.95, a: Math.min(1, a * 1.25) }, 0.8);
    });
    const lip = new Path2D();
    lip.moveTo(-r, 0);
    lip.quadraticCurveTo(0, r * 0.3, r, 0);
    p.stroke(lip, r * 0.11, { h: 1, a: Math.min(1, a * 1.3) });
  }, turn);
}

/** Her housekeeping, over whatever was there. */
function* silkOver(p: Pad, k: number, w: number): Job<void> {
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

function* age(p: Pad, stains: number, cracks: number): Job<void> {
  for (let i = 0; i < stains; i++) {
    const x = p.rng.next() * p.uw;
    const y = p.rng.next() * p.uh;
    const r = p.rng.range(0.35, 1.1);
    p.wrap(() => p.wash("C", x, y + 2, r, 3.5, 0.06, 0.3));
    if (i % 8 === 7) yield;
  }
  for (let i = 0; i < cracks; i++) {
    let x = p.rng.range(2, p.uw - 2);
    let y = p.rng.next() * p.uh;
    const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < 7; k++) {
      x += p.rng.range(-0.55, 0.55);
      y += p.rng.range(0.35, 0.95);
      pts.push([x, y]);
    }
    p.wrap(() => p.line(pts, 0.06, { h: 0.05, a: 0.12 }, 1, false));
  }
  yield;
}

/** Light behind something, kept to a shape. */
export function shine(p: Pad, q: Path2D, x: number, y: number, rx: number, ry: number, k: number): void {
  p.E.save();
  p.E.clip(q);
  p.wash("E", x, y, rx, ry, 1, k);
  p.E.restore();
}

/** Something for the kitchen wall. */
export function pot(p: Pad, x: number, y: number, r: number, pan: boolean): void {
  const metal: Ink = { h: 0.75, a: 0.42, e: 0 };
  p.line([[x, y - 0.1], [x, y + (pan ? r * 1.4 : r * 0.6)]], 0.09, { h: 0.9, a: 0.34 });
  if (pan) {
    p.oval(x, y + r * 2.1, r * 0.82, r * 0.82, metal);
    p.oval(x, y + r * 2.1, r * 0.64, r * 0.64, { h: 0.35, a: 0.24 });
    p.wash("E", x - r * 0.3, y + r * 1.8, r * 0.5, r * 0.5, 1, 0.16);
    return;
  }
  const q = new Path2D();
  q.moveTo(x - r * 0.8, y + r * 0.7);
  q.lineTo(x + r * 0.8, y + r * 0.7);
  q.lineTo(x + r * 0.74, y + r * 1.7);
  q.quadraticCurveTo(x, y + r * 2.1, x - r * 0.74, y + r * 1.7);
  q.closePath();
  p.fill(q, metal);
  p.rect(x - r * 0.88, y + r * 0.62, r * 1.76, r * 0.16, { h: 1, a: 0.6 });
  p.wash("E", x - r * 0.35, y + r * 1.2, r * 0.3, r * 0.6, 1, 0.2);
}

export function star(p: Pad, x: number, y: number, r: number, ink: Ink, alpha = 1): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 0.6283 - 1.5708;
    const k = i % 2 ? r * 0.42 : r;
    pts.push([x + Math.cos(a) * k, y + Math.sin(a) * k]);
  }
  p.poly(pts, ink, alpha);
}

/** A moth, as she weaves them: flat, neat and all alike. */
function motif(p: Pad, x: number, y: number, r: number, ink: Ink): void {
  for (const s of [-1, 1]) {
    p.poly([[x, y - r * 0.1], [x + s * r * 0.95, y - r * 0.7], [x + s * r, y - r * 0.05], [x + s * r * 0.3, y + r * 0.2]], ink);
    p.poly([[x, y], [x + s * r * 0.72, y + r * 0.2], [x + s * r * 0.45, y + r * 0.72], [x + s * r * 0.08, y + r * 0.3]], ink);
  }
}

export function wheel(p: Pad, x: number, y: number, r: number, body: Ink, edge: Ink, spokes = 8): void {
  for (let i = 0; i < spokes; i++) {
    const a = (i * Math.PI * 2) / spokes + 0.2;
    const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
    p.line([[x + c * 0.2, y + s * 0.2], [x + c * 0.94, y + s * 0.94]], r * 0.085, body);
    p.line([[x + c * 0.2, y + s * 0.2 - r * 0.02], [x + c * 0.94, y + s * 0.94 - r * 0.02]], r * 0.02, edge);
  }
  p.hoop(x, y, r, r, r * 0.16, body);
  p.hoop(x, y, r * 1.06, r * 1.06, r * 0.03, edge);
  p.hoop(x, y, r * 0.93, r * 0.93, r * 0.025, edge);
  p.oval(x, y, r * 0.24, r * 0.24, body);
  p.hoop(x, y, r * 0.2, r * 0.2, r * 0.03, edge);
}

// ── The back of the shaft ─────────────────────────────────────────────────

interface Back {
  ground: (p: Pad) => void;
  /** Paints one storey: `top` and `foot` are its ledges, f which of the three it is. */
  storey: (p: Pad, top: number, foot: number, f: number) => void;
  stains: number;
  cracks: number;
}

const pilasters = (p: Pad, x: number, w: number, a: number): void => {
  for (const s of [-1, 1]) {
    p.rect(CX + s * x - w / 2, -1, w, p.uh + 2, { h: 0.6, a });
    for (let i = -2; i <= 2; i++) p.rect(CX + s * x + i * w * 0.176 - w * 0.048, -1, w * 0.096, p.uh + 2, { h: 0.42, a: a * 0.74 });
  }
};

/** A stepped lift doorway, for the floors that still have them. */
function doorway(p: Pad, top: number, foot: number, a: number, inside: (q: Path2D, dy: number) => void): void {
  const dy = top + 3.5;
  const arch = (g: number): Path2D => shoulder(CX, dy - g, foot - 0.7, 3.5 + g, 1.5 + g * 0.5);
  p.fill(arch(1.15), { h: 0.62, a });
  p.fill(arch(0.78), { h: 0.74, a: a * 1.1 });
  p.fill(arch(0.4), { h: 0.58, a: a * 0.92 });
  const q = arch(0);
  p.fill(q, DARK);
  p.within(q, () => inside(q, dy));
  const dial = new Path2D();
  dial.arc(CX, dy - 1.35, 1.4, Math.PI, 0);
  dial.closePath();
  p.fill(dial, { h: 0.82, a: a * 1.2 });
  const face = new Path2D();
  face.arc(CX, dy - 1.35, 1.14, Math.PI, 0);
  face.closePath();
  p.fill(face, { h: 0.5, a: a * 0.75 });
}

const BACKS: readonly Back[] = [
  // Lobby: cold stone and grandeur, the gates still shut.
  {
    ground: (p) => {
      masonry(p, 0, WB, 2.1, STOREY / 12, 0.42, 0.16);
      pilasters(p, 7.1, 2.5, 0.46);
    },
    storey: (p, top, foot, f) => {
      const lamp = [0.62, 0, 0.3][f] as number;
      doorway(p, top, foot, 0.5, (q, dy) => {
        const base = foot - 0.7;
        if (lamp > 0) shine(p, q, CX + 0.6, base - 1.2, 5.6, 7.4, lamp);
        p.line([[CX - 3.5, base], [CX - 1.3, base - 1.9]], 0.05, { h: 0.12, a: 0.18 });
        p.line([[CX + 3.5, base], [CX + 1.3, base - 1.9]], 0.05, { h: 0.12, a: 0.18 });
        p.rect(CX - 1.3, dy + 1.9, 2.6, base - dy - 3.8, { h: 0.09, a: 0.14, e: lamp * 0.5 });
        const step = (7 / 9) * ([1, 0.45, 0.72][f] as number);
        for (let i = 0; i <= 9; i++) p.rect(CX - 3.555 + i * step, dy, 0.11, base - dy, { h: 0.5, a: 0.24, e: 0 });
        for (let i = 0; i < 9; i++) {
          const x = CX - 3.5 + i * step;
          for (let y = dy + 0.4; y < base - 0.8; y += 1.5) {
            p.line([[x, y], [x + step, y + 1.5]], 0.07, { h: 0.44, a: 0.22, e: 0 });
            p.line([[x + step, y], [x, y + 1.5]], 0.07, { h: 0.48, a: 0.24, e: 0 });
          }
        }
      });
      for (const s of [-1, 1]) {
        const x = CX + s * 10.6;
        p.poly([[x - 0.55, top + 5.1], [x + 0.55, top + 5.1], [x + 0.18, top + 6.8], [x - 0.18, top + 6.8]], { h: 0.86, a: 0.56 });
      }
      ledge(p, top);
    },
    stains: 22, cracks: 7
  },
  // Linen: whitewashed boards and washing, storey after storey of it.
  {
    ground: (p) => {
      p.rect(0, -1, WB, p.uh + 2, { h: 0.5, a: 0.44 });
      for (let x = 0; x < WB; x += 0.62) p.rect(x, -1, 0.07, p.uh + 2, { h: 0.2, a: 0.24 });
    },
    storey: (p, top, foot, f) => {
      for (const s of [-1, 1]) {
        const x = CX + s * 6.6;
        p.rect(x - 1.3, top + 2, 2.6, 8.6, { h: 0.7, a: 0.5 });
        p.rect(x - 1.05, top + 2.25, 2.1, 8.1, { h: 0.12, a: 0.13 });
        for (let y = top + 2.7; y < top + 10; y += 0.62) p.rect(x - 1.05, y, 2.1, 0.36, { h: 0.6, a: 0.36 });
      }
      p.rect(0, top - 0.3, WB, 0.6, { h: 0.7, a: 0.42 });
      p.rect(0, top - 0.42, WB, 0.18, { h: 0.95, a: 0.54 });
      p.rect(CX - 12.6, top - 0.5, 1.5, 14, { h: 0.8, a: 0.36 });
      p.rect(CX - 12.8, foot - 6, 1.9, 0.5, { h: 1, a: 0.44 });
      const lines = ([[[3.2, 1.7], [2.6, 7.4]], [[4.6, 2.2], [1.8, 7.9]], [[2.2, 1.6], [3.4, 6.9]]] as const satisfies readonly Pts[])[f] ?? [];
      lines.forEach(([dx, dy], k) => {
        const y = top + dy;
        p.line([[0, y - 0.6], [CX, y + 0.35], [WB, y - 0.4]], 0.05, { h: 0.9, a: 0.6 });
        let x = dx + k;
        while (x < WB - 3) {
          const w = p.rng.range(2.6, 5.2);
          sheet(p, x, y, w, p.rng.range(3.2, 4.9), p.rng.range(0.5, 0.64), p.rng.range(-0.25, 0.25));
          x += w + p.rng.range(0.3, 1.7);
        }
      });
    },
    stains: 12, cracks: 4
  },
  // Kitchens: greasy tile, extractor fans with the ranges still lit behind them, copper.
  {
    ground: (p) => {
      p.rect(0, -1, WB, p.uh + 2, { h: 0.18, a: 0.16 });
      for (let r = 0; r < p.uh / 0.75; r++) {
        for (let x = (r % 2) * 0.62 - 0.62; x < WB; x += 1.24) {
          if (p.rng.next() < 0.035) continue;
          const v = p.rng.next();
          p.rect(x + 0.04, r * 0.75 + 0.04, 1.16, 0.67, { h: 0.55 + v * 0.1, a: 0.4 + v * 0.1 });
        }
      }
    },
    storey: (p, top, foot, f) => {
      // A flue the height of the building.
      p.rect(CX + 8.2, top - 0.5, 2.6, 14, { h: 0.75, a: 0.3 });
      for (let y = top + 1; y < foot; y += 2.6) p.rect(CX + 8, y, 3, 0.26, { h: 0.95, a: 0.38 });
      const x = CX + ([-1.6, 1.8, -2.4][f] as number);
      const y = top + 6.6;
      const R = f === 1 ? 2.5 : 3.1;
      p.oval(x, y, R + 0.55, R + 0.55, { h: 0.8, a: 0.36 });
      for (let i = 0; i < 16; i++) p.oval(x + Math.cos(i * 0.3927) * (R + 0.28), y + Math.sin(i * 0.3927) * (R + 0.28), 0.1, 0.1, { h: 1, a: 0.5 });
      const hole = new Path2D();
      hole.arc(x, y, R, 0, 7);
      p.fill(hole, DARK);
      shine(p, hole, x + 0.6, y + 1.5, R * 1.7, R * 1.5, [0.78, 0.3, 0.6][f] as number);
      p.within(hole, () => {
        for (let i = 0; i < 5; i++) {
          const a = i * 1.2566 + f;
          p.poly([[x, y], [x + Math.cos(a - 0.12) * R, y + Math.sin(a - 0.12) * R], [x + Math.cos(a + 0.5) * R, y + Math.sin(a + 0.5) * R]], { h: 0.6 - i * 0.04, a: 0.2, e: 0 });
        }
        for (const k of [0.36, 0.7]) p.hoop(x, y, R * k, R * k, 0.07, { h: 0.9, a: 0.3, e: 0 });
      });
      p.oval(x, y, 0.5, 0.5, { h: 0.95, a: 0.4, e: 0 });
      // Pipes, going everywhere except where they should.
      for (const [k, w] of [[1.4, 0.34], [2.1, 0.22], [11.4, 0.4]] as const) {
        p.line([[0, top + k], [CX - 7.6, top + k], [CX - 7, top + k + 0.6], [CX - 7, foot + 1]], w, { h: 0.7, a: 0.32 });
        p.line([[0, top + k - w * 0.2], [CX - 7.6, top + k - w * 0.2]], w * 0.3, { h: 1, a: 0.46 });
      }
      p.rect(0, top - 0.5, WB, 0.75, { h: 0.7, a: 0.3 });
      p.rect(0, top - 0.6, WB, 0.16, { h: 0.95, a: 0.4 });
      p.line([[1, top + 1.1], [WB - 1, top + 1.1]], 0.12, { h: 0.95, a: 0.4 });
      for (let i = 0; i < 9; i++) {
        const px = 2 + i * 2.9 + p.rng.range(-0.5, 0.5);
        const r = p.rng.range(0.5, 0.95);
        const pan = p.rng.next() < 0.5;
        if (Math.abs(px - x) > 1.6) pot(p, px, top + 1.2, r, pan);
      }
    },
    stains: 40, cracks: 3
  },
  // Ballroom: damask, and mirrors with nothing in them.
  {
    ground: (p) => {
      p.rect(0, -1, WB, p.uh + 2, { h: 0.42, a: 0.36 });
      for (let r = 0; r < 24; r++) {
        for (let c = 0; c < 18; c++) {
          const x = c * 1.625 + (r % 2) * 0.8125;
          const y = r * 1.625;
          p.poly([[x, y - 0.62], [x + 0.34, y], [x, y + 0.62], [x - 0.34, y]], { h: 0.5, a: 0.44 });
          p.oval(x, y, 0.12, 0.2, { h: 0.6, a: 0.34 });
        }
      }
    },
    storey: (p, top, foot, f) => {
      for (const s of [-1, 0, 1]) {
        const x = CX + s * 8.6;
        const w = s ? 2.3 : 3.6;
        const t = top + (s ? 2.7 : 1.7);
        const b = foot - 1.5;
        p.fill(round(x, t - 0.42, b + 0.42, w + 0.42), { h: 0.86, a: 0.66 });
        p.fill(round(x, t - 0.16, b + 0.16, w + 0.16), { h: 0.55, a: 0.44 });
        const glass = round(x, t, b, w);
        p.fill(glass, { h: 0.3, a: 0.2 });
        p.within(glass, () => {
          for (let i = -3; i < 5; i++) p.poly([[x + i * 1.7, b], [x + i * 1.7 + 0.7, b], [x + i * 1.7 + 4.4, t], [x + i * 1.7 + 3.7, t]], { a: 0.29 + 0.05 * (i & 1) }, 0.75, false);
          if ((f + s + 3) % 3 === 0) {
            // Something hit this one, once.
            const hx = x + 0.4;
            const hy = t + 4.4;
            for (let i = 0; i < 11; i++) {
              const a = i * 0.571 + p.rng.range(-0.15, 0.15);
              const r = p.rng.range(1.4, 4.6);
              p.line([[hx, hy], [hx + Math.cos(a) * r * 0.5, hy + Math.sin(a) * r * 0.55], [hx + Math.cos(a + 0.1) * r, hy + Math.sin(a + 0.1) * r]], 0.05, { h: 0.95, a: 0.75 }, 0.9, false);
            }
            p.poly([[hx - 0.7, hy - 0.5], [hx + 0.5, hy - 0.8], [hx + 0.9, hy + 0.4], [hx - 0.2, hy + 0.9]], { h: 0.05, a: 0.08 });
          }
        });
        // Gilt scrolls at the head of the frame.
        for (const o of [-1, 1]) {
          p.hoop(x + o * 0.62, t - 0.72, 0.42, 0.34, 0.15, { h: 1, a: 0.78 });
          p.line([[x + o * 1, t - 0.6], [x + o * 1.9, t - 0.1], [x + o * w, t + 0.9]], 0.16, { h: 1, a: 0.74 });
        }
        p.oval(x, t - 0.86, 0.34, 0.5, { h: 1, a: 0.82 });
        if (!s) continue;
        const cx = CX + s * 5;
        for (const o of [-1, 1]) {
          p.line([[cx, top + 7.6], [cx + o * 0.5, top + 7.9], [cx + o * 0.62, top + 7]], 0.12, { h: 1, a: 0.72 });
          p.rect(cx + o * 0.62 - 0.1, top + 6.2, 0.2, 0.8, { h: 0.9, a: 0.6 });
          if ((f + (s > 0 ? 1 : 0)) % 2 === 0) p.wash("E", cx + o * 0.62, top + 6, 1.3, 1.9, 1, 0.75);
        }
      }
      ledge(p, top);
      // Swags of curtain, looped along the ledge. One has let go.
      for (let i = 0; i < 6; i++) {
        const x = i * 4.8 - 0.4;
        const gone = (i + f * 2) % 5 === 3;
        const drop = new Path2D();
        drop.moveTo(x, top + 0.2);
        if (gone) drop.bezierCurveTo(x + 0.2, top + 3, x + 0.8, top + 5.4, x + 0.3, top + 6.6);
        else drop.bezierCurveTo(x + 0.9, top + 2.4, x + 3.9, top + 2.4, x + 4.8, top + 0.2);
        for (let k = 0; k < 5; k++) p.at(0, gone ? 0 : k * -0.26, () => p.stroke(drop, 0.34 - k * 0.03, { h: 0.5 + (k % 2) * 0.3, a: 0.27 + (k % 2) * 0.08 }));
      }
    },
    stains: 14, cracks: 3
  },
  // Winter Garden: iron and glass, and what the tree did before it died.
  {
    ground: (p) => p.rect(0, -1, WB, p.uh + 2, { h: 0.45, a: 0.6 }),
    storey: (p, top, foot, f) => {
      const w = 2;
      for (let c = 0; c < WB / w; c++) {
        const near = 1 - Math.abs(c * w + 1 - CX) / 16;
        for (let r = 0; r < 4; r++) {
          const x = c * w;
          const y = top + r * 3.25;
          const v = p.rng.next();
          p.rect(x, y, w, 3.25, { h: 0.4 + v * 0.06, a: v < 0.07 ? 0.16 : 0.42 + v * 0.16 + near * 0.14, e: v < 0.07 ? 0 : 0.1 + near * 0.16 * v });
          if (v > 0.8) p.line([[x + 0.2, y + 3], [x + 1.1, y + 1.4], [x + 1.8, y + 0.3]], 0.04, { h: 0.8, a: 0.9 }, 1, false);
          // Moss creeping up from every sill.
          p.wash("C", x + 1, y + 3.2, 1.1, 0.9 + v * 0.8, 0.1, 0.7);
          p.wash("E", x + 1, y + 3.2, 1.1, 0.9 + v * 0.8, 0, 0.8);
        }
      }
      const iron = (a: number): Ink => ({ h: 0.9, a, e: 0 });
      for (let c = 0; c <= WB / w; c++) p.rect(c * w - 0.09, top - 1, 0.18, 15, iron(0.14));
      for (let r = 0; r < 4; r++) p.rect(0, top + r * 3.25 - 0.07, WB, 0.14, iron(0.14));
      // The great ribs meet over your head, again and again.
      for (const g of [0, 0.7]) {
        const q = new Path2D();
        q.moveTo(CX - 9.2 + g, foot + 1);
        q.lineTo(CX - 9.2 + g, top + 6);
        q.quadraticCurveTo(CX - 8 + g, top + 0.7 + g, CX, top - 0.2 + g);
        q.quadraticCurveTo(CX + 8 - g, top + 0.7 + g, CX + 9.2 - g, top + 6);
        q.lineTo(CX + 9.2 - g, foot + 1);
        p.stroke(q, g ? 0.12 : 0.42, iron(0.17));
      }
      for (let i = 0; i < 7; i++) p.hoop(CX - 7.2 + i * 2.4, top + 0.1, 0.34, 0.34, 0.1, iron(0.17));
      p.rect(0, top - 0.3, WB, 0.34, iron(0.16));
      const s = f % 2 ? 1 : -1;
      branch(p, CX + s * 13, top + 9 + f, s > 0 ? Math.PI + 0.3 : -0.3, 8.6, 0.5, 0.3);
      if (f === 2) branch(p, CX - 12, foot - 1, -1.2, 7, 0.4, 0.3);
      // Pots on the sill, with sticks in them.
      for (let i = 0; i < 5; i++) {
        const x = 2 + i * 5.7 + p.rng.range(-1, 1);
        p.poly([[x - 0.55, foot - 1.4], [x + 0.55, foot - 1.4], [x + 0.38, foot - 0.3], [x - 0.38, foot - 0.3]], { h: 0.7, a: 0.2, e: 0 });
        for (let k = 0; k < 4; k++) p.line([[x, foot - 1.4], [x + p.rng.range(-0.7, 0.7), foot - p.rng.range(2, 3.4)]], 0.05, { h: 0.6, a: 0.14, e: 0 });
      }
    },
    stains: 10, cracks: 0
  },
  // Nursery: papered with stars, padded with silk, a night light every so often.
  {
    ground: (p) => {
      p.rect(0, -1, WB, p.uh + 2, { h: 0.4, a: 0.34 });
      for (let x = 0; x < WB; x += 1.4) p.rect(x, -1, 0.7, p.uh + 2, { h: 0.42, a: 0.37 });
      for (let i = 0; i < 90; i++) star(p, p.rng.range(0, WB), p.rng.range(0.3, p.uh - 0.3), p.rng.range(0.1, 0.24), { h: 0.6, a: 0.62 }, 0.9);
    },
    storey: (p, top, foot, f) => {
      p.rect(0, foot - 3.4, WB, 3.4, { h: 0.5, a: 0.3 });
      for (let x = 0; x < WB; x += 1.1) p.rect(x, foot - 3.2, 0.1, 3, { h: 0.2, a: 0.16 });
      p.rect(0, foot - 3.55, WB, 0.24, { h: 0.85, a: 0.46 });
      for (let k = -1; k <= 1; k++) {
        const x = CX + k * 5.6;
        const q = round(x, top + 2.4, foot - 3.6, 2);
        p.fill(round(x, top + 2.1, foot - 3.6, 2.3), { h: 0.75, a: 0.42 });
        p.fill(q, { h: 0.05, a: 0.09 });
        const lit = (k + f + 4) % 3 === 0;
        p.within(q, () => {
          if (lit) shine(p, q, x, foot - 4.6, 2.6, 4.4, 0.62);
          for (const o of [-1.2, 1.2]) p.line([[x + o, foot - 5], [x, top + 3]], 0.035, { h: 1, a: 0.8 }, 0.8);
          cradle(p, x, foot - 5, 1.25, 0.6);
          if (lit) p.wash("E", x, foot - 5.3, 0.9, 0.5, 1, 0.6);
        });
      }
      ledge(p, top);
      // Paper stars on a string.
      p.line([[0, top + 1], [CX * 0.5, top + 1.9], [CX, top + 1.2], [CX * 1.5, top + 2], [WB, top + 1.1]], 0.04, { h: 0.9, a: 0.7 });
      for (let i = 0; i < 11; i++) star(p, 1.2 + i * 2.6, top + 2 + Math.sin(i * 2.1) * 0.4, 0.32, { h: 0.9, a: 0.72 });
      // Quilted silk, coming down over the paper.
      for (const s of [-1, 1]) sheet(p, s < 0 ? -0.5 : WB - 5, top + 0.5, 5.5, 11.6, 0.42, s * 0.5, 0.85);
    },
    stains: 10, cracks: 2
  },
  // Loom: the shaft is strung from top to bottom, and cloth is coming down it.
  {
    ground: (p) => {
      p.rect(0, -1, WB, p.uh + 2, { h: 0.12, a: 0.12 });
      for (let x = 0.4; x < WB; x += 1.75) {
        p.rect(x, -1, 1.5, p.uh + 2, { h: 0.3, a: 0.2 });
        p.line([[x + 0.5, -1], [x + 0.7, 14], [x + 0.4, 28], [x + 0.5, 41]], 0.05, { h: 0.1, a: 0.12 });
      }
    },
    storey: (p, top, foot, f) => {
      // Finished cloth on one side: row on row of moths, each the same.
      const s = f % 2 ? 1 : -1;
      const x0 = f === 2 ? CX - 7.4 : s < 0 ? CX - 12 : CX + 3.4;
      const x1 = x0 + (f === 2 ? 14.8 : 8.6);
      const y0 = top + (f === 2 ? 5.4 : 2.4);
      const cloth = new Path2D();
      cloth.rect(x0, y0, x1 - x0, foot - 1.2 - y0);
      p.fill(cloth, { h: 0.5, a: 0.4 });
      p.within(cloth, () => {
        for (let y = y0; y < foot - 1; y += 0.16) p.rect(x0, y, x1 - x0, 0.07, { h: 0.7, a: 0.48 }, 0.7);
        for (let y = y0 + 1.2; y < foot - 1.2; y += 1.9) {
          p.rect(x0, y - 0.98, x1 - x0, 0.1, { h: 0.8, a: 0.2 });
          for (let x = x0 + 0.9; x < x1; x += 1.7) motif(p, x, y, 0.72, { h: 0.8, a: 0.7 });
        }
      });
      // The warp: hundreds of threads.
      for (let i = 0; i < 110; i++) {
        const x = i * 0.26 + p.rng.range(-0.05, 0.05);
        const end = x > x0 && x < x1 ? y0 + 0.1 : foot + 0.2;
        p.line([[x, top - 0.2], [x + p.rng.range(-0.05, 0.05), end]], 0.045, { h: 0.85, a: i % 7 === 0 ? 0.82 : 0.56 }, 0.75);
      }
      for (const [y, w] of [[top + 1.6, 0.9], [foot - 0.7, 0.62]] as const) {
        p.rect(0, y - w / 2, WB, w, { h: 0.7, a: 0.24 });
        p.rect(0, y - w / 2, WB, 0.13, { h: 0.98, a: 0.38 });
        for (let x = 0.8; x < WB; x += 1.3) p.rect(x, y - w / 2 - 0.16, 0.12, w + 0.32, { h: 0.95, a: 0.36 });
      }
      for (let i = 0; i < 6; i++) {
        const x = 2.4 + i * 4.7;
        p.rect(x - 0.12, top + 2, 0.24, 1.7, { h: 0.5, a: 0.24 });
        p.oval(x, top + 3, 0.34, 0.72, { h: 0.8, a: 0.72 });
        p.line([[x - 0.3, top + 2.8], [x + 0.3, top + 3]], 0.04, { h: 0.4, a: 0.4 });
      }
    },
    stains: 6, cracks: 0
  },
  // Roof: the walls have stopped. Girders, wheels, and the sky getting ready.
  {
    ground: (p) => {
      p.rect(0, -1, WB, p.uh + 2, { h: 0.5, a: 0.66, e: 0.05 });
      for (let i = 0; i < 30; i++) {
        const x = p.rng.range(-2, WB);
        const y = p.rng.range(0, p.uh);
        const w = p.rng.range(3, 8);
        const d = p.rng.next() < 0.5;
        p.wrap(() => {
          p.wash("C", x, y, w, w * 0.16, d ? 0.42 : 0.86, 0.55);
          if (!d) p.wash("E", x, y + 0.4, w, w * 0.14, 1, 0.16);
        });
      }
    },
    storey: (p, top, foot, f) => {
      const iron: Ink = { h: 0.55, a: 0.13, e: 0 };
      const edge: Ink = { h: 1, a: 0.3, e: 0 };
      const girder = (ax: number, ay: number, bx: number, by: number, w: number): void => {
        p.line([[ax, ay], [bx, by]], w, iron);
        const d = Math.hypot(bx - ax, by - ay);
        const nx = (by - ay) / d;
        const ny = -(bx - ax) / d;
        const o = w * 0.4 * (ny > 0 ? -1 : 1);
        p.line([[ax + nx * o, ay + ny * o], [bx + nx * o, by + ny * o]], w * 0.16, edge);
      };
      for (const s of [-1, 1]) {
        girder(CX + s * 10.4, top - 1, CX + s * 10.4, foot + 1, 1.3);
        girder(CX + s * 6.8, top - 1, CX + s * 6.8, foot + 1, 0.36);
        for (let k = 0; k < 3; k++) {
          const y = top + k * 4.333;
          girder(CX + s * 10.4, y, CX + s * 6.8, y + 4.333, 0.2);
          girder(CX + s * 6.8, y, CX + s * 10.4, y + 4.333, 0.2);
        }
        // What is left of the cladding.
        for (let k = 0; k < 9; k++) if (p.rng.next() < 0.62) p.rect(CX + s * 12.6 - 1.6, top + k * 1.45, 3.2, 1.5, { h: 0.4 + (k % 2) * 0.12, a: 0.2, e: 0 });
      }
      // Old winding gear, too heavy to carry off.
      if (f !== 1) wheel(p, CX + (f ? 2.6 : -2.8), top + 6.8, f ? 3 : 3.7, iron, edge);
      else {
        girder(CX - 7, top + 9.6, CX + 7, top + 4, 0.4);
        girder(CX - 7, top + 3.2, CX - 0.6, top + 7, 0.3);
      }
      girder(0, top, WB, top, 0.9);
      for (let x = 0.6; x < WB; x += 1.2) p.oval(x, top + 0.02, 0.1, 0.1, edge);
    },
    stains: 0, cracks: 0
  }
];

export function* paintBack(floor: number, px: number): Job<Relief> {
  const p = new Pad(WB, TILE, px, 11 + floor * 17, { h: 0.34, a: 0.36, e: 0 }, true);
  yield;
  const b = BACKS[floor] as Back;
  b.ground(p);
  yield;
  for (let f = 0; f < 3; f++) {
    // The first and last run off the tile, and must come back in at its other end exactly as they left.
    for (const dy of f === 2 ? [-TILE, 0] : f === 0 ? [0, TILE] : [0]) {
      p.rng = new Rng(floor * 31 + f + 1);
      p.at(0, dy, () => b.storey(p, f * STOREY, (f + 1) * STOREY, f));
      yield;
    }
  }
  yield* age(p, b.stains, b.cracks);
  yield* silkOver(p, (SILK[floor] as number) * 0.8, WB);
  return yield* p.bake(9);
}

// ── What hangs in the shaft ───────────────────────────────────────────────

/** Rows of the tile's foot kept clear of anything crossing it: the landing is behind them. */
const CLEAR = 21;

const HUNG: readonly ((p: Pad, cx: number) => void)[] = [
  // One heavy cross-frame, bent out of true, and a brace that gave way.
  (p, cx) => {
    p.line([[cx - 8.6, 5], [cx + 8.6, 5.5]], 0.62, { h: 0.6, a: 0.32 });
    p.line([[cx - 8.6, 4.75], [cx + 8.6, 5.25]], 0.1, { h: 0.95, a: 0.44 });
    p.line([[cx - 8.6, 9.4], [cx - 5.2, 5.2]], 0.3, { h: 0.5, a: 0.28 });
    p.line([[cx + 8.6, 9.6], [cx + 5.4, 5.5]], 0.3, { h: 0.5, a: 0.28 });
    p.line([[cx - 8.6, 15], [cx - 3.1, 17.4]], 0.44, { h: 0.55, a: 0.3 });
    p.line([[cx - 3.1, 17.4], [cx - 2.5, 18.5]], 0.3, { h: 0.5, a: 0.28 });
    p.line([[cx + 8.6, 28.6], [cx + 6.9, 28.9]], 0.44, { h: 0.55, a: 0.3 });
  },
  // Sheets, pegged right across like sails.
  (p, cx) => {
    p.line([[cx - 8.6, 2.2], [cx, 3.6], [cx + 8.6, 2.6]], 0.07, { h: 0.95, a: 0.6 });
    sheet(p, cx - 8, 2.4, 5.4, 6.4, 0.56, 0.6, 0.94);
    sheet(p, cx + 3.4, 3.1, 4.6, 4.6, 0.5, -0.4, 0.94);
    p.line([[cx - 8.6, 12.4], [cx + 1, 14.2], [cx + 8.6, 12.8]], 0.07, { h: 0.95, a: 0.6 });
    sheet(p, cx + 1.4, 13.8, 6.4, 7.2, 0.58, -0.7, 0.94);
    sheet(p, cx - 7.6, 12.8, 3, 4.4, 0.48, 0.3, 0.94);
  },
  // A duct that has come down at one end, and pans on hooks.
  (p, cx) => {
    p.line([[cx - 8.8, 6.8], [cx + 1.4, 5.2]], 1.5, { h: 0.65, a: 0.3 });
    p.line([[cx - 8.8, 6.3], [cx + 1.4, 4.7]], 0.22, { h: 1, a: 0.44 });
    for (let i = 0; i < 5; i++) p.line([[cx - 8 + i * 2.1, 5.9 - i * 0.33], [cx - 7.86 + i * 2.1, 7.4 - i * 0.33]], 0.16, { h: 0.95, a: 0.38 });
    p.oval(cx + 1.5, 5.2, 0.26, 0.74, { h: 0.1, a: 0.08 });
    p.line([[cx - 8.6, 13], [cx + 8.6, 13]], 0.2, { h: 0.9, a: 0.4 });
    for (const [x, r, k] of [[-7, 0.9, 1], [-5.2, 0.7, 0], [-3.7, 0.6, 1], [3.4, 0.7, 1], [5, 0.95, 0], [6.9, 0.8, 1]] as const) pot(p, cx + x, 13.1, r, k === 1);
  },
  // A dropped swag, its rope, and strings of glass.
  (p, cx) => {
    const drape = new Path2D();
    drape.moveTo(cx - 8.8, 2);
    drape.bezierCurveTo(cx - 5, 8, cx - 1, 7, cx + 1, 3.4);
    for (let k = 0; k < 7; k++) p.at(0, k * -0.34, () => p.stroke(drape, 0.42, { h: 0.45 + (k % 2) * 0.35, a: 0.28 + (k % 2) * 0.1 }));
    p.line([[cx + 1, -1], [cx + 1, 3.4]], 0.14, { h: 0.9, a: 0.5 });
    for (let i = 0; i < 5; i++) {
      const x = cx + 3.2 + i * 1.15;
      const l = 5 + ((i * 7) % 5) * 1.3;
      p.line([[x, -1], [x, l]], 0.03, { h: 0.9, a: 0.6 });
      for (let y = 0.4; y < l; y += 0.8) p.poly([[x, y - 0.2], [x + 0.13, y], [x, y + 0.26], [x - 0.13, y]], { h: 1, a: 0.8 });
    }
    p.line([[cx - 8.6, 14.6], [cx - 4.6, 13.8], [cx - 3.4, 14.8]], 0.3, { h: 0.8, a: 0.5 });
    p.hoop(cx - 3.8, 13.6, 0.7, 0.7, 0.16, { h: 0.95, a: 0.6 });
  },
  // The tree got this far.
  (p, cx) => {
    branch(p, cx - 9.4, 9, -0.25, 9, 0.62, 0.7);
    branch(p, cx + 9.4, 17, Math.PI + 0.2, 7.6, 0.55, 0.7);
    branch(p, cx + 9.2, 4, Math.PI - 0.3, 5, 0.34, 0.6);
    strand(p, cx - 4, 7, cx + 7.5, 3.6, 0.9, 0.04, 0.7);
    strand(p, cx - 6, 8.4, cx + 4, 16.4, 0.8, 0.04, 0.6);
  },
  // Mobiles, turning over nobody.
  (p, cx) => {
    for (const [x, y, s] of [[-5.4, 4, 1], [5, 9.6, 0.9], [-4.6, 15.6, 0.7]] as const) {
      p.line([[cx + x, -1], [cx + x, y]], 0.05, { h: 0.9, a: 0.7 });
      p.line([[cx + x - 2 * s, y + 0.25], [cx + x, y], [cx + x + 2 * s, y - 0.2]], 0.1, { h: 0.9, a: 0.42 });
      for (let i = -2; i <= 2; i++) {
        const l = 1.1 + ((i * i * 3) % 4) * 0.42;
        const mx = cx + x + i * s;
        p.line([[mx, y], [mx, y + l]], 0.035, { h: 0.9, a: 0.66 });
        if (i % 2) {
          const q = new Path2D();
          q.arc(mx, y + l + 0.4, 0.46 * s, 0.7, 5.2);
          q.quadraticCurveTo(mx - 0.1, y + l + 0.4, mx + 0.36 * s, y + l + 0.7);
          p.fill(q, { h: 0.85, a: 0.72 });
        } else star(p, mx, y + l + 0.4, 0.42 * s, { h: 0.85, a: 0.76 });
      }
    }
  },
  // More warp, nearer. A shuttle left halfway.
  (p, cx) => {
    for (let i = 0; i < 46; i++) {
      const x = cx - 8.2 + i * 0.365;
      if (Math.abs(x - cx) < 3.2 && i % 3) continue;
      p.line([[x, -1], [x, 41]], 0.035, { h: 0.9, a: 0.72 }, 0.5);
    }
    p.line([[cx - 8.8, 6], [cx + 8.8, 6]], 0.7, { h: 0.65, a: 0.28 });
    p.line([[cx - 8.8, 5.74], [cx + 8.8, 5.74]], 0.12, { h: 1, a: 0.42 });
    for (let x = -8.2; x < 8.4; x += 0.73) p.line([[cx + x, 6.2], [cx + x, 9]], 0.07, { h: 0.9, a: 0.4 });
    p.line([[cx - 8.8, 9.2], [cx + 8.8, 9.2]], 0.34, { h: 0.65, a: 0.28 });
    p.at(cx + 4.4, 16, () => {
      p.poly([[-1.7, 0], [-0.9, -0.36], [0.9, -0.36], [1.7, 0], [0.9, 0.36], [-0.9, 0.36]], { h: 0.8, a: 0.4 });
      p.oval(0, 0, 0.72, 0.2, { h: 0.95, a: 0.84 });
    }, -0.08);
  },
  // Bracing with the weather coming through it.
  (p, cx) => {
    const g = (a: Pts, w: number): void => {
      p.line(a, w, { h: 0.6, a: 0.16 });
      p.line(a.map(([x, y]) => [x, y - w * 0.36] as const), w * 0.18, { h: 1, a: 0.34 });
    };
    g([[cx - 8.8, 3], [cx + 8.8, 9]], 0.5);
    g([[cx + 8.8, 2.6], [cx + 1, 6]], 0.36);
    g([[cx - 8.8, 17], [cx - 2.2, 14.6]], 0.44);
    p.line([[cx - 2.4, 14.8], [cx - 2.1, 16.6]], 0.12, { h: 0.6, a: 0.2 });
    for (const x of [-7.4, -7, 6.2]) p.line([[cx + x, -1], [cx + x, 41]], 0.14, { h: 0.7, a: 0.2 });
  }
];

/** Rails and cables of the lift itself, and what has been hung from them. */
export function* paintRig(floor: number, px: number): Job<Relief> {
  const W = 24;
  const p = new Pad(W, RIG_TILE, px, 23 + floor * 13, { h: 0, a: 0, e: 0 }, false);
  yield;
  const cx = W / 2;
  for (const s of [-1, 1]) {
    const x = cx + s * 8.55;
    p.rect(x - 0.3, -1, 0.6, 42, { h: 0.36, a: 0.3 });
    p.rect(x - 0.1, -1, 0.2, 42, { h: 0.86, a: 0.44 });
    for (let y = 2; y < 40; y += 5) {
      p.rect(x + (s > 0 ? -0.5 : -0.9), y, 1.4, 0.6, { h: 0.62, a: 0.36 });
      for (const k of [-0.36, 0.36]) p.oval(x + k, y + 0.3, 0.09, 0.09, { h: 1, a: 0.5 });
    }
  }
  if (floor < 7) {
    p.line([[cx + 7.1, -1], [cx + 7.1, 41]], 0.13, { h: 0.6, a: 0.26 });
    p.line([[cx + 7.45, -1], [cx + 7.45, 41]], 0.13, { h: 0.6, a: 0.26 });
    p.line([[cx - 4.6, -1], [cx - 4.62, 13], [cx - 4.4, 14.2], [cx - 4.75, 15]], 0.1, { h: 0.6, a: 0.24 });
  }
  yield;
  (HUNG[floor] as (p: Pad, cx: number) => void)(p, cx);
  yield;
  const k = SILK[floor] as number;
  for (let i = 0; i < 2 + Math.round(k * 9); i++) {
    const s = i % 2 ? 1 : -1;
    const y = p.rng.range(2, RIG_TILE - CLEAR);
    strand(p, cx + s * 8.5, y, cx - s * p.rng.range(-4, 8), y + p.rng.range(-2, 5), p.rng.range(0.4, 1.6), 0.035, 0.42);
  }
  for (let i = 0; i < 2 + Math.round(k * 3); i++) {
    const s = i % 2 ? 1 : -1;
    cobweb(p, cx + s * 8.4, p.rng.range(1, RIG_TILE - CLEAR), p.rng.range(2.4, 3.8), s > 0 ? 1.7 : 0.05, s > 0 ? 3.1 : 1.5, 0.4);
  }
  if (floor >= 3 && floor < 7) for (const [x, y, r] of [[-7, 24, 0.9], [7.2, 30, 0.8], [-6.6, 34, 0.7]] as const) {
    // Some of them were never lucky enough to be on your way.
    p.line([[cx + x, y - 9], [cx + x, y - r]], 0.035, { h: 0.9, a: 0.7 }, 0.6);
    parcel(p, cx + x, y, r, 0.42);
  }
  yield;
  return yield* p.bake(5);
}

// ── The near wall, and the rooms beyond it ────────────────────────────────

const WOOD: Ink = { h: 0.55, a: 0.13 };
const EDGE: Ink = { h: 0.85, a: 0.22 };

/** What the shaft wall is built of: courses to a tile, how rough its face is, its tone, its relief and how uneven that is. */
const COURSE: readonly { rows: number; bite: number; a: number; h: number; jit: number }[] = [
  { rows: 45, bite: 1, a: 0.4, h: 0.62, jit: 0.24 },
  { rows: 60, bite: 0.7, a: 0.46, h: 0.6, jit: 0.1 },
  { rows: 52, bite: 0.6, a: 0.42, h: 0.66, jit: 0.12 },
  { rows: 33, bite: 0.5, a: 0.4, h: 0.6, jit: 0.16 },
  { rows: 45, bite: 1, a: 0.32, h: 0.55, jit: 0.3 },
  { rows: 39, bite: 0.4, a: 0.38, h: 0.6, jit: 0.1 },
  { rows: 20, bite: 0.4, a: 0.32, h: 0.6, jit: 0.2 },
  { rows: 27, bite: 1.1, a: 0.3, h: 0.62, jit: 0.2 }
];

type Room = (p: Pad, x0: number, ceil: number, floor: number) => void;

const pane = (p: Pad, x: number, ceil: number, w: number, light: number): void => {
  p.rect(x - 0.25, ceil + 2.4, w + 0.5, 6, EDGE);
  p.rect(x, ceil + 2.65, w, 5.5, { h: 0.05, a: 0.5, e: 0 });
  p.wash("C", x + w / 2, ceil + 5, w * 0.8, 4, 1, light);
  for (let i = 1; i < 3; i++) p.rect(x + (w * i) / 3 - 0.05, ceil + 2.65, 0.1, 5.5, EDGE);
  p.rect(x, ceil + 5, w, 0.1, EDGE);
};

const bedroom: Room = (p, x0, ceil, floor) => {
  p.rect(x0 + 2.4, floor - 3.9, 0.4, 2.8, WOOD);
  p.rect(x0 + 2.6, floor - 2.7, 6.2, 1.5, { h: 0.6, a: 0.2 });
  p.rect(x0 + 2.8, floor - 3.2, 1.6, 0.6, { h: 0.8, a: 0.3 });
  p.rect(x0 + 10.4, floor - 3, 1.5, 1.9, WOOD);
  p.wash("E", x0 + 11.1, floor - 4.4, 5.2, 5, 1, 0.42);
  p.poly([[x0 + 10.6, floor - 4.9], [x0 + 11.6, floor - 4.9], [x0 + 11.95, floor - 3.8], [x0 + 10.25, floor - 3.8]], { h: 0.7, a: 0.5, e: 0.75 });
  pane(p, x0 + 5, ceil, 2.6, 0.4);
};
const windows: Room = (p, x0, ceil) => {
  pane(p, x0 + 2, ceil, 2.2, 0.55);
  pane(p, x0 + 6.4, ceil, 2.2, 0.55);
  pane(p, x0 + 10.8, ceil, 2.2, 0.4);
};
const music: Room = (p, x0, ceil, floor) => {
  p.rect(x0 + 3, floor - 4.4, 5, 3.3, WOOD);
  p.rect(x0 + 2.7, floor - 3, 5.6, 0.5, EDGE);
  p.rect(x0 + 3.2, floor - 2.9, 4.6, 0.18, { h: 0.9, a: 0.5 });
  sheet(p, x0 + 10, floor - 4.4, 3.4, 3.4, 0.3);
  for (const [fx, fy, w, h] of [[3.6, 3, 1.4, 1.9], [5.8, 2.7, 1.9, 1.4], [10.6, 2.8, 1.6, 2.1]] as const) {
    p.rect(x0 + fx, ceil + fy, w, h, EDGE);
    p.rect(x0 + fx + 0.16, ceil + fy + 0.16, w - 0.32, h - 0.32, { h: 0.4, a: 0.1 });
  }
  p.wash("E", x0 + 5.4, floor - 5, 3.2, 3, 1, 0.24);
};
const shelves = (sacs: boolean): Room => (p, x0, ceil, floor) => {
  for (let y = ceil + 2.6; y < floor - 1.4; y += 2.1) {
    p.rect(x0 + 1.6, y, 9, 0.2, EDGE);
    if (sacs) continue;
    for (let x = x0 + 1.9; x < x0 + 9.6; x += p.rng.range(1.2, 1.7)) {
      const n = 1 + Math.floor(p.rng.next() * 4);
      for (let k = 0; k < n; k++) p.rect(x, y - 0.32 - k * 0.34, 1.05, 0.28, { h: 0.7, a: 0.36 - k * 0.02 });
    }
  }
  for (const x of [1.6, 4.6, 7.6, 10.5]) p.rect(x0 + x, ceil + 2, 0.2, floor - ceil - 3.1, WOOD);
  if (sacs) for (let i = 0; i < 9; i++) parcel(p, x0 + 2.3 + p.rng.next() * 8, ceil + 2.1 + Math.floor(p.rng.next() * 4) * 2.1, 0.5, 0.42);
  else p.wash("E", x0 + 13, ceil + 3, 4, 5, 1, 0.3);
  cobweb(p, x0 + 0.2, ceil + 0.1, 3.4, 0.1, 1.45, 0.4);
};
const laundry: Room = (p, x0, ceil, floor) => {
  p.line([[x0, ceil + 2], [x0 + 8, ceil + 2.7], [x0 + 19, ceil + 2]], 0.05, EDGE);
  for (const [x, w, h] of [[1.2, 3.4, 5], [5.2, 2.4, 4], [8.6, 4, 5.4]] as const) sheet(p, x0 + x, ceil + 2.4, w, h, 0.36);
  p.oval(x0 + 14.5, floor - 2.4, 1.5, 1.4, { h: 0.6, a: 0.2 });
  p.oval(x0 + 14.5, floor - 2.4, 1, 0.94, { h: 0.1, a: 0.06, e: 0.2 });
};
const scullery: Room = (p, x0, ceil, floor) => {
  p.rect(x0 + 1.8, floor - 4.2, 7.2, 3.1, { h: 0.6, a: 0.14 });
  for (const x of [2.3, 5.7]) {
    const q = new Path2D();
    q.roundRect(x0 + x, floor - 3.6, 2.8, 1.8, 0.2);
    p.fill(q, { h: 0.2, a: 0.1, e: 0 });
    shine(p, q, x0 + x + 1.4, floor - 1.9, 2, 1.5, x < 3 ? 0.95 : 0.3);
    p.stroke(q, 0.1, EDGE);
  }
  p.wash("E", x0 + 4, floor - 3, 5, 4, 1, 0.22);
  p.line([[x0 + 1, ceil + 2.2], [x0 + 15, ceil + 2.2]], 0.1, EDGE);
  for (let i = 0; i < 7; i++) pot(p, x0 + 1.8 + i * 1.9, ceil + 2.2, 0.5 + p.rng.next() * 0.3, i % 2 === 0);
  p.rect(x0 + 11, floor - 3.2, 5, 0.3, EDGE);
  for (const x of [11.5, 15.2]) p.rect(x0 + x, floor - 2.9, 0.3, 1.8, WOOD);
};
const glasshouse: Room = (p, x0, ceil, floor) => {
  for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) p.rect(x0 + 0.6 + i * 2, ceil + 0.5 + k * 2.4, 1.86, 2.26, { h: 0.3, a: 0.34 + p.rng.next() * 0.2, e: 0.1 * p.rng.next() });
  branch(p, x0 + 6, floor - 1.6, -1.6, 7, 0.44, 0.5);
  for (const x of [3.4, 6, 11]) p.poly([[x0 + x - 0.8, floor - 2.4], [x0 + x + 0.8, floor - 2.4], [x0 + x + 0.55, floor - 1.1], [x0 + x - 0.55, floor - 1.1]], { h: 0.7, a: 0.2, e: 0 });
};
const dormitory: Room = (p, x0, ceil, floor) => {
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    const x = x0 + 2 + i * 2.8;
    const y = floor - 2.6 - r * 3.4;
    p.line([[x - 0.9, y], [x, y - 1.6], [x + 0.9, y]], 0.03, { h: 0.9, a: 0.4 });
    cradle(p, x, y, 0.95, 0.36 - r * 0.06);
  }
  p.wash("E", x0 + 9, floor - 4, 6, 4, 1, 0.2);
  for (let i = 0; i < 9; i++) star(p, x0 + 1.5 + i * 2, ceil + 1.6 + (i % 3) * 0.3, 0.2, { h: 0.8, a: 0.4 });
};
const spools: Room = (p, x0, ceil, floor) => {
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) {
    const x = x0 + 1.4 + i * 2.05;
    const y = ceil + 2.2 + r * 2.4;
    p.rect(x - 0.55, y - 0.9, 1.1, 0.16, EDGE);
    p.rect(x - 0.55, y + 0.7, 1.1, 0.16, EDGE);
    p.oval(x, y, 0.42, 0.74, { h: 0.7, a: p.rng.range(0.28, 0.5) });
    strand(p, x, y, x0 - 0.5, y + p.rng.range(-3, 3), 0.3, 0.025, 0.5);
  }
  p.wash("E", x0 + 10, floor - 6, 7, 6, 1, 0.16);
};
const loft: Room = (p, x0, ceil, floor) => {
  p.rect(x0, ceil, 19, floor - ceil, { h: 0.4, a: 0.6, e: 0.05 });
  p.wash("E", x0 + 9, floor - 1, 12, 5, 1, 0.26);
  for (let i = 0; i < 6; i++) p.line([[x0 + i * 3.6, floor], [x0 + i * 3.6 + 5, ceil]], 0.4, { h: 0.7, a: 0.1, e: 0 });
  p.rect(x0, floor - 1.3, 19, 1.3, { h: 0.6, a: 0.12, e: 0 });
  for (const x of [5, 6.4, 13]) p.rect(x0 + x, floor - 3.6, 0.9, 2.4, { h: 0.7, a: 0.1, e: 0 });
};
/** From the lowest storey of the tile up. */
const ROOMS: readonly (readonly Room[])[] = [
  [bedroom, windows, music],
  [laundry, shelves(false), bedroom],
  [scullery, shelves(true), scullery],
  [windows, music, windows],
  [glasshouse, bedroom, glasshouse],
  [dormitory, shelves(true), dormitory],
  [spools, dormitory, spools],
  [loft, spools, loft]
];

export function* paintWall(floor: number, px: number): Job<Relief> {
  const W = 22;
  const p = new Pad(W, TILE, px, 37 + floor * 7, { h: 0.2, a: 0.16, e: 0 }, true);
  yield;
  const LIP = 0.7;
  const THICK = 3.1;
  const rooms = ROOMS[floor] as readonly Room[];
  for (let f = 0; f < 3; f++) {
    const top = f * STOREY;
    const ceil = top + 1.5;
    const foot = top + STOREY;
    // Room: papered wall, skirting, picture rail.
    p.rect(THICK, ceil, W, STOREY - 1.5, { h: 0.24, a: 0.15 });
    for (let x = THICK + 0.4; x < W; x += 0.85) p.rect(x, ceil, 0.4, STOREY - 1.5, { h: 0.26, a: 0.17 });
    p.rect(THICK, foot - 1.2, W, 1.2, { h: 0.4, a: 0.2 });
    p.rect(THICK, foot - 1.25, W, 0.14, { h: 0.7, a: 0.26 });
    p.rect(THICK, ceil + 1.5, W, 0.12, { h: 0.6, a: 0.22 });
    (rooms[2 - f] as Room)(p, THICK, ceil, foot);
    // Floor slab between storeys.
    p.rect(THICK - 0.4, top, W, 1.5, { h: 0.62, a: 0.2, e: 0 });
    p.rect(THICK - 0.4, top, W, 0.16, { h: 0.92, a: 0.3, e: 0 });
    for (let x = THICK + 1; x < W; x += 2.6) p.rect(x, top + 0.5, 1.5, 0.6, { h: 0.3, a: 0.12, e: 0 });
    yield;
  }

  // The shaft wall in section, chipped at the face.
  const c = COURSE[floor] as (typeof COURSE)[number];
  const bh = p.uh / c.rows;
  p.rect(LIP - 0.1, -1, THICK - LIP + 0.1, p.uh + 2, { h: 0.25, a: 0.18, e: 0 });
  const face: [number, number][] = [];
  for (let r = 0; r < c.rows; r++) {
    const y = r * bh;
    const bite = p.rng.next();
    const lip = LIP + ((bite < 0.16 ? 0.28 : bite < 0.5 ? 0.08 : 0) - p.rng.next() * 0.1) * c.bite;
    face.push([lip, y]);
    const cuts = floor === 6 ? [2.1] : r % 2 ? [0.75, 1.75] : [1.25];
    const xs = [lip, ...cuts.map((k) => LIP + k), THICK];
    for (let i = 0; i < xs.length - 1; i++) {
      const l = xs[i] as number;
      const q = new Path2D();
      q.roundRect(l + 0.03, y + 0.035, (xs[i + 1] as number) - l - 0.06, bh - 0.07, i === 0 ? 0.13 : 0.06);
      p.fill(q, { h: c.h + (p.rng.next() - 0.5) * c.jit, a: (i === 0 ? c.a : c.a * 0.75) + (p.rng.next() - 0.5) * 0.12, e: 0 });
      if (floor === 7) for (const k of [0.25, 0.75]) p.oval(l + 0.25, y + bh * k, 0.07, 0.07, { h: 1, a: 0.42 });
    }
  }
  yield;
  // Silk laid over the stone in bands, thicker every floor.
  const k = SILK[floor] as number;
  for (let i = 0; i < Math.round(k * 34); i++) {
    const y = p.rng.next() * p.uh;
    const d = p.rng.range(0.2, 1.4);
    p.wrap(() => {
      for (let j = 0; j < 3; j++) strand(p, LIP - 0.05, y + j * 0.12, THICK + 0.1, y + d + j * 0.1, 0.12, 0.05, 0.5);
    });
    if (i % 6 === 5) yield;
  }
  // Carve the open shaft away.
  p.M.fillStyle = "#000";
  p.M.fillRect(-1, -1, LIP + 1.45, p.uh + 2);
  p.M.fillStyle = "#fff";
  for (const [lip, y] of face) {
    p.M.beginPath();
    p.M.roundRect(lip, y + 0.02, 2, bh - 0.04, 0.12);
    p.M.fill();
  }
  p.M.fillRect(LIP + 0.42, -1, 3, p.uh + 2);
  yield;
  return yield* p.bake(7);
}
