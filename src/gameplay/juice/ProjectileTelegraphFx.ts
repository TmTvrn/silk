import * as BABYLON from "@babylonjs/core";
import { GlowSpriteBatch } from "./GlowSpriteBatch";

/**
 * Visual layer for Weaver web volleys: charge wind-up at the spinneret, aim line + reticle on
 * the larva, glowing silk bolts with trails, wall splats and the in-world web cocoon.
 *
 * Purely visual: it never touches gameplay state. Driven by ProjectileSystem, which samples
 * trails in sim time (update) and draws each frame (render).
 */

export interface FxColor {
  r: number;
  g: number;
  b: number;
}

export interface WebPalette {
  core: FxColor;
  halo: FxColor;
  trailHead: FxColor;
  trailTail: FxColor;
  aim: FxColor;
}

/** Silk shot, calm phase: bright white-violet. */
export const PALETTE_SILK: WebPalette = {
  core: { r: 2.3, g: 2.2, b: 3.0 },
  halo: { r: 0.8, g: 0.6, b: 1.35 },
  trailHead: { r: 1.5, g: 1.3, b: 2.4 },
  trailTail: { r: 0.35, g: 0.12, b: 0.75 },
  aim: { r: 1.0, g: 0.56, b: 0.12 }
};

/** Silk shot, berserk: white-hot core, hot red-orange (#ff3b1f) halo, trail and aim. */
export const PALETTE_SILK_BERSERK: WebPalette = {
  core: { r: 2.6, g: 2.1, b: 1.8 },
  halo: { r: 1.45, g: 0.33, b: 0.14 },
  trailHead: { r: 2.0, g: 0.75, b: 0.35 },
  trailTail: { r: 0.7, g: 0.06, b: 0.02 },
  aim: { r: 1.0, g: 0.23, b: 0.12 }
};

/** Red (damaging) shot: stays red in every phase. */
export const PALETTE_RED: WebPalette = {
  core: { r: 2.8, g: 0.55, b: 0.4 },
  halo: { r: 1.5, g: 0.07, b: 0.05 },
  trailHead: { r: 2.0, g: 0.25, b: 0.15 },
  trailTail: { r: 0.6, g: 0.0, b: 0.02 },
  aim: { r: 1.0, g: 0.08, b: 0.08 }
};

const TRAIL_SAMPLES = 16;
const AIM_DASHES = 22;
/** How far the line of fire continues past the larva (m), clipped at the shaft wall. */
const AIM_OVERSHOOT = 9.0;
const SHAFT_HALF_WIDTH = 14.2;
const SPARKLES = 8;

interface BoltTrail {
  xs: Float32Array;
  ys: Float32Array;
  head: number;
  count: number;
}

export class ProjectileTelegraphFx {
  private readonly dots: GlowSpriteBatch;
  private readonly rings: GlowSpriteBatch;
  private readonly trails = new Map<number, BoltTrail>();
  private clock = 0;

  constructor(scene: BABYLON.Scene) {
    this.dots = new GlowSpriteBatch("webFxDots", scene, 640, "dot", true);
    this.rings = new GlowSpriteBatch("webFxRings", scene, 40, "ring", true);
  }

  public tick(dt: number): void {
    this.clock += dt;
  }

  // ── Trail sampling (sim time) ────────────────────────────────────────────

  public sampleTrail(id: number, x: number, y: number): void {
    let t = this.trails.get(id);
    if (!t) {
      t = {
        xs: new Float32Array(TRAIL_SAMPLES),
        ys: new Float32Array(TRAIL_SAMPLES),
        head: 0,
        count: 0
      };
      this.trails.set(id, t);
    }
    t.xs[t.head] = x;
    t.ys[t.head] = y;
    t.head = (t.head + 1) % TRAIL_SAMPLES;
    t.count = Math.min(TRAIL_SAMPLES, t.count + 1);
  }

  public resetTrail(id: number): void {
    const t = this.trails.get(id);
    if (t) t.count = 0;
  }

  public resetAll(): void {
    for (const t of this.trails.values()) t.count = 0;
    this.dots.clear();
    this.rings.clear();
  }

  // ── Frame drawing ────────────────────────────────────────────────────────

  public begin(): void {
    this.dots.begin();
    this.rings.begin();
  }

  public end(): void {
    this.dots.end();
    this.rings.end();
  }

