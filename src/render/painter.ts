/**
 * Paints the shaft: an abandoned grand hotel's lift, seen as a cutaway.
 *
 * Nothing here is a finished picture. Each layer is painted as relief data
 * (height, albedo, warm light, coverage) and lit in the shader, so one set of
 * stonework can sit in moonlight, dusk, lamplight or dawn, and every flash and
 * fling lights the architecture for real.
 */
import { Rng } from "../sim/rng.ts";

export interface Relief {
  data: Uint8Array;
  w: number;
  h: number;
  /** Size in world units. */
  uw: number;
  uh: number;
}

type Ctx = CanvasRenderingContext2D;
interface Ink {
  h?: number;
  a?: number;
  e?: number;
}

class Pad {
  readonly H: Ctx;
  readonly C: Ctx;
  readonly E: Ctx;
  readonly M: Ctx;
  readonly rng: Rng;
  readonly uw: number;
  readonly uh: number;
  readonly s: number;
  constructor(uw: number, uh: number, s: number, seed: number, base: Required<Ink>, solid: boolean) {
    this.uw = uw;
    this.uh = uh;
    this.s = s;
    this.rng = new Rng(seed);
    const mk = (v: number): Ctx => {
      const c = document.createElement("canvas");
      c.width = Math.round(uw * s);
      c.height = Math.round(uh * s);
      const x = c.getContext("2d", { willReadFrequently: true }) as Ctx;
      x.fillStyle = grey(v);
      x.fillRect(0, 0, c.width, c.height);
      x.setTransform(s, 0, 0, s, 0, 0);
      x.lineCap = "round";
      x.lineJoin = "round";
      return x;
    };
    this.H = mk(base.h);
    this.C = mk(base.a);
    this.E = mk(base.e);
    this.M = mk(solid ? 1 : 0);
  }

  /** Runs a drawing three times so it tiles across the top and bottom edges. */
  wrap(draw: () => void): void {
    for (const dy of [-this.uh, 0, this.uh]) {
      this.each((c) => {
        c.save();
        c.translate(0, dy);
      });
      draw();
      this.each((c) => c.restore());
    }
  }
  each(f: (c: Ctx) => void): void {
    f(this.H);
    f(this.C);
    f(this.E);
    f(this.M);
  }
  fill(path: Path2D, ink: Ink, alpha = 1, cover = true): void {
    this.paint((c) => c.fill(path), ink, alpha, cover);
  }
  stroke(path: Path2D, width: number, ink: Ink, alpha = 1, cover = true): void {
    this.each((c) => (c.lineWidth = width));
    this.paint((c) => c.stroke(path), ink, alpha, cover);
  }
  private paint(op: (c: Ctx) => void, ink: Ink, alpha: number, cover: boolean): void {
    const one = (c: Ctx, v: number | undefined): void => {
      if (v === undefined) return;
      c.globalAlpha = alpha;
      c.fillStyle = c.strokeStyle = grey(v);
      op(c);
      c.globalAlpha = 1;
    };
    one(this.H, ink.h);
    one(this.C, ink.a);
    one(this.E, ink.e);
    if (cover) one(this.M, 1);
  }
  rect(x: number, y: number, w: number, h: number, ink: Ink, alpha = 1, cover = true): void {
    const p = new Path2D();
    p.rect(x, y, w, h);
    this.fill(p, ink, alpha, cover);
  }
  line(pts: readonly (readonly [number, number])[], width: number, ink: Ink, alpha = 1, cover = true): void {
    const p = new Path2D();
    pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    this.stroke(p, width, ink, alpha, cover);
  }
  /** Soft vertical or radial wash on one channel. */
  wash(channel: "H" | "C" | "E", cx: number, cy: number, rx: number, ry: number, v: number, alpha: number): void {
    const c = this[channel];
    c.save();
    c.translate(cx, cy);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    const n = Math.round(v * 255);
    g.addColorStop(0, `rgba(${n},${n},${n},${alpha})`);
    g.addColorStop(0.5, `rgba(${n},${n},${n},${alpha * 0.38})`);
    g.addColorStop(1, `rgba(${n},${n},${n},0)`);
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }

