import * as BABYLON from "@babylonjs/core";

/**
 * Deterministic, offline "painted" layer textures for the elevator shaft.
 *
 * Every texture is a channel-packed mask that the arena shaders colour at
 * runtime (so the palette can shift for berserk / death without re-painting):
 *   R = surface shade (stone grain, seams, block variation)
 *   G = rim light (edges that face the light from the top / shaft centre)
 *   B = unused (0): the old lichen speckle read as noise on the walls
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
 * cocoons or blobs in the backdrop, only architecture, machinery and silk.
 */

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Near and mid layers share one 512 x 2048 layout (one 120-unit tile each). */
const NEAR_W = 512;
const NEAR_H = 2048;
const MID_H = 2048;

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

// ---------------------------------------------------------------------------
// Structural drawing helpers (filled coverage, canvas space).
// ---------------------------------------------------------------------------

/** A straight beam between two points (butt ends). */
function beam(ctx: Ctx2D, x0: number, y0: number, x1: number, y1: number, width: number): void {
  ctx.lineCap = "butt";
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.lineCap = "round";
}

/**
 * A sagging girder span from xa to xb (top edge at yTop + sag profile across
 * the full shaft width), optionally with a broken, jagged end on either side.
 */
function girderSpan(
  ctx: Ctx2D,
  W: number,
  xa: number,
  xb: number,
  yTop: number,
  t: number,
  sag: number,
  jagA: boolean,
  jagB: boolean
): void {
  const segs = 32;
  const yAt = (x: number) => {
    const k = (x / W) * 2 - 1;
    return yTop + sag * (1 - k * k);
  };
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const x = xa + ((xb - xa) * i) / segs;
    if (i === 0) ctx.moveTo(x, yAt(x));
    else ctx.lineTo(x, yAt(x));
  }
  if (jagB) {
    const yb = yAt(xb);
    ctx.lineTo(xb - 8, yb + t * 0.45);
    ctx.lineTo(xb + 3, yb + t * 0.7);
  }
  for (let i = segs; i >= 0; i--) {
    const x = xa + ((xb - xa) * i) / segs;
    ctx.lineTo(x, yAt(x) + t);
  }
  if (jagA) {
    const ya = yAt(xa);
    ctx.lineTo(xa - 4, ya + t * 0.6);
    ctx.lineTo(xa + 7, ya + t * 0.3);
  }
  ctx.closePath();
  ctx.fill();
}

/** Curved bracket under a beam where it meets a buttress. */
function corbel(ctx: Ctx2D, xEdge: number, yb: number, size: number, dir: number): void {
  ctx.beginPath();
  ctx.moveTo(xEdge - dir * 4, yb);
  ctx.lineTo(xEdge + dir * size, yb);
  ctx.quadraticCurveTo(xEdge + dir * 6, yb + 6, xEdge - dir * 4, yb + size);
  ctx.closePath();
  ctx.fill();
}

/** Old elevator machinery: a toothed wheel with spokes and a hub. */
function gearWheel(
  ctx: Ctx2D,
  cx: number,
  cy: number,
  r: number,
  rim: number,
  teeth: number,
  hubR: number,
  spokes: number,
  rot: number
): void {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.arc(cx, cy, r - rim, 0, Math.PI * 2, true);
  ctx.fill();
  for (let i = 0; i < teeth; i++) {
    const a = rot + (i * Math.PI * 2) / teeth;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tw = 5.5;
    const tl = 11;
    ctx.beginPath();
    ctx.moveTo(cx + ca * (r - 2) - sa * tw, cy + sa * (r - 2) + ca * tw);
    ctx.lineTo(cx + ca * (r + tl) - sa * tw * 0.7, cy + sa * (r + tl) + ca * tw * 0.7);
    ctx.lineTo(cx + ca * (r + tl) + sa * tw * 0.7, cy + sa * (r + tl) - ca * tw * 0.7);
    ctx.lineTo(cx + ca * (r - 2) + sa * tw, cy + sa * (r - 2) - ca * tw);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < spokes; i++) {
    const a = rot + 0.3 + (i * Math.PI * 2) / spokes;
    beam(
      ctx,
      cx + Math.cos(a) * hubR * 0.6,
      cy + Math.sin(a) * hubR * 0.6,
      cx + Math.cos(a) * (r - rim * 0.5),
      cy + Math.sin(a) * (r - rim * 0.5),
      9
    );
  }
  ctx.beginPath();
  ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
  ctx.fill();
}