  /**
   * Wind-up: swelling glow at the spinneret, converging silk motes, a contracting ring, and an
   * aim line that locks onto the larva and brightens in the final window before release.
   */
  public drawCharge(
    ox: number,
    oy: number,
    tx: number,
    ty: number,
    progress: number,
    remaining: number,
    lockWindow: number,
    pal: WebPalette
  ): void {
    const d = this.dots;
    const p = Math.max(0, Math.min(1, progress));
    const z = -0.4;
    const pulse = 0.5 + 0.5 * Math.sin(this.clock * (18 + p * 22));

    // Charge glow: visible from the very first frame, swelling toward release.
    const haloSize = 2.6 + p * 3.0 + pulse * 0.5;
    const hk = 0.5 + p * 0.55;
    d.push(ox, oy, z, 0, haloSize, haloSize, pal.halo.r * hk, pal.halo.g * hk, pal.halo.b * hk);
    const coreSize = 0.9 + p * 1.0;
    const ck = 0.45 + 0.35 * p;
    d.push(ox, oy, z - 0.05, 0, coreSize, coreSize, pal.core.r * ck, pal.core.g * ck, pal.core.b * ck);

    // Silk motes spiralling into the spinneret.
    for (let i = 0; i < SPARKLES; i++) {
      const phase = (this.clock * 1.9 + i / SPARKLES) % 1;
      const rad = 4.2 * (1 - phase) + 0.4;
      const a = i * 2.39996 + this.clock * 2.5;
      const sx = ox + Math.cos(a) * rad;
      const sy = oy + Math.sin(a) * rad;
      const k = phase * (0.6 + p * 0.8);
      d.push(sx, sy, z, a + Math.PI * 0.5, 0.55, 0.22, pal.trailHead.r * k, pal.trailHead.g * k, pal.trailHead.b * k);
    }

    // Contracting charge ring.
    const ringPhase = (this.clock * 2.8) % 1;
    const ringR = 4.6 * (1 - ringPhase) + 0.9;
    const ringK = ringPhase * (0.5 + p * 0.7);
    const ringSize = (ringR * 2) / 0.78;
    this.rings.push(ox, oy, z, 0, ringSize, ringSize, pal.halo.r * ringK, pal.halo.g * ringK, pal.halo.b * ringK);

    // Aim line toward the larva.
    const dx = tx - ox;
    const dy = ty - oy;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.5) return;
    const ux = dx / len;
    const uy = dy / len;
    const lock = remaining <= lockWindow ? 1 - remaining / lockWindow : 0;
    const urgency = lock > 0 ? 0.75 + 0.25 * Math.sin(this.clock * 40) : 1;
    const aimK = (0.55 + p * 0.35 + lock * 0.9) * urgency;
    const a = pal.aim;

    // Line of fire: from the spinneret, through the larva, and on past it to the shaft wall,
    // so it stays readable even where it runs alongside the tether.
    const startOff = 1.4;
    let ext = AIM_OVERSHOOT;
    if (Math.abs(ux) > 1e-3) {
      const wallX = ux > 0 ? SHAFT_HALF_WIDTH : -SHAFT_HALF_WIDTH;
      ext = Math.max(0, Math.min(ext, (wallX - tx) / ux));
    }
    const total = len + ext;
    const spacing = Math.max(1.05, (total - startOff) / AIM_DASHES);
    const march = ((this.clock * 9.0) % spacing + spacing) % spacing;
    const dashLen = spacing * 0.55;
    const dashW = 0.34 + lock * 0.24;
    const angle = Math.atan2(uy, ux);
    for (let i = 0; i < AIM_DASHES; i++) {
      const s = startOff + i * spacing + march;
      if (s > total - 0.3) break;
      // Skip the stretch hidden inside the larva's reticle.
      if (Math.abs(s - len) < 0.8) continue;
      const cx = ox + ux * s;
      const cy = oy + uy * s;
      // Brightest approaching the larva, fading out beyond it.
      const k =
        s <= len
          ? aimK * (0.75 + 0.5 * (s / len))
          : aimK * 1.1 * Math.max(0, 1 - (s - len) / Math.max(0.5, ext));
      d.push(cx, cy, z, angle, dashLen, dashW, a.r * k, a.g * k, a.b * k);
    }