  bake(grain: number): Relief {
    const w = this.H.canvas.width;
    const h = this.H.canvas.height;
    const get = (c: Ctx): Uint8ClampedArray => c.getImageData(0, 0, w, h).data;
    const H = get(this.H);
    const C = get(this.C);
    const E = get(this.E);
    const M = get(this.M);
    const out = new Uint8Array(w * h * 4);
    // Low-frequency mottling plus grain keeps flat areas from looking digital.
    const noise = mottle(w, h, 9, this.rng);
    for (let y = 0; y < h; y++) {
      // Row 0 of the texture is the bottom of the tile.
      const src = (h - 1 - y) * w * 4;
      const dst = y * w * 4;
      for (let x = 0; x < w; x++) {
        const i = src + x * 4;
        const o = dst + x * 4;
        const n = (noise[(h - 1 - y) * w + x] as number) - 0.5;
        const g = (Math.random() - 0.5) * grain;
        out[o] = clamp8((H[i] as number) + n * 16 + g * 0.6);
        out[o + 1] = clamp8((C[i] as number) * (1 + n * 0.55) + g);
        out[o + 2] = E[i] as number;
        out[o + 3] = M[i] as number;
      }
    }
    return { data: out, w, h, uw: this.uw, uh: this.uh };
  }
}

const grey = (v: number): string => {
  const n = Math.round(Math.max(0, Math.min(1, v)) * 255);
  return `rgb(${n},${n},${n})`;
};
const clamp8 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Tileable value noise, three octaves. */
function mottle(w: number, h: number, cell: number, rng: Rng): Float32Array {
  const out = new Float32Array(w * h);
  let amp = 0.55;
  for (let o = 0; o < 3; o++) {
    const gx = Math.max(2, Math.round(w / (cell * 14) ) * (1 << o));
    const gy = Math.max(2, Math.round(h / (cell * 14)) * (1 << o));
    const g = new Float32Array(gx * gy);
    for (let i = 0; i < g.length; i++) g[i] = rng.next();
    for (let y = 0; y < h; y++) {
      const fy = (y / h) * gy;
      const y0 = Math.floor(fy);
      const ty = smooth(fy - y0);
      const r0 = (y0 % gy) * gx;
      const r1 = ((y0 + 1) % gy) * gx;
      for (let x = 0; x < w; x++) {
        const fx = (x / w) * gx;
        const x0 = Math.floor(fx);
        const tx = smooth(fx - x0);
        const c0 = x0 % gx;
        const c1 = (x0 + 1) % gx;
        const a = (g[r0 + c0] as number) * (1 - tx) + (g[r0 + c1] as number) * tx;
        const b = (g[r1 + c0] as number) * (1 - tx) + (g[r1 + c1] as number) * tx;
        out[y * w + x] = (out[y * w + x] as number) + (a * (1 - ty) + b * ty) * amp;
      }
    }
    amp *= 0.5;
  }
  return out;
}
const smooth = (t: number): number => t * t * (3 - 2 * t);

function masonry(p: Pad, x0: number, x1: number, bw: number, bh: number, base: number, jitter: number): void {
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
      p.fill(path, { h, a });
      if (p.rng.next() < 0.13) p.fill(path, { h: h - 0.1, a: a * 0.6 }, 0.8);
    }
  }
}

/** Sagging abandoned silk between two points. */
function strand(p: Pad, ax: number, ay: number, bx: number, by: number, sag: number, w: number, alpha: number): void {
  const path = new Path2D();
  path.moveTo(ax, ay);
  path.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag * 2, bx, by);
  p.stroke(path, w, { h: 0.95, a: 1 }, alpha);
}

