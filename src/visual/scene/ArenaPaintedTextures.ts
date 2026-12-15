import * as BABYLON from "@babylonjs/core";

/**
 * Deterministic, offline "painted" layer textures for the elevator shaft.
 *
 * Every texture is a channel-packed mask that the arena shaders colour at
 * runtime (so the palette can shift for berserk / death without re-painting):
 *   R = surface shade (stone grain, seams, block variation)
 *   G = rim light (edges that face the light from the top / shaft centre)
 *   B = bioluminescent lichen glow mask
 *   A = coverage
 *
 * All layers tile seamlessly in V (they scroll forever) and span exactly the
 * visible width between the shaft walls in U. A fixed seed keeps QA frames
 * identical between runs.
 *
 * A separate "silk" mask texture (near layout) carries the threads that catch
 * the light shafts:
 *   R = near-layer silk strands / corner webs
 *   G = mid-layer silk (giant orb web, hanging threads), painted at the mid
 *       layer's layout so it is sampled with the mid layer's UV
 *   B = dew beads strung on the near strands (tiny twinkling glints)
 *
 * Nothing here is shaped like a creature or a pickup: there are no pods,
 * cocoons or blobs in the backdrop, only architecture, silk and lichen.
 */

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

interface PaintSurface {
  ctx: Ctx2D;
  w: number;
  h: number;
}

function createSurface(w: number, h: number): PaintSurface {
  if (typeof OffscreenCanvas !== "undefined") {
    const off = new OffscreenCanvas(w, h);
    const ctx = off.getContext("2d", { willReadFrequently: true });
    if (ctx) return { ctx, w, h };
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("ArenaPaintedTextures: 2D canvas unavailable");
  return { ctx, w, h };
}

/** mulberry32: tiny deterministic PRNG. */
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function wrapInt(v: number, p: number): number {
  return ((v % p) + p) % p;
}

/** Value noise, periodic in Y with `periodY` cells (X is not wrapped). */
function valueNoise(x: number, y: number, periodY: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const ya = wrapInt(y0, periodY);
  const yb = wrapInt(y0 + 1, periodY);
  const a = hash2(x0, ya, seed);
  const b = hash2(x0 + 1, ya, seed);
  const c = hash2(x0, yb, seed);
  const d = hash2(x0 + 1, yb, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

function fbm(x: number, y: number, periodY: number, seed: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(x * f, y * f, periodY * f, seed + o * 17) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

/** Calls draw three times (y offset -h, 0, +h) so shapes wrap seamlessly in V. */
function wrapped(s: PaintSurface, draw: (dy: number) => void): void {
  draw(-s.h);
  draw(0);
  draw(s.h);
}

function readAlpha(s: PaintSurface): Float32Array {
  const img = s.ctx.getImageData(0, 0, s.w, s.h).data;
  const out = new Float32Array(s.w * s.h);
  for (let i = 0; i < out.length; i++) out[i] = img[i * 4 + 3] / 255;
  return out;
}

function clearSurface(s: PaintSurface): void {
  s.ctx.setTransform(1, 0, 0, 1, 0, 0);
  s.ctx.clearRect(0, 0, s.w, s.h);
  s.ctx.globalAlpha = 1;
  s.ctx.fillStyle = "#fff";
  s.ctx.strokeStyle = "#fff";
  s.ctx.lineCap = "round";
  s.ctx.lineJoin = "round";
}

/** Separable box blur (wraps in Y, clamps in X). */
function blurMask(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  if (radius <= 0) return src;
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const norm = 1 / (radius * 2 + 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const xx = Math.min(w - 1, Math.max(0, x + k));
        acc += src[y * w + xx];
      }
      tmp[y * w + x] = acc * norm;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        acc += tmp[wrapInt(y + k, h) * w + x];
      }
      out[y * w + x] = acc * norm;
    }
  }
  return out;
}

interface ComposeOptions {
  grainScale: number;
  grainPeriod: number;
  grainSeed: number;
  shadeBase: number;
  shadeGrain: number;
  seamDarken: number;
  rimReach: number[];
  sideRimWeight: number;
}

/**
 * Packs coverage / seams / glow masks into RGBA bytes. Rows are flipped so
 * canvas-top ends up at V=1 (world-up) when uploaded without invertY.
 */
function compose(
  w: number,
  h: number,
  cover: Float32Array,
  seams: Float32Array | null,
  glow: Float32Array | null,
  opts: ComposeOptions
): Uint8Array {
  const out = new Uint8Array(w * h * 4);
  const half = w * 0.5;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const a = cover[i];
      const o = ((h - 1 - y) * w + x) * 4;
      if (a <= 0.002 && (!glow || glow[i] <= 0.002)) {
        out[o + 3] = 0;
        continue;
      }

      const grain = fbm(x / opts.grainScale, y / opts.grainScale, opts.grainPeriod, opts.grainSeed, 3);
      let shade = opts.shadeBase + opts.shadeGrain * (grain - 0.5) * 2.0;
      if (seams) shade -= seams[i] * opts.seamDarken;

      // Rim: lit when the pixel above (towards the shaft opening) or the pixel
      // towards the shaft centre is empty.
      let rimTop = 0;
      let rimSide = 0;
      const towardCentre = x < half ? 1 : -1;
      for (let r = 0; r < opts.rimReach.length; r++) {
        const k = opts.rimReach[r];
        const up = cover[wrapInt(y - k, h) * w + x];
        rimTop += Math.max(0, a - up);
        const sx = Math.min(w - 1, Math.max(0, x + towardCentre * k));
        rimSide += Math.max(0, a - cover[y * w + sx]);
      }
      const reach = opts.rimReach.length;
      const rim = Math.min(1, (rimTop / reach) * 1.15 + (rimSide / reach) * opts.sideRimWeight);

      const g = glow ? glow[i] : 0;
      out[o] = Math.round(Math.min(1, Math.max(0, shade)) * 255);
      out[o + 1] = Math.round(rim * 255);
      out[o + 2] = Math.round(Math.min(1, g) * 255);
      out[o + 3] = Math.round(Math.min(1, Math.max(a, g * 0.85)) * 255);
    }
  }
  return out;
}