    // Reticle on the larva: closes in as release approaches.
    const retR = 2.6 - p * 1.1 - lock * 0.5;
    const retSize = (Math.max(0.9, retR) * 2) / 0.78;
    const retK = 0.55 + p * 0.45 + lock * 0.9;
    this.rings.push(tx, ty, z, 0, retSize, retSize, a.r * retK, a.g * retK, a.b * retK);
    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI * 0.5 + Math.PI * 0.25 + this.clock * 1.5;
      const r0 = Math.max(0.9, retR) + 0.35;
      d.push(tx + Math.cos(ang) * r0, ty + Math.sin(ang) * r0, z, ang, 0.7, 0.2, a.r * retK, a.g * retK, a.b * retK);
    }
  }

  /** Bolt in flight: hot core, wide halo and a tapered trail along its real path. */
  public drawBolt(id: number, x: number, y: number, vx: number, vy: number, pal: WebPalette): void {
    const d = this.dots;
    const z = -0.4;
    const speed = Math.sqrt(vx * vx + vy * vy);
    const ang = speed > 0.01 ? Math.atan2(vy, vx) : 0;

    const trail = this.trails.get(id);
    if (trail && trail.count > 1) {
      let prevX = x;
      let prevY = y;
      for (let i = 0; i < trail.count; i++) {
        const idx = (trail.head - 1 - i + TRAIL_SAMPLES) % TRAIL_SAMPLES;
        const sx = trail.xs[idx];
        const sy = trail.ys[idx];
        const t = (i + 1) / TRAIL_SAMPLES;
        const k = 1.25 * (1 - t) * (1 - t);
        const w = 0.95 * (1 - t) + 0.1;
        const r = pal.trailHead.r + (pal.trailTail.r - pal.trailHead.r) * t;
        const g = pal.trailHead.g + (pal.trailTail.g - pal.trailHead.g) * t;
        const b = pal.trailHead.b + (pal.trailTail.b - pal.trailHead.b) * t;
        d.pushSegment(prevX, prevY, sx, sy, z + 0.05, w, r * k, g * k, b * k);
        prevX = sx;
        prevY = sy;
      }
    }

    d.push(x, y, z, 0, 3.8, 3.8, pal.halo.r * 0.85, pal.halo.g * 0.85, pal.halo.b * 0.85);
    d.push(x, y, z - 0.05, ang, 2.4 + Math.min(1.6, speed * 0.06), 1.5, pal.core.r, pal.core.g, pal.core.b);
  }

  /** Bolt stuck on a wall or bug: a flattened glowing silk splat. */
  public drawSplat(x: number, y: number, age: number, pal: WebPalette): void {
    const flash = Math.max(0, 1 - age * 4);
    const k = 0.35 + flash * 1.2;
    this.dots.push(x, y, -0.4, Math.PI * 0.5, 3.2 + flash * 1.5, 1.6 + flash, pal.halo.r * k, pal.halo.g * k, pal.halo.b * k);
    this.dots.push(x, y, -0.45, Math.PI * 0.5, 1.8, 0.7, pal.core.r * 0.35 * k, pal.core.g * 0.35 * k, pal.core.b * 0.35 * k);
  }

  /**
   * Web cocoon around a trapped larva: crossing silk strands that loosen and drop away as the
   * escape progresses, with a flash on every struggle input.
   */
  public drawCocoon(x: number, y: number, mass: number, progress: number, flash: number): void {
    const d = this.dots;
    const z = -0.5;
    const strands = Math.max(1, Math.ceil((1 - progress) * (4 + Math.min(3, mass))));
    const radius = 1.15 + Math.min(1.5, (mass - 1) * 0.4);
    const k = 0.75 + flash * 1.4 + 0.15 * Math.sin(this.clock * 6);
    for (let i = 0; i < strands; i++) {
      const ang = i * (Math.PI / strands) + this.clock * 0.6 * (i % 2 === 0 ? 1 : -1);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const off = (i % 3 - 1) * 0.28;
      d.pushSegment(
        x - ca * radius - sa * off,
        y - sa * radius + ca * off,
        x + ca * radius - sa * off,
        y + sa * radius + ca * off,
        z,
        0.2,
        1.5 * k,
        1.4 * k,
        2.0 * k
      );
    }
    const halo = 3.4 + radius;
    d.push(x, y, z + 0.05, 0, halo, halo, 0.35 * k, 0.25 * k, 0.6 * k);
    const ringSize = ((radius + 0.35) * 2) / 0.78;
    this.rings.push(x, y, z, 0, ringSize, ringSize, 0.9 * k, 0.8 * k, 1.4 * k);
  }

  public dispose(): void {
    this.dots.dispose();
    this.rings.dispose();
    this.trails.clear();
  }
}
