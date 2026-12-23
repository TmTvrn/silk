/**
 * What the hotel is painted on: six canvases at once.
 *
 * Nothing painted here is a finished picture. Each layer is relief data (height,
 * albedo, warm light, coverage; and at half the size what it is made of, and how
 * firmly it is fixed) and is lit in the shader, so stonework can sit in moonlight,
 * lamplight or dawn, and every flash and fling lights the architecture for real.
 * Painting is done a sliver at a time (`Job`), so the next floor is made while
 * you are busy with this one. What becomes of it afterwards is in bake.ts.
 */
import { Rng } from "../../../sim/rng.ts";
import type { Pigment } from "./pigments.ts";
import { PLAIN } from "./pigments.ts";

export type Ctx = CanvasRenderingContext2D;
export type Pts = readonly (readonly [number, number])[];
export interface Ink {
  h?: number;
  a?: number;
  e?: number;
  /** What it is made of; left out, it is whatever was there before. */
  t?: Pigment;
}
/** Hue is painted at this much of the size. */
const COARSE = 0.5;

export class Pad {
  readonly H: Ctx;
  readonly C: Ctx;
  readonly E: Ctx;
  readonly M: Ctx;
  /** Pigment, and slack: how far a thing can stir, black to white. */
  readonly T: Ctx;
  readonly S: Ctx;
  /** Whether anything on it can stir at all. */
  stirs = false;
  rng: Rng;
  readonly uw: number;
  readonly uh: number;
  readonly s: number;
  constructor(uw: number, uh: number, s: number, seed: number, base: Ink, solid: boolean) {
    this.uw = uw;
    this.uh = uh;
    this.s = s;
    this.rng = new Rng(seed);
    const mk = (css: string, k = 1): Ctx => {
      const c = document.createElement("canvas");
      c.width = Math.round(uw * s * k);
      c.height = Math.round(uh * s * k);
      const x = c.getContext("2d", { willReadFrequently: true }) as Ctx;
      x.fillStyle = css;
      x.fillRect(0, 0, c.width, c.height);
      x.setTransform(s * k, 0, 0, s * k, 0, 0);
      x.lineCap = "round";
      x.lineJoin = "round";
      return x;
    };
    this.H = mk(grey(base.h ?? 0));
    this.C = mk(grey(base.a ?? 0));
    this.E = mk(grey(base.e ?? 0));
    this.M = mk(grey(solid ? 1 : 0));
    this.T = mk((base.t ?? PLAIN).css, COARSE);
    this.S = mk(grey(0), COARSE);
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
    f(this.T);
    f(this.S);
  }
  fill(path: Path2D, ink: Ink, alpha = 1, cover = true): void {
    this.paint((c) => c.fill(path), ink, alpha, cover);
  }
  stroke(path: Path2D, width: number, ink: Ink, alpha = 1, cover = true): void {
    this.each((c) => (c.lineWidth = width));
    this.paint((c) => c.stroke(path), ink, alpha, cover);
  }
  private paint(op: (c: Ctx) => void, ink: Ink, alpha: number, cover: boolean): void {
    const one = (c: Ctx, css: string): void => {
      c.globalAlpha = alpha;
      c.fillStyle = c.strokeStyle = css;
      op(c);
      c.globalAlpha = 1;
    };
    if (ink.h !== undefined) one(this.H, grey(ink.h));
    if (ink.a !== undefined) one(this.C, grey(ink.a));
    if (ink.e !== undefined) one(this.E, grey(ink.e));
    if (ink.t) one(this.T, ink.t.css);
    if (cover) one(this.M, "#fff");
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
  /** Soft round wash on one channel. */
  wash(channel: "H" | "C" | "E", cx: number, cy: number, rx: number, ry: number, v: number, alpha: number): void {
    const n = Math.round(v * 255);
    soft(this[channel], cx, cy, rx, ry, `${n},${n},${n}`, alpha);
  }
  /** A wash that runs from one edge of a rectangle to the other: down it, or across. */
  fade(channel: "H" | "C" | "E", x: number, y: number, w: number, h: number, v: number, from: number, to: number, across = false): void {
    const c = this[channel];
    const n = Math.round(v * 255);
    const g = across ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `rgba(${n},${n},${n},${from})`);
    g.addColorStop(1, `rgba(${n},${n},${n},${to})`);
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
  }
  /** The same with a pigment: rust, moss, soot, lamp smoke. */
  stain(cx: number, cy: number, rx: number, ry: number, t: Pigment, alpha: number): void {
    soft(this.T, cx, cy, rx, ry, t.rgb, alpha);
  }
  /** Lets a shape stir in the draught: not at all at `y0`, where it is pinned, and by `k` at `y1`. */
  slacken(path: Path2D, y0: number, y1: number, k: number): void {
    this.stirs = true;
    const c = this.S;
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, "#000");
    g.addColorStop(1, grey(k));
    c.fillStyle = c.strokeStyle = g;
    // A little of what is round it goes with it, or its edge would tear.
    c.lineWidth = 0.5;
    c.globalAlpha = 0.5;
    c.stroke(path);
    c.globalAlpha = 1;
    c.fill(path);
  }
  /** The same for a line, all of it alike: twigs, threads. */
  loosen(path: Path2D, width: number, k: number): void {
    this.stirs = true;
    this.S.lineWidth = width;
    this.S.strokeStyle = grey(k);
    this.S.stroke(path);
  }
}

const grey = (v: number): string => {
  const n = Math.round(Math.max(0, Math.min(1, v)) * 255);
  return `rgb(${n},${n},${n})`;
};
function soft(c: Ctx, cx: number, cy: number, rx: number, ry: number, rgb: string, alpha: number): void {
  c.save();
  c.translate(cx, cy);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(0.5, `rgba(${rgb},${alpha * 0.38})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