function toTexture(
  name: string,
  data: Uint8Array,
  w: number,
  h: number,
  scene: BABYLON.Scene,
  wrapU: number
): BABYLON.RawTexture {
  const tex = new BABYLON.RawTexture(
    data,
    w,
    h,
    BABYLON.Constants.TEXTUREFORMAT_RGBA,
    scene,
    true,
    false,
    BABYLON.Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
    BABYLON.Constants.TEXTURETYPE_UNSIGNED_BYTE
  );
  tex.name = name;
  tex.wrapU = wrapU;
  tex.wrapV = BABYLON.Constants.TEXTURE_WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 4;
  return tex;
}

// ---------------------------------------------------------------------------
// Shared drawing helpers (canvas space, y grows downward = world down).
// ---------------------------------------------------------------------------

function strand(
  ctx: Ctx2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sag: number,
  width: number,
  alpha: number
): void {
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 + sag, x1, y1);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** A strand as painted (canvas px), recorded so the silk mask can retrace it exactly. */
interface StrandSpec {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  sag: number;
  width: number;
  alpha: number;
}

interface OrbWebSpec {
  cx: number;
  cy: number;
  radius: number;
  spokes: number;
  rings: number;
  seed: number;
  width: number;
  alpha: number;
  arcStart: number;
  arcEnd: number;
}

function drawStrand(ctx: Ctx2D, st: StrandSpec, dy: number, alphaOverride?: number): void {
  strand(ctx, st.x0, st.y0 + dy, st.x1, st.y1 + dy, st.sag, st.width, alphaOverride ?? st.alpha);
}

function drawOrbWeb(ctx: Ctx2D, w: OrbWebSpec, dy: number, alphaOverride?: number): void {
  orbWeb(
    ctx,
    w.cx,
    w.cy + dy,
    w.radius,
    w.spokes,
    w.rings,
    w.seed,
    w.width,
    alphaOverride ?? w.alpha,
    w.arcStart,
    w.arcEnd
  );
}

/** Point on a strand's quadratic curve at parameter t. */
function strandPoint(st: StrandSpec, t: number): { x: number; y: number } {
  const cx = (st.x0 + st.x1) * 0.5;
  const cy = (st.y0 + st.y1) * 0.5 + st.sag;
  const it = 1 - t;
  return {
    x: it * it * st.x0 + 2 * it * t * cx + t * t * st.x1,
    y: it * it * st.y0 + 2 * it * t * cy + t * t * st.y1
  };
}