function cobweb(p: Pad, x: number, y: number, r: number, from: number, to: number, alpha: number): void {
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

/** The back of the shaft: a landing on every floor, seen through its gate. */
export function paintBack(px: number): Relief {
  const FLOOR = 13;
  const W = 28;
  const p = new Pad(W, FLOOR * 4, px, 11, { h: 0.34, a: 0.36, e: 0 }, true);
  const cx = W / 2;
  masonry(p, 0, W, 2.1, 1.0833, 0.42, 0.16);

  // Fluted pilasters run the full height and give the eye a vertical.
  for (const s of [-1, 1]) {
    const x = cx + s * 7.1;
    p.rect(x - 1.25, -1, 2.5, p.uh + 2, { h: 0.6, a: 0.46 });
    for (let i = -2; i <= 2; i++) p.rect(x + i * 0.44 - 0.12, -1, 0.24, p.uh + 2, { h: 0.42, a: 0.34 });
  }

  for (let f = 0; f < 4; f++) {
    const top = f * FLOOR;
    p.wrap(() => {
      // Storey moulding.
      p.rect(0, top - 0.75, W, 1.5, { h: 0.55, a: 0.46 });
      p.rect(0, top - 0.95, W, 0.3, { h: 0.78, a: 0.55 });
      p.rect(0, top + 0.5, W, 0.16, { h: 0.72, a: 0.52 });
      for (let x = 0.5; x < W; x += 1) p.rect(x - 0.22, top - 0.42, 0.44, 0.66, { h: 0.68, a: 0.5 });

      // Stepped doorway.
      const dw = 3.5;
      const dy = top + 3.5;
      const dh = FLOOR - 4.2;
      const arch = (g: number): Path2D => {
        const q = new Path2D();
        const w = dw + g;
        const r = 1.5 + g * 0.5;
        q.moveTo(cx - w, dy + dh);
        q.lineTo(cx - w, dy - g + r);
        q.lineTo(cx - w + r, dy - g);
        q.lineTo(cx + w - r, dy - g);
        q.lineTo(cx + w, dy - g + r);
        q.lineTo(cx + w, dy + dh);
        q.closePath();
        return q;
      };
      p.fill(arch(1.15), { h: 0.62, a: 0.5 });
      p.fill(arch(0.78), { h: 0.74, a: 0.55 });
      p.fill(arch(0.4), { h: 0.58, a: 0.46 });
      const lamp = [0.62, 0.0, 0.3, 0.0][f] as number;
      p.fill(arch(0), { h: 0.06, a: 0.1 });
      if (lamp > 0) {
        const c = p.E;
        c.save();
        c.clip(arch(0));
        p.wash("E", cx + 0.6, dy + dh * 0.86, 5.6, 7.4, 1, lamp);
        c.restore();
      }
      // Corridor receding behind the gate.
      p.line([[cx - dw, dy + dh], [cx - 1.3, dy + dh - 1.9]], 0.05, { h: 0.12, a: 0.18 });
      p.line([[cx + dw, dy + dh], [cx + 1.3, dy + dh - 1.9]], 0.05, { h: 0.12, a: 0.18 });
      p.rect(cx - 1.3, dy + 1.9, 2.6, dh - 3.8, { h: 0.09, a: 0.14, e: lamp * 0.5 });

      // Scissor gate, in a different state on each floor.
      const open = [1, 0.45, 1, 0.72][f] as number;
      const cols = 9;
      const step = ((dw * 2) / cols) * open;
      for (let i = 0; i <= cols; i++) {
        const x = cx - dw + i * step;
        p.rect(x - 0.055, dy + 0.2, 0.11, dh - 0.2, { h: 0.5, a: 0.24, e: 0 });
      }
      for (let i = 0; i < cols; i++) {
        const x = cx - dw + i * step;
        for (let y = dy + 0.4; y < dy + dh - 0.8; y += 1.5) {
          p.line([[x, y], [x + step, y + 1.5]], 0.07, { h: 0.44, a: 0.22, e: 0 });
          p.line([[x + step, y], [x, y + 1.5]], 0.07, { h: 0.48, a: 0.24, e: 0 });
        }
      }

      // The old floor indicator: a half dial with a dead needle.
      const iy = dy - 1.35;
      const dial = new Path2D();
      dial.arc(cx, iy, 1.5, Math.PI, 0);
      dial.closePath();
      p.fill(dial, { h: 0.82, a: 0.62 });
      const inner = new Path2D();
      inner.arc(cx, iy, 1.24, Math.PI, 0);
      inner.closePath();
      p.fill(inner, { h: 0.52, a: 0.4 });
      for (let i = 1; i < 8; i++) {
        const a = Math.PI + (Math.PI * i) / 8;
        p.line([[cx + Math.cos(a) * 0.9, iy + Math.sin(a) * 0.9], [cx + Math.cos(a) * 1.14, iy + Math.sin(a) * 1.14]], 0.06, { h: 0.8, a: 0.62 });
      }
      const na = Math.PI + Math.PI * ([0.2, 0.42, 0.66, 0.88][f] as number);
      p.line([[cx, iy], [cx + Math.cos(na) * 1.05, iy + Math.sin(na) * 1.05]], 0.08, { h: 0.95, a: 0.7 });

      // Sconces beside the pilasters.
      for (const s of [-1, 1]) {
        const sx = cx + s * 10.6;
        const q = new Path2D();
        q.moveTo(sx - 0.55, dy + 1.6);
        q.lineTo(sx + 0.55, dy + 1.6);
        q.lineTo(sx + 0.18, dy + 3.3);
        q.lineTo(sx - 0.18, dy + 3.3);
        q.closePath();
        p.fill(q, { h: 0.86, a: 0.56 });
      }
    });
  }

  // Age: stains running down, cracks, and what she has left behind.
  for (let i = 0; i < 26; i++) {
    const x = p.rng.next() * W;
    const y = p.rng.next() * p.uh;
    p.wrap(() => p.wash("C", x, y + 2, 0.35 + p.rng.next() * 0.8, 3.5, 0.06, 0.3));
  }
  for (let i = 0; i < 9; i++) {
    let x = 2 + p.rng.next() * (W - 4);
    let y = p.rng.next() * p.uh;
    const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < 7; k++) {
      x += (p.rng.next() - 0.5) * 1.1;
      y += 0.35 + p.rng.next() * 0.6;
      pts.push([x, y]);
    }
    p.wrap(() => p.line(pts, 0.06, { h: 0.05, a: 0.12 }));
  }
  return p.bake(9);
}

