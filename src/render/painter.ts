/**
 * The brushes the hotel is painted with.
 *
 * Nothing here is a finished picture. Each layer is painted as relief data
 * (height, albedo, warm light, coverage) and lit in the shader, so stonework
 * can sit in moonlight, lamplight or dawn, and every flash and fling lights the
 * architecture for real. Painting is done a sliver at a time (`Job`), so the
 * next floor is made while you are busy with this one. What is painted is in
 * dress.ts (the shaft) and landing.ts (the doorways).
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

/** Something painted a little at a time: every yield is a place to stop for this frame. */
export type Job<T> = Generator<undefined, T>;

type Ctx = CanvasRenderingContext2D;
export type Pts = readonly (readonly [number, number])[];
export interface Ink {
  h?: number;
  a?: number;
  e?: number;
}

export class Pad {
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
  line(pts: Pts, width: number, ink: Ink, alpha = 1, cover = true): void {
    const p = new Path2D();
    pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    this.stroke(p, width, ink, alpha, cover);
  }
  poly(pts: Pts, ink: Ink, alpha = 1, cover = true): void {
    const p = new Path2D();
    pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    this.fill(p, ink, alpha, cover);
  }
  oval(x: number, y: number, rx: number, ry: number, ink: Ink, alpha = 1, turn = 0): void {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, turn, 0, 7);
    this.fill(p, ink, alpha);
  }
  hoop(x: number, y: number, rx: number, ry: number, width: number, ink: Ink, alpha = 1): void {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, 0, 0, 7);
    this.stroke(p, width, ink, alpha);
  }
  /** Runs a drawing inside a shape. */
  within(path: Path2D, draw: () => void): void {
    this.each((c) => {
      c.save();
      c.clip(path);
    });
    draw();
    this.each((c) => c.restore());
  }
  /** Runs a drawing with its origin moved. */
  at(x: number, y: number, draw: () => void, turn = 0, sx = 1, sy = 1): void {
    this.each((c) => {
      c.save();
      c.translate(x, y);
      if (turn) c.rotate(turn);
      if (sx !== 1 || sy !== 1) c.scale(sx, sy);
    });
    draw();
    this.each((c) => c.restore());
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

  *bake(grain: number): Job<Relief> {
    const w = this.H.canvas.width;
    const h = this.H.canvas.height;
    const get = (c: Ctx): Uint8ClampedArray => c.getImageData(0, 0, w, h).data;
    const H = get(this.H);
    yield;
    const C = get(this.C);
    yield;
    const E = get(this.E);
    yield;
    const M = get(this.M);
    yield;
    const out = new Uint8Array(w * h * 4);
    const noise = mottle();
    yield;
    // The mottling is stretched to a whole number of tiles, so the seam does not show.
    const across = (NOISE * Math.max(1, Math.round(w / 420))) / w;
    const down = (NOISE * Math.max(1, Math.round(h / 420))) / h;
    for (let y = 0; y < h; y++) {
      // Row 0 of the texture is the bottom of the tile.
      const src = (h - 1 - y) * w * 4;
      const dst = y * w * 4;
      const row = (Math.floor((h - 1 - y) * down) % NOISE) * NOISE;
      for (let x = 0; x < w; x++) {
        const i = src + x * 4;
        const o = dst + x * 4;
        const n = (noise[row + (Math.floor(x * across) % NOISE)] as number) - 0.5;
        const g = (Math.random() - 0.5) * grain;
        out[o] = clamp8((H[i] as number) + n * 16 + g * 0.6);
        out[o + 1] = clamp8((C[i] as number) * (1 + n * 0.55) + g);
        out[o + 2] = E[i] as number;
        out[o + 3] = M[i] as number;
      }
      if (y % 48 === 47) yield;
    }
    return { data: out, w, h, uw: this.uw, uh: this.uh };
  }
}

/** Runs a job to its end, now. */
export function finish<T>(job: Job<T>): T {
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
  }
}

const grey = (v: number): string => {
  const n = Math.round(Math.max(0, Math.min(1, v)) * 255);
  return `rgb(${n},${n},${n})`;
};
const clamp8 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Low-frequency mottling keeps flat areas from looking digital. One tile of it does for everything. */
const NOISE = 256;
let mottled: Float32Array | null = null;
function mottle(): Float32Array {
  if (mottled) return mottled;
  const rng = new Rng(5);
  const out = new Float32Array(NOISE * NOISE);
  let amp = 0.55;
  for (let o = 0; o < 3; o++) {
    const n = 4 << o;
    const g = Float32Array.from({ length: n * n }, () => rng.next());
    const at = (x: number, y: number): number => g[(y % n) * n + (x % n)] as number;
    for (let y = 0; y < NOISE; y++) {
      const fy = (y / NOISE) * n;
      const y0 = Math.floor(fy);
      const ty = smooth(fy - y0);
      for (let x = 0; x < NOISE; x++) {
        const fx = (x / NOISE) * n;
        const x0 = Math.floor(fx);
        const tx = smooth(fx - x0);
        const a = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
        const b = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
        out[y * NOISE + x] = (out[y * NOISE + x] as number) + (a * (1 - ty) + b * ty) * amp;
      }
    }
    amp *= 0.5;
  }
  return (mottled = out);
}
const smooth = (t: number): number => t * t * (3 - 2 * t);

export function masonry(p: Pad, x0: number, x1: number, bw: number, bh: number, base: number, jitter: number): void {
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
export function strand(p: Pad, ax: number, ay: number, bx: number, by: number, sag: number, w: number, alpha: number): void {
  const path = new Path2D();
  path.moveTo(ax, ay);
  path.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag * 2, bx, by);
  p.stroke(path, w, { h: 0.95, a: 1 }, alpha);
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

/** Out-of-focus cables and webbing close to the lens. */
export function paintNear(px: number): Relief {
  const p = new Pad(26, 60, px, 53, { h: 0, a: 0, e: 0 }, false);
  p.line([[1.1, -1], [2.0, 30], [1.1, 61]], 0.5, { h: 0.2, a: 0.05 }, 0.9);
  p.line([[25.2, -1], [24.2, 26], [25.2, 61]], 0.34, { h: 0.2, a: 0.05 }, 0.8);
  p.wrap(() => {
    p.line([[-1, 44], [27, 47.5]], 0.8, { h: 0.2, a: 0.05 }, 0.7);
    strand(p, -1, 12, 27, 7, 4, 0.12, 0.16);
  });
  const r = finish(p.bake(0));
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
