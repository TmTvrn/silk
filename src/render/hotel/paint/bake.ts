/**
 * From canvases to relief: the wear and tear that nobody has to paint. Whatever
 * stands proud is rubbed pale at its edges, whatever lies under a ledge is in its
 * shade and keeps the dirt, and nothing is quite the same colour all over.
 */
import type { Job } from "../../../shared/job.ts";
import { smooth } from "../../../shared/math.ts";
import { Rng } from "../../../sim/rng.ts";
import type { Relief } from "../../engine/relief.ts";
import type { Ctx, Pad } from "./pad.ts";

/** How far up a texel looks for whatever might be shading it, in world units, and how wide it looks. */
const ABOVE = 0.34;
const WIDE = 0.5;

const pixels = (c: Ctx): Uint8ClampedArray => c.getImageData(0, 0, c.canvas.width, c.canvas.height).data;

/** The heights again, half the size and out of focus. */
function blurred(p: Pad): Ctx {
  const { canvas } = p.H;
  const { width, height } = p.T.canvas;
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(p.uw / WIDE));
  small.height = Math.max(1, Math.round(p.uh / WIDE));
  const s = small.getContext("2d") as Ctx;
  s.imageSmoothingQuality = "medium";
  s.drawImage(canvas, 0, 0, small.width, small.height);
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const o = out.getContext("2d", { willReadFrequently: true }) as Ctx;
  o.drawImage(small, 0, 0, width, height);
  return o;
}

export function* bake(p: Pad, grain: number, wear = 1): Job<Relief> {
  const w = p.H.canvas.width;
  const h = p.H.canvas.height;
  const H = pixels(p.H);
  yield;
  const C = pixels(p.C);
  yield;
  const E = pixels(p.E);
  yield;
  const M = pixels(p.M);
  yield;
  const B = pixels(blurred(p));
  yield;
  const out = new Uint8Array(w * h * 4);
  const noise = mottle();
  yield;
  const hw = p.T.canvas.width;
  const hh = p.T.canvas.height;
  const up = Math.round(ABOVE * p.s * (hh / h));
  // The mottling is stretched to a whole number of tiles, so the seam does not show.
  const across = (NOISE * Math.max(1, Math.round(w / 420))) / w;
  const down = (NOISE * Math.max(1, Math.round(h / 420))) / h;
  const column = Int32Array.from({ length: w }, (_, x) => Math.floor(x * across) % NOISE);
  const above = Int32Array.from({ length: w }, (_, x) => (x * hw / w | 0) * 4);
  let dust = 1;
  for (let y = 0; y < h; y++) {
    // Row 0 of the texture is the bottom of the tile.
    const from = h - 1 - y;
    let i = from * w * 4;
    let o = y * w * 4;
    const row = (Math.floor(from * down) % NOISE) * NOISE;
    const over = (((from * hh / h | 0) - up + hh) % hh) * hw * 4;
    for (let x = 0; x < w; x++, i += 4, o += 4) {
      const high = H[i] as number;
      const cover = M[i] as number;
      if (cover === 0) {
        // Nobody will see this, but its neighbours are smoothed into it.
        out[o] = high;
        out[o + 1] = C[i] as number;
        continue;
      }
      const n = (noise[row + (column[x] as number)] as number) - 0.5;
      dust = Math.imul(dust, 1103515245) + 12345;
      const g = ((dust >>> 16) / 65536 - 0.5) * grain;
      const under = ((B[over + (above[x] as number)] as number) - high) * wear;
      const shade = under > 0 ? Math.max(0.55, 1 - under * 0.0042) : Math.min(1.16, 1 - under * 0.0016);
      out[o] = clamp8(high + n * 16 + g * 0.6);
      out[o + 1] = clamp8((C[i] as number) * (1 + n * 0.55) * shade + g);
      out[o + 2] = E[i] as number;
      out[o + 3] = cover;
    }
    if (y % 40 === 39) yield;
  }
  yield;
  return { data: out, cols: w, rows: h, tone: yield* tones(p), toneCols: hw, toneRows: hh, width: p.uw, height: p.uh };
}

/** Pigment as it is, right way up, and slack taken from full so that most of the hotel needs no telling. */
function* tones(p: Pad): Job<Uint8Array> {
  const { width: w, height: h } = p.T.canvas;
  const T = pixels(p.T);
  yield;
  const S = p.stirs ? pixels(p.S) : null;
  yield;
  const out = new Uint8Array(T.length);
  const row = w * 4;
  for (let y = 0; y < h; y++) out.set(T.subarray((h - 1 - y) * row, (h - y) * row), y * row);
  yield;
  if (S) for (let y = 0; y < h; y++) {
    const src = (h - 1 - y) * row;
    for (let x = 0; x < row; x += 4) out[y * row + x + 3] = 255 - (S[src + x] as number);
  }
  return out;
}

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