/** Rails, braces and cables of the lift itself, hanging in the shaft. */
export function paintRig(px: number): Relief {
  const W = 24;
  const p = new Pad(W, 40, px, 23, { h: 0, a: 0, e: 0 }, false);
  const cx = W / 2;
  for (const s of [-1, 1]) {
    const x = cx + s * 8.55;
    p.rect(x - 0.3, -1, 0.6, 42, { h: 0.36, a: 0.3 });
    p.rect(x - 0.1, -1, 0.2, 42, { h: 0.86, a: 0.44 });
    for (let y = 2; y < 40; y += 5) {
      p.rect(x + (s > 0 ? -0.5 : -0.9), y, 1.4, 0.6, { h: 0.62, a: 0.36 });
      for (const k of [-0.36, 0.36]) {
        const b = new Path2D();
        b.arc(x + k, y + 0.3, 0.09, 0, 7);
        p.fill(b, { h: 1, a: 0.5 });
      }
    }
  }
  // One heavy cross-frame per tile, bent out of true.
  p.line([[cx - 8.6, 9], [cx + 8.6, 9.5]], 0.62, { h: 0.6, a: 0.32 });
  p.line([[cx - 8.6, 8.75], [cx + 8.6, 9.25]], 0.1, { h: 0.95, a: 0.44 });
  p.line([[cx - 8.6, 13.4], [cx - 5.2, 9.2]], 0.3, { h: 0.5, a: 0.28 });
  p.line([[cx + 8.6, 13.6], [cx + 5.4, 9.5]], 0.3, { h: 0.5, a: 0.28 });
  // A brace that gave way on one side.
  p.line([[cx - 8.6, 28], [cx - 3.1, 30.4]], 0.44, { h: 0.55, a: 0.3 });
  p.line([[cx - 3.1, 30.4], [cx - 2.5, 31.5]], 0.3, { h: 0.5, a: 0.28 });
  p.line([[cx + 8.6, 28.6], [cx + 6.9, 28.9]], 0.44, { h: 0.55, a: 0.3 });
  // Dead cables.
  p.line([[cx + 2.3, -1], [cx + 2.36, 41]], 0.13, { h: 0.6, a: 0.26 });
  p.line([[cx + 2.72, -1], [cx + 2.66, 41]], 0.13, { h: 0.6, a: 0.26 });
  p.line([[cx - 4.6, -1], [cx - 4.62, 17], [cx - 4.4, 18.2], [cx - 4.75, 19]], 0.1, { h: 0.6, a: 0.24 });
  // Old silk.
  p.wrap(() => {
    strand(p, cx - 8.5, 10, cx + 5.4, 14, 2.6, 0.035, 0.42);
    strand(p, cx - 8.4, 10.6, cx + 2.4, 21, 1.8, 0.03, 0.34);
    strand(p, cx + 8.5, 29, cx - 2.8, 31, 2.2, 0.035, 0.4);
    strand(p, cx + 2.7, 30.6, cx + 8.4, 36, 1.2, 0.03, 0.34);
    cobweb(p, cx - 8.4, 9.4, 3.4, 0.05, 1.5, 0.4);
    cobweb(p, cx + 8.4, 29.1, 2.9, 1.7, 3.1, 0.4);
  });
  return p.bake(5);
}

