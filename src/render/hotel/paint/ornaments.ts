/** The things the hotel is furnished with. More than one floor has a use for each of them. */
import type { Ink, Pad } from "./pad.ts";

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

/** A paper star. */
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
export function motif(p: Pad, x: number, y: number, r: number, ink: Ink): void {
  for (const s of [-1, 1]) {
    p.poly([[x, y - r * 0.1], [x + s * r * 0.95, y - r * 0.7], [x + s * r, y - r * 0.05], [x + s * r * 0.3, y + r * 0.2]], ink);
    p.poly([[x, y], [x + s * r * 0.72, y + r * 0.2], [x + s * r * 0.45, y + r * 0.72], [x + s * r * 0.08, y + r * 0.3]], ink);
  }
}

/** A winding wheel. */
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