/** Orb web: radial threads + a sagging spiral, drawn as thin strokes. */
function orbWeb(
  ctx: Ctx2D,
  cx: number,
  cy: number,
  radius: number,
  spokes: number,
  rings: number,
  seed: number,
  width: number,
  alpha: number,
  arcStart = 0,
  arcEnd = Math.PI * 2
): void {
  const rng = makeRng(seed);
  const angles: number[] = [];
  const span = arcEnd - arcStart;
  const full = span >= Math.PI * 2 - 1e-3;
  const count = full ? spokes : spokes + 1;
  for (let i = 0; i < count; i++) {
    const base = arcStart + (span * i) / (full ? spokes : spokes);
    angles.push(base + (rng() - 0.5) * (span / spokes) * 0.35);
  }
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  for (const a of angles) {
    const r = radius * (0.88 + rng() * 0.12);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.lineWidth = width * 0.8;
  for (let ring = 1; ring <= rings; ring++) {
    const rr = (radius * ring) / (rings + 0.6);
    ctx.beginPath();
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        const pa = angles[i - 1];
        const mid = (a + pa) * 0.5;
        const sagR = rr * (0.9 - rng() * 0.05);
        ctx.quadraticCurveTo(cx + Math.cos(mid) * sagR, cy + Math.sin(mid) * sagR, px, py);
      }
    }
    if (full) ctx.closePath();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function lichenCluster(ctx: Ctx2D, x: number, y: number, spread: number, seed: number): void {
  const rng = makeRng(seed);
  const n = 3 + Math.floor(rng() * 5);
  for (let i = 0; i < n; i++) {
    const r = 1.2 + rng() * 2.6;
    ctx.globalAlpha = 0.55 + rng() * 0.45;
    ctx.beginPath();
    ctx.arc(x + (rng() - 0.5) * spread, y + (rng() - 0.5) * spread, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// NEAR layer: the shaft's own back wall structure (closest backdrop plane).
// 512 x 2048, spans 30 x 120 world units at the backdrop plane.
// ---------------------------------------------------------------------------

interface SilkLayout {
  strands: StrandSpec[];
  webs: OrbWebSpec[];
}

interface PaintedLayer {
  texture: BABYLON.RawTexture;
  silk: SilkLayout;
}

function paintNear(scene: BABYLON.Scene): PaintedLayer {
  const W = 512;
  const H = 2048;
  const silk: SilkLayout = { strands: [], webs: [] };
  const s = createSurface(W, H);
  const ctx = s.ctx;
  const rng = makeRng(0x51a7);

  // Buttress edge profiles (sampled so seams/lichen can follow them).
  const leftEdge = new Float32Array(H);
  const rightEdge = new Float32Array(H);
  for (let y = 0; y < H; y++) {
    const n1 = fbm(0.5, y / 128, H / 128, 11, 2);
    const n2 = fbm(3.5, y / 128, H / 128, 23, 2);
    const ledgeL = Math.pow(Math.max(0, Math.sin((y / H) * Math.PI * 2 * 5 + 0.7)), 18) * 26;
    const ledgeR = Math.pow(Math.max(0, Math.sin((y / H) * Math.PI * 2 * 4 + 2.1)), 18) * 24;
    leftEdge[y] = 40 + n1 * 20 + ledgeL;
    rightEdge[y] = W - (38 + n2 * 22 + ledgeR);
  }

  const girders = [
    { y: 170, t: 30, sag: 16, gap: 0, mid: 0.5 },
    { y: 640, t: 24, sag: 10, gap: 96, mid: 0.47 },
    { y: 1060, t: 36, sag: 20, gap: 0, mid: 0.5 },
    { y: 1500, t: 22, sag: 8, gap: 130, mid: 0.54 },
    { y: 1850, t: 28, sag: 14, gap: 0, mid: 0.5 }
  ];

  // ---- coverage ----
  clearSurface(s);
  // Buttresses
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let y = 0; y < H; y += 4) ctx.lineTo(leftEdge[y], y);
  ctx.lineTo(leftEdge[H - 1], H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0);
  for (let y = 0; y < H; y += 4) ctx.lineTo(rightEdge[y], y);
  ctx.lineTo(rightEdge[H - 1], H);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  for (const g of girders) {
    wrapped(s, (dy) => {
      const yTop = g.y + dy;
      const segs = 32;
      const drawSpan = (xa: number, xb: number, jagA: boolean, jagB: boolean) => {
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const x = xa + ((xb - xa) * i) / segs;
          const k = (x / W) * 2 - 1;
          const yy = yTop + g.sag * (1 - k * k);
          if (i === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        if (jagB) {
          const k = (xb / W) * 2 - 1;
          const yb = yTop + g.sag * (1 - k * k);
          ctx.lineTo(xb - 8, yb + g.t * 0.45);
          ctx.lineTo(xb + 3, yb + g.t * 0.7);
        }
        for (let i = segs; i >= 0; i--) {
          const x = xa + ((xb - xa) * i) / segs;
          const k = (x / W) * 2 - 1;
          const yy = yTop + g.sag * (1 - k * k) + g.t;
          ctx.lineTo(x, yy);
        }
        if (jagA) {
          const k = (xa / W) * 2 - 1;
          const ya = yTop + g.sag * (1 - k * k);
          ctx.lineTo(xa - 4, ya + g.t * 0.6);
          ctx.lineTo(xa + 7, ya + g.t * 0.3);
        }
        ctx.closePath();
        ctx.fill();
      };
      if (g.gap > 0) {
        const mid = W * g.mid;
        drawSpan(0, mid - g.gap * 0.5, false, true);
        drawSpan(mid + g.gap * 0.5, W, true, false);
      } else {
        drawSpan(0, W, false, false);
      }
      // Corbels: curved brackets under the girder at both buttresses.
      const corbel = (xEdge: number, dir: number) => {
        const r = 46 + g.t;
        const yb = yTop + g.t + 2;
        ctx.beginPath();
        ctx.moveTo(xEdge - dir * 4, yb);
        ctx.lineTo(xEdge + dir * r, yb);
        ctx.quadraticCurveTo(xEdge + dir * 6, yb + 6, xEdge - dir * 4, yb + r);
        ctx.closePath();
        ctx.fill();
      };
      corbel(leftEdge[wrapInt(Math.round(g.y + g.t), H)], 1);
      corbel(rightEdge[wrapInt(Math.round(g.y + g.t), H)], -1);
    });
  }

  // Short chunky struts from the buttresses up to the girder undersides.
  for (let i = 0; i < girders.length; i++) {
    const g = girders[i];
    const yb = g.y + g.t + 4;
    const yi = wrapInt(Math.round(yb + 70), H);
    const lx = leftEdge[yi];
    const rx = rightEdge[yi];
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(lx - 6, yb + 72);
    ctx.lineTo(lx + 64, yb + 2);
    ctx.moveTo(rx + 6, yb + 72);
    ctx.lineTo(rx - 64, yb + 2);
    ctx.stroke();
  }

  // Hanging silk strands: thin, light-catching threads (no pods or bundles,
  // which read as possible hazards). Every third drop is a loose pair of
  // threads, like torn silk curtain.
  for (let i = 0; i < 14; i++) {
    const g = girders[i % girders.length];
    const x = 90 + rng() * (W - 180);
    const k = (x / W) * 2 - 1;
    const y0 = g.y + g.sag * (1 - k * k) + g.t - 2;
    const len = 60 + rng() * 150;
    const drift = (rng() - 0.5) * 30;
    const width = 1.1 + rng() * 0.6;
    silk.strands.push({ x0: x, y0, x1: x + drift, y1: y0 + len, sag: drift * 0.3, width, alpha: 0.32 });
    if (i % 3 === 0) {
      const off = 5 + rng() * 6;
      silk.strands.push({
        x0: x + off,
        y0,
        x1: x + drift * 1.3 + off * 1.6,
        y1: y0 + len * (0.55 + rng() * 0.3),
        sag: drift * 0.4,
        width: width * 0.8,
        alpha: 0.24
      });
    }
  }

  // Sagging cross-strands between buttresses (old, torn silk).
  for (let i = 0; i < 4; i++) {
    const y = 120 + rng() * (H - 240);
    const sag = 30 + rng() * 70;
    const yEnd = y + (rng() - 0.5) * 50;
    const xa = leftEdge[Math.round(y)] - 6;
    const xb = rightEdge[Math.round(yEnd)] + 6;
    silk.strands.push({ x0: xa, y0: y, x1: xb, y1: yEnd, sag, width: 1.0, alpha: 0.16 });
  }

  // Corner webs between girder undersides and buttresses.
  for (let i = 0; i < girders.length; i++) {
    const g = girders[i];
    const left = i % 2 === 0;
    const yb = g.y + g.t + g.sag * 0.15;
    const xb = left ? leftEdge[Math.round(yb) % H] : rightEdge[Math.round(yb) % H];
    const radius = 90 + rng() * 50;
    const seed = 700 + i * 31;
    silk.webs.push({
      cx: xb,
      cy: yb,
      radius,
      spokes: 7,
      rings: 5,
      seed,
      width: 1.0,
      alpha: 0.3,
      arcStart: left ? 0 : Math.PI * 0.5,
      arcEnd: left ? Math.PI * 0.5 : Math.PI
    });
  }
  for (const st of silk.strands) wrapped(s, (dy) => drawStrand(ctx, st, dy));
  for (const web of silk.webs) wrapped(s, (dy) => drawOrbWeb(ctx, web, dy));
  const cover = readAlpha(s);

  // ---- seams (darkening) ----
  clearSurface(s);
  ctx.lineWidth = 2;
  for (let y = 0; y < H; y += 44 + Math.floor(rng() * 30)) {
    // Masonry courses across both buttresses.
    const yy = y + rng() * 6;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(leftEdge[Math.floor(yy) % H], yy + 2);
    ctx.moveTo(W, yy + 10);
    ctx.lineTo(rightEdge[Math.floor(yy + 10) % H], yy + 12);
    ctx.stroke();
    // Vertical joints between blocks.
    ctx.beginPath();
    const jx = 8 + rng() * 26;
    ctx.moveTo(jx, yy);
    ctx.lineTo(jx, yy + 40);
    ctx.moveTo(W - jx - 6, yy + 10);
    ctx.lineTo(W - jx - 6, yy + 50);
    ctx.stroke();
  }
  // Girder rivet rows and plate joints.
  for (const g of girders) {
    wrapped(s, (dy) => {
      for (let x = 30; x < W; x += 38) {
        const k = (x / W) * 2 - 1;
        const yy = g.y + g.sag * (1 - k * k) + dy;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(x, yy + g.t * 0.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.6;
        ctx.fillRect(x + 17, yy + 3, 2, g.t - 6);
      }
    });
  }
  ctx.globalAlpha = 1;
  const seams = readAlpha(s);

  // ---- lichen glow ----
  clearSurface(s);
  for (let i = 0; i < 46; i++) {
    const y = rng() * H;
    const yi = Math.floor(y) % H;
    const onLeft = rng() < 0.5;
    const x = onLeft ? leftEdge[yi] - 6 - rng() * 22 : rightEdge[yi] + 6 + rng() * 22;
    const seed = 900 + i * 13;
    wrapped(s, (dy) => lichenCluster(ctx, x, y + dy, 14, seed));
  }
  for (const g of girders) {
    for (let j = 0; j < 3; j++) {
      const x = 60 + rng() * (W - 120);
      const k = (x / W) * 2 - 1;
      const y = g.y + g.sag * (1 - k * k) + 2;
      const seed = 1500 + Math.round(g.y) + j * 7;
      wrapped(s, (dy) => lichenCluster(ctx, x, y + dy, 18, seed));
    }
  }
  const glow = blurMask(readAlpha(s), W, H, 1);

  const data = compose(W, H, cover, seams, glow, {
    grainScale: 16,
    grainPeriod: H / 16,
    grainSeed: 101,
    shadeBase: 0.55,
    shadeGrain: 0.38,
    seamDarken: 0.45,
    rimReach: [2, 4, 6],
    sideRimWeight: 0.75
  });
  return {
    texture: toTexture("arenaNearLayer", data, W, H, scene, BABYLON.Constants.TEXTURE_CLAMP_ADDRESSMODE),
    silk
  };
}

// ---------------------------------------------------------------------------
// MID layer: distant lair structure - columns, a giant orb web, hanging silk.
// 512 x 1024 (scaled so it reads smaller / further away).
// ---------------------------------------------------------------------------

function paintMid(scene: BABYLON.Scene): PaintedLayer {
  const W = 512;
  const H = 1024;
  const silk: SilkLayout = { strands: [], webs: [] };
  const s = createSurface(W, H);
  const ctx = s.ctx;
  const rng = makeRng(0x0b5e);

  clearSurface(s);
  const columns = [
    { x: W * 0.16, w: 20 },
    { x: W * 0.83, w: 24 }
  ];
  for (const c of columns) {
    ctx.fillRect(c.x - c.w * 0.5, 0, c.w, H);
    for (let y = 30; y < H; y += 150 + Math.floor(rng() * 40)) {
      wrapped(s, (dy) => {
        ctx.fillRect(c.x - c.w * 0.85, y + dy, c.w * 1.7, 9);
        ctx.fillRect(c.x - c.w * 0.7, y + 12 + dy, c.w * 1.4, 4);
      });
    }
  }

  // Aqueduct-style bridge with arches.
  wrapped(s, (dy) => {
    const by = H * 0.82 + dy;
    ctx.fillRect(0, by, W, 16);
    ctx.fillRect(0, by - 6, W, 3);
    for (let x = 0; x < W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, by + 16);
      ctx.lineTo(x + 64, by + 16);
      ctx.lineTo(x + 64, by + 52);
      ctx.arc(x + 32, by + 52, 26, 0, Math.PI, true);
      ctx.lineTo(x, by + 16);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Giant orb web anchored between the columns (the lair's signature shape).
  silk.webs.push({
    cx: W * 0.5,
    cy: H * 0.38,
    radius: W * 0.36,
    spokes: 18,
    rings: 11,
    seed: 4242,
    width: 1.3,
    alpha: 0.46,
    arcStart: 0,
    arcEnd: Math.PI * 2
  });
  silk.strands.push(
    { x0: W * 0.5 - W * 0.36, y0: H * 0.38, x1: columns[0].x, y1: H * 0.2, sag: 8, width: 1.4, alpha: 0.5 },
    { x0: W * 0.5 + W * 0.36, y0: H * 0.38, x1: columns[1].x, y1: H * 0.24, sag: 8, width: 1.4, alpha: 0.5 }
  );

  // Long hanging silk threads (formerly cocoon pods: dark ovals read as
  // possible hazards, so the lair is dressed with light-catching silk only).
  for (let i = 0; i < 9; i++) {
    const x = 50 + rng() * (W - 100);
    const y0 = rng() * H;
    const len = 90 + rng() * 200;
    const drift = (rng() - 0.5) * 14;
    silk.strands.push({ x0: x, y0, x1: x + drift, y1: y0 + len, sag: 0, width: 1.0, alpha: 0.4 });
  }
  for (const web of silk.webs) wrapped(s, (dy) => drawOrbWeb(ctx, web, dy));
  for (const st of silk.strands) wrapped(s, (dy) => drawStrand(ctx, st, dy));

  // Chains / cables.
  for (let i = 0; i < 5; i++) {
    const x = 30 + rng() * (W - 60);
    const y0 = rng() * H;
    const xEnd = x + (rng() - 0.5) * 20;
    wrapped(s, (dy) => strand(ctx, x, y0 + dy, xEnd, y0 + 120 + dy, 6, 2.0, 0.5));
  }
  const cover = readAlpha(s);

  clearSurface(s);
  for (let i = 0; i < 22; i++) {
    const c = columns[i % 2];
    const y = rng() * H;
    const x = c.x + (rng() - 0.5) * c.w * 1.6;
    const seed = 2100 + i * 11;
    wrapped(s, (dy) => lichenCluster(ctx, x, y + dy, 10, seed));
  }
  const glow = blurMask(readAlpha(s), W, H, 1);

  const data = compose(W, H, cover, null, glow, {
    grainScale: 16,
    grainPeriod: H / 16,
    grainSeed: 202,
    shadeBase: 0.5,
    shadeGrain: 0.3,
    seamDarken: 0,
    rimReach: [2, 3],
    sideRimWeight: 0.55
  });
  return {
    texture: toTexture("arenaMidLayer", data, W, H, scene, BABYLON.Constants.TEXTURE_CLAMP_ADDRESSMODE),
    silk
  };
}

// ---------------------------------------------------------------------------
// FAR layer: huge, soft, fog-swallowed ribcage spires and walkways.
// 256 x 512, blurred so it reads as depth-of-field distance.
// ---------------------------------------------------------------------------

function paintFar(scene: BABYLON.Scene): BABYLON.RawTexture {
  const W = 256;
  const H = 512;
  const s = createSurface(W, H);
  const ctx = s.ctx;
  const rng = makeRng(0xfa2);

  clearSurface(s);
  // Curving rib spires bending towards the centre, like the inside of a ribcage.
  const ribs = [0.06, 0.2, 0.34, 0.68, 0.8, 0.95];
  for (const fx of ribs) {
    const x = fx * W;
    const bend = (0.5 - fx) * 40;
    const width = 7 + rng() * 9;
    ctx.lineWidth = width;
    ctx.globalAlpha = 0.9;
    wrapped(s, (dy) => {
      ctx.beginPath();
      ctx.moveTo(x, dy);
      ctx.bezierCurveTo(x + bend, H * 0.33 + dy, x - bend, H * 0.66 + dy, x, H + dy);
      ctx.stroke();
    });
  }
  // Walkways
  for (let i = 0; i < 3; i++) {
    const y = (i + 0.3 + rng() * 0.4) * (H / 3);
    const th = 5 + rng() * 4;
    wrapped(s, (dy) => {
      ctx.globalAlpha = 0.8;
      ctx.fillRect(0, y + dy, W, th);
    });
  }
  // Second, fainter orb web.
  wrapped(s, (dy) => orbWeb(ctx, W * 0.42, H * 0.7 + dy, W * 0.3, 14, 8, 5151, 1.0, 0.4));
  // Soft fog-bank blobs for density variation.
  for (let i = 0; i < 9; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 24 + rng() * 40;
    wrapped(s, (dy) => {
      const grad = ctx.createRadialGradient(x, y + dy, 0, x, y + dy, r);
      grad.addColorStop(0, "rgba(255,255,255,0.35)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r + dy, r * 2, r * 2);
      ctx.fillStyle = "#fff";
    });
  }
  ctx.globalAlpha = 1;
  const cover = blurMask(readAlpha(s), W, H, 2);

  const data = compose(W, H, cover, null, null, {
    grainScale: 16,
    grainPeriod: H / 16,
    grainSeed: 303,
    shadeBase: 0.55,
    shadeGrain: 0.25,
    seamDarken: 0,
    rimReach: [2, 4],
    sideRimWeight: 0.5
  });
  return toTexture("arenaFarLayer", data, W, H, scene, BABYLON.Constants.TEXTURE_CLAMP_ADDRESSMODE);
}

// ---------------------------------------------------------------------------
// WALL: stone courses for the side-wall inner faces. U = depth (front->back),
// V = height. 256 x 512, tiles every 24 world units.
// ---------------------------------------------------------------------------

function paintWall(scene: BABYLON.Scene): BABYLON.RawTexture {
  const W = 256;
  const H = 512;
  const s = createSurface(W, H);
  const ctx = s.ctx;
  const rng = makeRng(0x3a11);

  clearSurface(s);
  ctx.fillRect(0, 0, W, H);
  const cover = readAlpha(s);

  // Courses (horizontal), staggered joints, plus a conduit running along the wall.
  clearSurface(s);
  const courseTops: number[] = [];
  let y = 0;
  while (y < H) {
    courseTops.push(y);
    y += 46 + Math.floor(rng() * 26);
  }
  // Make the last course meet the tile seam.
  courseTops.push(H);
  ctx.lineWidth = 3;
  for (let i = 0; i < courseTops.length - 1; i++) {
    const top = courseTops[i];
    const bottom = courseTops[i + 1];
    ctx.globalAlpha = 0.95;
    ctx.fillRect(0, top, W, 3);
    let x = (i % 2) * 40 + rng() * 30;
    while (x < W) {
      ctx.globalAlpha = 0.8;
      ctx.fillRect(x, top, 3, bottom - top);
      x += 70 + rng() * 60;
    }
    // Chips / cracks
    if (rng() < 0.6) {
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const cx = rng() * W;
      ctx.moveTo(cx, top + 4);
      ctx.lineTo(cx + (rng() - 0.5) * 30, top + (bottom - top) * 0.6);
      ctx.lineTo(cx + (rng() - 0.5) * 40, bottom - 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 0.9;
  ctx.fillRect(W * 0.18, 0, 4, H);
  ctx.fillRect(W * 0.18 + 12, 0, 2, H);
  ctx.globalAlpha = 1;
  const seams = readAlpha(s);

  // Wall "rim" = top edge of each course (lit from above).
  clearSurface(s);
  for (let i = 0; i < courseTops.length - 1; i++) {
    ctx.globalAlpha = 0.9;
    ctx.fillRect(0, courseTops[i] + 3, W, 2);
  }
  ctx.globalAlpha = 0.7;
  ctx.fillRect(W * 0.18 + 4, 0, 2, H);
  ctx.globalAlpha = 1;
  const edges = readAlpha(s);

  const data = compose(W, H, cover, seams, null, {
    grainScale: 16,
    grainPeriod: H / 16,
    grainSeed: 404,
    shadeBase: 0.55,
    shadeGrain: 0.42,
    seamDarken: 0.5,
    rimReach: [2],
    sideRimWeight: 0
  });
  // compose() derives rim from coverage (empty here); inject the course edges.
  for (let yy = 0; yy < H; yy++) {
    for (let xx = 0; xx < W; xx++) {
      const o = ((H - 1 - yy) * W + xx) * 4;
      data[o + 1] = Math.round(Math.min(1, edges[yy * W + xx]) * 255);
    }
  }
  return toTexture("arenaWallStone", data, W, H, scene, BABYLON.Constants.TEXTURE_WRAP_ADDRESSMODE);
}

// ---------------------------------------------------------------------------
// SILK mask: retraces the near and mid silk at full strength so the shader can
// make exactly those threads catch the light shafts. Near layout, 512 x 2048.
// ---------------------------------------------------------------------------

const NEAR_W = 512;
const NEAR_H = 2048;
const MID_H = 1024;

function paintSilk(scene: BABYLON.Scene, near: SilkLayout, mid: SilkLayout): BABYLON.RawTexture {
  const W = NEAR_W;
  const H = NEAR_H;
  const s = createSurface(W, H);
  const ctx = s.ctx;
  const rng = makeRng(0x5e1c);

  // R: near strands and corner webs.
  clearSurface(s);
  for (const st of near.strands) wrapped(s, (dy) => drawStrand(ctx, st, dy, 0.95));
  for (const web of near.webs) wrapped(s, (dy) => drawOrbWeb(ctx, web, dy, 0.7));
  const nearMask = readAlpha(s);

  // G: mid silk, painted in mid-layer coordinates stretched to this height so
  // it lines up when sampled with the mid layer's UV.
  clearSurface(s);
  const vScale = H / MID_H;
  ctx.setTransform(1, 0, 0, vScale, 0, 0);
  for (const dy of [-MID_H, 0, MID_H]) {
    for (const web of mid.webs) drawOrbWeb(ctx, web, dy, 0.85);
    for (const st of mid.strands) drawStrand(ctx, st, dy, 0.9);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const midMask = readAlpha(s);

  // B: dew beads strung along the near strands.
  clearSurface(s);
  for (const st of near.strands) {
    const beads = 2 + Math.floor(rng() * 4);
    for (let b = 0; b < beads; b++) {
      const p = strandPoint(st, 0.15 + rng() * 0.8);
      const r = 1.1 + rng() * 0.9;
      wrapped(s, (dy) => {
        ctx.globalAlpha = 0.7 + rng() * 0.3;
        ctx.beginPath();
        ctx.arc(p.x, p.y + dy, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }
  ctx.globalAlpha = 1;
  const dewMask = readAlpha(s);

  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const o = ((H - 1 - y) * W + x) * 4;
      out[o] = Math.round(Math.min(1, nearMask[i]) * 255);
      out[o + 1] = Math.round(Math.min(1, midMask[i]) * 255);
      out[o + 2] = Math.round(Math.min(1, dewMask[i]) * 255);
      out[o + 3] = 255;
    }
  }
  return toTexture("arenaSilkMask", out, W, H, scene, BABYLON.Constants.TEXTURE_CLAMP_ADDRESSMODE);
}

export interface ArenaPaintedTextureSet {
  near: BABYLON.RawTexture;
  mid: BABYLON.RawTexture;
  far: BABYLON.RawTexture;
  wall: BABYLON.RawTexture;
  silk: BABYLON.RawTexture;
}

/** World-unit tile heights matching the painted layouts above. */
export const ARENA_LAYER_TILE = {
  NEAR: 120.0,
  MID: 60.0,
  FAR: 60.0,
  WALL: 24.0
} as const;

export function paintArenaTextures(scene: BABYLON.Scene): ArenaPaintedTextureSet {
  const near = paintNear(scene);
  const mid = paintMid(scene);
  return {
    near: near.texture,
    mid: mid.texture,
    far: paintFar(scene),
    wall: paintWall(scene),
    silk: paintSilk(scene, near.silk, mid.silk)
  };
}