/** The near wall in section, and the hotel's empty rooms beyond it. */
export function paintWall(px: number): Relief {
  const FLOOR = 13;
  const W = 22;
  const p = new Pad(W, FLOOR * 4, px, 37, { h: 0.2, a: 0.16, e: 0 }, true);
  const EDGE = 0.7;
  const THICK = 3.1;

  for (let f = 0; f < 4; f++) {
    const top = f * FLOOR;
    const ceil = top + 1.5;
    const floor = top + FLOOR;
    p.wrap(() => {
      // Room: papered wall, skirting, picture rail.
      p.rect(THICK, ceil, W, FLOOR - 1.5, { h: 0.24, a: 0.15 });
      for (let x = THICK + 0.4; x < W; x += 0.85) p.rect(x, ceil, 0.4, FLOOR - 1.5, { h: 0.26, a: 0.17 });
      p.rect(THICK, floor - 1.2, W, 1.2, { h: 0.4, a: 0.2 });
      p.rect(THICK, floor - 1.25, W, 0.14, { h: 0.7, a: 0.26 });
      p.rect(THICK, ceil + 1.5, W, 0.12, { h: 0.6, a: 0.22 });
      room(p, f, THICK, ceil, floor);
      // Floor slab between storeys.
      p.rect(THICK - 0.4, top, W, 1.5, { h: 0.62, a: 0.2 });
      p.rect(THICK - 0.4, top, W, 0.16, { h: 0.92, a: 0.3 });
      for (let x = THICK + 1; x < W; x += 2.6) p.rect(x, top + 0.5, 1.5, 0.6, { h: 0.3, a: 0.12 });
    });
  }

  // The shaft wall in section: rough courses, chipped at the face.
  p.each((c) => c.save());
  const rows = Math.round(p.uh / 0.8667);
  const bh = p.uh / rows;
  p.rect(EDGE - 0.1, -1, THICK - EDGE + 0.1, p.uh + 2, { h: 0.25, a: 0.18 });
  const face: [number, number][] = [];
  for (let r = 0; r < rows; r++) {
    const y = r * bh;
    const bite = p.rng.next();
    const lip = EDGE + (bite < 0.16 ? 0.28 : bite < 0.5 ? 0.08 : 0) - p.rng.next() * 0.1;
    face.push([lip, y]);
    const cuts = r % 2 ? [0.75, 1.75] : [1.25];
    const xs = [lip, ...cuts.map((c) => EDGE + c), THICK];
    for (let i = 0; i < xs.length - 1; i++) {
      const l = xs[i] as number;
      const e = xs[i + 1] as number;
      const q = new Path2D();
      q.roundRect(l + 0.03, y + 0.035, e - l - 0.06, bh - 0.07, i === 0 ? 0.13 : 0.06);
      p.fill(q, { h: 0.62 + (p.rng.next() - 0.5) * 0.24, a: (i === 0 ? 0.4 : 0.3) + (p.rng.next() - 0.5) * 0.12 });
    }
  }
  // Carve the open shaft away.
  p.M.fillStyle = grey(0);
  p.M.fillRect(-1, -1, EDGE + 0.45, p.uh + 2);
  p.M.fillStyle = grey(1);
  face.forEach(([lip, y]) => {
    p.M.beginPath();
    p.M.roundRect(lip, y + 0.02, 2, bh - 0.04, 0.12);
    p.M.fill();
  });
  p.M.fillRect(EDGE + 0.42, -1, 3, p.uh + 2);
  p.each((c) => c.restore());
  return p.bake(7);
}