/** A hanging chain of alternating face-on / side-on links, ending in a hook. */
function chain(ctx: Ctx2D, x: number, y0: number, y1: number): void {
  ctx.lineWidth = 2.2;
  let i = 0;
  for (let y = y0; y < y1; y += 9, i++) {
    ctx.beginPath();
    if (i % 2 === 0) {
      ctx.ellipse(x, y + 4.5, 3.2, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.moveTo(x, y - 1);
      ctx.lineTo(x, y + 10);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.lineWidth = 2.2;
    }
  }
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x + 7, y1 + 6, 8, Math.PI, Math.PI * 0.15, true);
  ctx.stroke();
}

interface ProfileBump {
  y: number;
  len: number;
  depth: number;
  /** "round" = bulge / alcove; "block" = flat setback with short ramps. */
  block: boolean;
}

/**
 * Irregular (non-periodic) buttress profile: a slow fbm wobble plus a hand-set
 * list of bulges, setbacks and alcoves, so no two chambers share a silhouette.
 */
function buttressProfile(H: number, base: number, wobble: number, seed: number, bumps: ProfileBump[]): Float32Array {
  const out = new Float32Array(H);
  for (let y = 0; y < H; y++) {
    let v = base + fbm(0.5 + seed, y / 128, H / 128, seed, 2) * wobble;
    for (const b of bumps) {
      let d = Math.abs(y - b.y);
      d = Math.min(d, H - d);
      if (d >= b.len) continue;
      const k = d / b.len;
      if (b.block) {
        const e = Math.min(1, (1 - k) / 0.18);
        v += b.depth * e * e * (3 - 2 * e);
      } else {
        const q = 1 - k * k;
        v += b.depth * q * q;
      }
    }
    out[y] = v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// NEAR layer: the shaft's own back wall structure (closest backdrop plane).
// 512 x 2048, spans 30 x 120 world units at the backdrop plane. Every
// "chamber" between spans gets its own set piece (riveted girder, a broken
// girder with a fallen beam, the old elevator's gear wheel, a vaulted arch,
// cross-bracing, twin rails, a gapped girder) so stacked chambers never repeat.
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

  const leftThick = buttressProfile(H, 30, 16, 11, [
    { y: 110, len: 80, depth: 20, block: false },
    { y: 420, len: 150, depth: 26, block: true },
    { y: 700, len: 46, depth: -12, block: false },
    { y: 1015, len: 60, depth: 28, block: false },
    { y: 1290, len: 190, depth: 14, block: true },
    { y: 1610, len: 58, depth: 30, block: false },
    { y: 1790, len: 100, depth: -9, block: true }
  ]);
  const rightThick = buttressProfile(H, 32, 18, 23, [
    { y: 260, len: 60, depth: 30, block: false },
    { y: 600, len: 120, depth: -10, block: true },
    { y: 1180, len: 210, depth: 22, block: true },
    { y: 1520, len: 44, depth: 24, block: false },
    { y: 1960, len: 130, depth: 18, block: true }
  ]);
  const leftEdge = new Float32Array(H);
  const rightEdge = new Float32Array(H);
  for (let y = 0; y < H; y++) {
    leftEdge[y] = leftThick[y];
    rightEdge[y] = W - rightThick[y];
  }
  const edgeL = (y: number) => leftEdge[wrapInt(Math.round(y), H)];
  const edgeR = (y: number) => rightEdge[wrapInt(Math.round(y), H)];

  // Set-piece placements (canvas px; 17 px per world unit).
  const GIRDER_A = { y: 150, t: 30, sag: 14 };
  const BROKEN_B = { y: 520, t: 24, sag: 10, leftEnd: W * 0.46, rightStart: W * 0.8 };
  const GEAR = { x: W * 0.68, y: 860, r: 116 };
  const ARCH_D = { y: 1085, band: 24, rise: 118 };
  const BRACE_E = { yA: 1300, yB: 1470 };
  const RAILS_F = { y: 1655 };
  const GIRDER_G = { y: 1880, t: 24, sag: 10, gap: 120, mid: 0.54 };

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

  wrapped(s, (dy) => {
    // A: heavy riveted girder with corbels and struts on both sides.
    {
      const g = GIRDER_A;
      girderSpan(ctx, W, 0, W, g.y + dy, g.t, g.sag, false, false);
      const yb = g.y + g.t + 2 + dy;
      corbel(ctx, edgeL(g.y + g.t), yb, 46 + g.t, 1);
      corbel(ctx, edgeR(g.y + g.t), yb, 46 + g.t, -1);
      const ys = g.y + g.t + 4;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(edgeL(ys + 70) - 6, ys + 72 + dy);
      ctx.lineTo(edgeL(ys + 70) + 64, ys + 2 + dy);
      ctx.moveTo(edgeR(ys + 70) + 6, ys + 72 + dy);
      ctx.lineTo(edgeR(ys + 70) - 64, ys + 2 + dy);
      ctx.stroke();
    }
    // B: broken girder; a fallen section hangs from the left stub.
    {
      const g = BROKEN_B;
      girderSpan(ctx, W, 0, g.leftEnd, g.y + dy, g.t, g.sag, false, true);
      girderSpan(ctx, W, g.rightStart, W, g.y + dy, g.t, g.sag, true, false);
      corbel(ctx, edgeL(g.y + g.t), g.y + g.t + 2 + dy, 40, 1);
      const k = (g.leftEnd / W) * 2 - 1;
      const yEnd = g.y + g.sag * (1 - k * k) + g.t * 0.5 + dy;
      beam(ctx, g.leftEnd - 14, yEnd, g.leftEnd + 58, yEnd + 150, 17);
      beam(ctx, g.leftEnd + 50, yEnd + 140, g.leftEnd + 66, yEnd + 162, 21);
    }
    // C: the old elevator's gear wheel, axled into the right buttress.
    {
      const c = GEAR;
      gearWheel(ctx, c.x, c.y + dy, c.r, 13, 24, 24, 6, 0.21);
      ctx.fillRect(c.x, c.y - 8 + dy, edgeR(c.y) - c.x + 6, 16);
      ctx.fillRect(edgeR(c.y) - 18, c.y - 26 + dy, 24, 52);
    }
    // D: vaulted arch spanning the shaft.
    {
      const a = ARCH_D;
      const top = a.y + dy;
      ctx.fillRect(0, top, W, a.band);
      const xl = edgeL(a.y + a.band + a.rise) - 6;
      const xr = edgeR(a.y + a.band + a.rise) + 6;
      const mid = (xl + xr) * 0.5;
      const half = (xr - xl) * 0.5;
      ctx.beginPath();
      ctx.moveTo(xl, top + a.band);
      for (let i = 0; i <= 48; i++) {
        const x = xl + ((xr - xl) * i) / 48;
        const k = (x - mid) / half;
        const yy = top + a.band + a.rise * (1 - Math.sqrt(Math.max(0, 1 - k * k)));
        ctx.lineTo(x, yy);
      }
      ctx.lineTo(xr, top + a.band);
      ctx.closePath();
      ctx.fill();
      // Keystone
      ctx.beginPath();
      ctx.moveTo(mid - 16, top - 6);
      ctx.lineTo(mid + 16, top - 6);
      ctx.lineTo(mid + 10, top + a.band + 16);
      ctx.lineTo(mid - 10, top + a.band + 16);
      ctx.closePath();
      ctx.fill();
    }
    // E: cross-bracing between two tie beams, with a gusset plate.
    {
      const e = BRACE_E;
      const lA = edgeL(e.yA);
      const rA = edgeR(e.yA);
      const lB = edgeL(e.yB);
      const rB = edgeR(e.yB);
      girderSpan(ctx, W, 0, W, e.yA - 5 + dy, 10, 4, false, false);
      girderSpan(ctx, W, 0, W, e.yB - 7 + dy, 15, 6, false, false);
      beam(ctx, lA - 6, e.yA + dy, rB + 6, e.yB + dy, 11);
      beam(ctx, rA + 6, e.yA + dy, lB - 6, e.yB + dy, 11);
      const gx = (lA + rB + rA + lB) * 0.25;
      const gy = (e.yA + e.yB) * 0.5 + dy;
      ctx.beginPath();
      ctx.moveTo(gx, gy - 20);
      ctx.lineTo(gx + 20, gy);
      ctx.lineTo(gx, gy + 20);
      ctx.lineTo(gx - 20, gy);
      ctx.closePath();
      ctx.fill();
    }
    // F: twin thin rails with stiffeners.
    {
      const f = RAILS_F;
      girderSpan(ctx, W, 0, W, f.y + dy, 8, 6, false, false);
      girderSpan(ctx, W, 0, W, f.y + 20 + dy, 8, 6, false, false);
      for (let x = 40; x < W; x += 58) {
        const k = (x / W) * 2 - 1;
        const yy = f.y + 6 * (1 - k * k) + dy;
        ctx.fillRect(x, yy + 4, 4, 22);
      }
    }
    // G: girder with a central gap; corbel right, strut left.
    {
      const g = GIRDER_G;
      const m = W * g.mid;
      girderSpan(ctx, W, 0, m - g.gap * 0.5, g.y + dy, g.t, g.sag, false, true);
      girderSpan(ctx, W, m + g.gap * 0.5, W, g.y + dy, g.t, g.sag, true, false);
      corbel(ctx, edgeR(g.y + g.t), g.y + g.t + 2 + dy, 52, -1);
      const ys = g.y + g.t + 4;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(edgeL(ys + 80) - 6, ys + 82 + dy);
      ctx.lineTo(edgeL(ys + 80) + 70, ys + 2 + dy);
      ctx.stroke();
    }
  });

  // A pipe with flanges running down the right buttress (only part of the tile).
  {
    const y0 = 1150;
    const y1 = 1900;
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let y = y0; y <= y1; y += 8) {
      const x = edgeR(y) - 7;
      if (y === y0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let y = y0 + 40; y < y1; y += 95) ctx.fillRect(edgeR(y) - 13, y, 13, 6);
  }
  // A chain hangs from the broken girder's stub into the gear chamber.
  chain(ctx, W * 0.2, BROKEN_B.y + BROKEN_B.t + 12, 930);

  // Hanging silk strands: thin, light-catching threads (no pods or bundles,
  // which read as possible hazards). Some are loose pairs, like torn curtain.
  const anchors = [
    { y: GIRDER_A.y + GIRDER_A.t, x0: 70, x1: W - 70, sag: GIRDER_A.sag },
    { y: BROKEN_B.y + BROKEN_B.t, x0: 70, x1: BROKEN_B.leftEnd - 20, sag: BROKEN_B.sag },
    { y: ARCH_D.y + ARCH_D.band, x0: W * 0.3, x1: W * 0.7, sag: 0 },
    { y: RAILS_F.y + 28, x0: 60, x1: W - 60, sag: 6 },
    { y: GIRDER_G.y + GIRDER_G.t, x0: 70, x1: W * 0.4, sag: GIRDER_G.sag }
  ];
  for (let i = 0; i < 12; i++) {
    const a = anchors[i % anchors.length];
    const x = a.x0 + rng() * (a.x1 - a.x0);
    const k = (x / W) * 2 - 1;
    const y0 = a.y + a.sag * (1 - k * k) - 2;
    const len = 50 + rng() * 150;
    const drift = (rng() - 0.5) * 30;
    const width = 1.1 + rng() * 0.6;
    silk.strands.push({ x0: x, y0, x1: x + drift, y1: y0 + len, sag: drift * 0.3, width, alpha: 0.32 });
    if (i % 4 === 1) {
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
  for (const y of [360, 1240, 1760]) {
    const sag = 30 + rng() * 60;
    const yEnd = y + (rng() - 0.5) * 50;
    silk.strands.push({ x0: edgeL(y) - 6, y0: y, x1: edgeR(yEnd) + 6, y1: yEnd, sag, width: 1.0, alpha: 0.16 });
  }

  // Corner webs at a few (not all) junctions, plus old silk in the gear.
  const cornerWebs = [
    { x: edgeL(GIRDER_A.y + GIRDER_A.t), y: GIRDER_A.y + GIRDER_A.t + 4, left: true, r: 120 },
    { x: edgeR(BRACE_E.yB + 10), y: BRACE_E.yB + 10, left: false, r: 100 },
    { x: edgeL(GIRDER_G.y + GIRDER_G.t), y: GIRDER_G.y + GIRDER_G.t + 2, left: true, r: 90 }
  ];
  cornerWebs.forEach((c, i) => {
    silk.webs.push({
      cx: c.x,
      cy: c.y,
      radius: c.r,
      spokes: 7,
      rings: 5,
      seed: 700 + i * 31,
      width: 1.0,
      alpha: 0.3,
      arcStart: c.left ? 0 : Math.PI * 0.5,
      arcEnd: c.left ? Math.PI * 0.5 : Math.PI
    });
  });
  silk.webs.push({
    cx: GEAR.x,
    cy: GEAR.y,
    radius: GEAR.r - 16,
    spokes: 9,
    rings: 5,
    seed: 913,
    width: 1.0,
    alpha: 0.28,
    arcStart: Math.PI * 0.75,
    arcEnd: Math.PI * 1.55
  });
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
    ctx.lineTo(edgeL(yy), yy + 2);
    ctx.moveTo(W, yy + 10);
    ctx.lineTo(edgeR(yy + 10), yy + 12);
    ctx.stroke();
    // Vertical joints between blocks.
    ctx.beginPath();
    const jx = 8 + rng() * 22;
    ctx.moveTo(jx, yy);
    ctx.lineTo(jx, yy + 40);
    ctx.moveTo(W - jx - 6, yy + 10);
    ctx.lineTo(W - jx - 6, yy + 50);
    ctx.stroke();
  }
  // Rivet rows on the riveted spans; joints on the arch band.
  const rivetRows = [
    { y: GIRDER_A.y, t: GIRDER_A.t, sag: GIRDER_A.sag, x0: 30, x1: W },
    { y: BROKEN_B.y, t: BROKEN_B.t, sag: BROKEN_B.sag, x0: 30, x1: BROKEN_B.leftEnd - 20 },
    { y: BRACE_E.yB - 7, t: 15, sag: 6, x0: 30, x1: W },
    { y: GIRDER_G.y, t: GIRDER_G.t, sag: GIRDER_G.sag, x0: 30, x1: W * GIRDER_G.mid - 70 }
  ];
  wrapped(s, (dy) => {
    for (const r of rivetRows) {
      for (let x = r.x0; x < r.x1; x += 38) {
        const k = (x / W) * 2 - 1;
        const yy = r.y + r.sag * (1 - k * k) + dy;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(x, yy + r.t * 0.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.6;
        ctx.fillRect(x + 17, yy + 3, 2, Math.max(2, r.t - 6));
      }
    }
    ctx.globalAlpha = 0.7;
    for (let x = 20; x < W; x += 34) ctx.fillRect(x, ARCH_D.y + 3 + dy, 2, ARCH_D.band - 6);
    // Gear hub bolt ring.
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(GEAR.x, GEAR.y + dy, 14, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  const seams = readAlpha(s);

  const data = compose(W, H, cover, seams, null, {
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
// MID layer: distant lair structure - broken columns, an aqueduct, a giant
// orb web and, further down the same tile, a collapsed bridge and a torn web.
// 512 x 2048 (one 120-unit tile with two different halves).
// ---------------------------------------------------------------------------

function paintMid(scene: BABYLON.Scene): PaintedLayer {
  const W = 512;
  const H = MID_H;
  const silk: SilkLayout = { strands: [], webs: [] };
  const s = createSurface(W, H);
  const ctx = s.ctx;
  const rng = makeRng(0x0b5e);

  clearSurface(s);
  // Columns, each broken once (jagged ends) at a different height.
  const columns = [
    { x: W * 0.16, w: 20, breakTop: 1230, breakBottom: 1420 },
    { x: W * 0.83, w: 24, breakTop: 250, breakBottom: 390 }
  ];
  for (const c of columns) {
    const x0 = c.x - c.w * 0.5;
    // Upper piece ends in a jag at breakTop; lower piece starts with a jag at breakBottom.
    ctx.beginPath();
    ctx.moveTo(x0, c.breakBottom - H);
    ctx.lineTo(x0 + c.w, c.breakBottom - H);
    ctx.lineTo(x0 + c.w, c.breakTop - 10);
    ctx.lineTo(x0 + c.w * 0.6, c.breakTop + 6);
    ctx.lineTo(x0 + c.w * 0.3, c.breakTop - 4);
    ctx.lineTo(x0, c.breakTop + 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x0, c.breakBottom + 8);
    ctx.lineTo(x0 + c.w * 0.45, c.breakBottom - 6);
    ctx.lineTo(x0 + c.w, c.breakBottom + 4);
    ctx.lineTo(x0 + c.w, c.breakTop - 10 + H);
    ctx.lineTo(x0 + c.w * 0.6, c.breakTop + 6 + H);
    ctx.lineTo(x0 + c.w * 0.3, c.breakTop - 4 + H);
    ctx.lineTo(x0, c.breakTop + 10 + H);
    ctx.closePath();
    ctx.fill();
    for (let y = 30; y < H; y += 150 + Math.floor(rng() * 70)) {
      if (y > c.breakTop - 30 && y < c.breakBottom + 30) continue;
      wrapped(s, (dy) => {
        ctx.fillRect(c.x - c.w * 0.85, y + dy, c.w * 1.7, 9);
        ctx.fillRect(c.x - c.w * 0.7, y + 12 + dy, c.w * 1.4, 4);
      });
    }
  }

  // Aqueduct-style bridge with arches (upper half only).
  wrapped(s, (dy) => {
    const by = 840 + dy;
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

  // Collapsed bridge (lower half): a tilted slab with a broken end and a
  // dangling fragment.
  wrapped(s, (dy) => {
    const y0 = 1700 + dy;
    const xEnd = W * 0.58;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(xEnd, y0 + 26);
    ctx.lineTo(xEnd - 10, y0 + 36);
    ctx.lineTo(xEnd + 4, y0 + 44);
    ctx.lineTo(0, y0 + 16);
    ctx.closePath();
    ctx.fill();
    beam(ctx, xEnd - 6, y0 + 40, xEnd + 24, y0 + 120, 9);
    for (let x = 18; x < xEnd - 30; x += 70) ctx.fillRect(x, y0 + 14 + (x / xEnd) * 24, 6, 26);
  });

  // Giant orb web anchored between the columns (the lair's signature shape).
  silk.webs.push({
    cx: W * 0.5,
    cy: 390,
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
    { x0: W * 0.5 - W * 0.36, y0: 390, x1: columns[0].x, y1: 205, sag: 8, width: 1.4, alpha: 0.5 },
    { x0: W * 0.5 + W * 0.36, y0: 390, x1: columns[1].x, y1: 246, sag: 8, width: 1.4, alpha: 0.5 }
  );
  // A smaller, torn web lower down (partial arc).
  silk.webs.push({
    cx: W * 0.46,
    cy: 1470,
    radius: W * 0.25,
    spokes: 13,
    rings: 7,
    seed: 777,
    width: 1.2,
    alpha: 0.4,
    arcStart: -Math.PI * 0.35,
    arcEnd: Math.PI * 1.1
  });
  silk.strands.push({ x0: W * 0.46 + W * 0.25, y0: 1450, x1: columns[1].x, y1: 1380, sag: 10, width: 1.3, alpha: 0.45 });

  // Long hanging silk threads (formerly cocoon pods: dark ovals read as
  // possible hazards, so the lair is dressed with light-catching silk only).
  for (let i = 0; i < 15; i++) {
    const x = 50 + rng() * (W - 100);
    const y0 = rng() * H;
    const len = 90 + rng() * 200;
    const drift = (rng() - 0.5) * 14;
    silk.strands.push({ x0: x, y0, x1: x + drift, y1: y0 + len, sag: 0, width: 1.0, alpha: 0.4 });
  }
  for (const web of silk.webs) wrapped(s, (dy) => drawOrbWeb(ctx, web, dy));
  for (const st of silk.strands) wrapped(s, (dy) => drawStrand(ctx, st, dy));

  // Chains / cables.
  for (let i = 0; i < 8; i++) {
    const x = 30 + rng() * (W - 60);
    const y0 = rng() * H;
    const xEnd = x + (rng() - 0.5) * 20;
    wrapped(s, (dy) => strand(ctx, x, y0 + dy, xEnd, y0 + 120 + dy, 6, 2.0, 0.5));
  }
  const cover = readAlpha(s);

  const data = compose(W, H, cover, null, null, {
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
  MID: 120.0,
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