function room(p: Pad, kind: number, x0: number, ceil: number, floor: number): void {
  const wood = { h: 0.55, a: 0.13 };
  const edge = { h: 0.85, a: 0.22 };
  const window = (x: number, w: number, light: number): void => {
    p.rect(x - 0.25, ceil + 2.4, w + 0.5, 6, edge);
    p.rect(x, ceil + 2.65, w, 5.5, { h: 0.05, a: 0.5, e: 0 });
    p.wash("C", x + w / 2, ceil + 5, w * 0.8, 4, 1, light);
    for (let i = 1; i < 3; i++) p.rect(x + (w * i) / 3 - 0.05, ceil + 2.65, 0.1, 5.5, edge);
    p.rect(x, ceil + 5, w, 0.1, edge);
  };
  if (kind === 0) {
    // Bedroom, lamp still burning.
    p.rect(x0 + 2.4, floor - 3.9, 0.4, 2.8, wood);
    p.rect(x0 + 2.6, floor - 2.7, 6.2, 1.5, { h: 0.6, a: 0.2 });
    p.rect(x0 + 2.8, floor - 3.2, 1.6, 0.6, { h: 0.8, a: 0.3 });
    p.rect(x0 + 10.4, floor - 3, 1.5, 1.9, wood);
    p.wash("E", x0 + 11.1, floor - 4.4, 5.2, 5, 1, 0.42);
    const shade = new Path2D();
    shade.moveTo(x0 + 10.6, floor - 4.9);
    shade.lineTo(x0 + 11.6, floor - 4.9);
    shade.lineTo(x0 + 11.95, floor - 3.8);
    shade.lineTo(x0 + 10.25, floor - 3.8);
    shade.closePath();
    p.fill(shade, { h: 0.7, a: 0.5, e: 0.75 });
    window(x0 + 5, 2.6, 0.4);
  } else if (kind === 1) {
    // Ballroom landing: chandelier on the floor side, tall windows.
    window(x0 + 2, 2.2, 0.55);
    window(x0 + 6.4, 2.2, 0.55);
    window(x0 + 10.8, 2.2, 0.4);
    p.line([[x0 + 9.4, ceil], [x0 + 9.4, ceil + 2.2]], 0.07, edge);
    const c = new Path2D();
    c.ellipse(x0 + 9.4, ceil + 2.7, 1.5, 0.35, 0, 0, 7);
    p.stroke(c, 0.09, edge);
    for (let i = -3; i <= 3; i++) p.line([[x0 + 9.4 + i * 0.46, ceil + 2.7], [x0 + 9.4 + i * 0.4, ceil + 3.4]], 0.06, edge);
  } else if (kind === 2) {
    // Music room: an upright piano, sheets over chairs.
    p.rect(x0 + 3, floor - 4.4, 5, 3.3, wood);
    p.rect(x0 + 2.7, floor - 3, 5.6, 0.5, edge);
    p.rect(x0 + 3.2, floor - 2.9, 4.6, 0.18, { h: 0.9, a: 0.5 });
    const s = new Path2D();
    s.moveTo(x0 + 10, floor - 1.1);
    s.quadraticCurveTo(x0 + 10.1, floor - 4.4, x0 + 11.2, floor - 4.6);
    s.quadraticCurveTo(x0 + 11.9, floor - 3.2, x0 + 13.4, floor - 2.7);
    s.lineTo(x0 + 13.6, floor - 1.1);
    s.closePath();
    p.fill(s, { h: 0.6, a: 0.3 });
    for (const [fx, fy, w, h] of [[3.6, 3, 1.4, 1.9], [5.8, 2.7, 1.9, 1.4], [10.6, 2.8, 1.6, 2.1]] as const) {
      p.rect(x0 + fx, ceil + fy, w, h, edge);
      p.rect(x0 + fx + 0.16, ceil + fy + 0.16, w - 0.32, h - 0.32, { h: 0.4, a: 0.1 });
    }
  } else {
    // Linen store: shelves, and her egg sacs.
    for (let y = ceil + 2.6; y < floor - 1.4; y += 2.1) p.rect(x0 + 1.6, y, 9, 0.2, edge);
    for (const x of [1.6, 4.6, 7.6, 10.5]) p.rect(x0 + x, ceil + 2, 0.2, floor - ceil - 3.1, wood);
    for (let i = 0; i < 9; i++) {
      const q = new Path2D();
      const x = x0 + 2.3 + p.rng.next() * 8;
      const y = ceil + 2.6 + Math.floor(p.rng.next() * 4) * 2.1;
      q.ellipse(x, y - 0.42, 0.36, 0.46, 0, 0, 7);
      p.fill(q, { h: 0.85, a: 0.42 });
    }
    cobweb(p, x0 + 0.2, ceil + 0.1, 3.4, 0.1, 1.45, 0.4);
  }
}

/** Out-of-focus cables and webbing close to the lens. */
export function paintNear(px: number): Relief {
  const p = new Pad(26, 60, px, 53, { h: 0, a: 0, e: 0 }, false);
  p.line([[1.1, -1], [2.0, 30], [1.1, 61]], 0.5, { h: 0.2, a: 0.05 }, 0.9);
  p.line([[25.2, -1], [24.2, 26], [25.2, 61]], 0.34, { h: 0.2, a: 0.05 }, 0.8);
  p.wrap(() => {
    p.line([[-1, 44], [27, 47.5]], 0.8, { h: 0.2, a: 0.05 }, 0.7);
    strand(p, -1, 12, 27, 7, 4, 0.12, 0.16);
  });
  const r = p.bake(0);
  // Cheap separable blur on coverage: these are far inside the focal plane.
  const { w, h, data } = r;
  const rad = Math.round(px * 0.22);
  for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
    const src = data.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let k = -rad; k <= rad; k++) {
          const xx = Math.min(w - 1, Math.max(0, x + dx * k));
          const yy = (y + dy * k + h) % h;
          s += src[(yy * w + xx) * 4 + 3] as number;
        }
        data[(y * w + x) * 4 + 3] = s / (rad * 2 + 1);
      }
  }
  return r;
}
