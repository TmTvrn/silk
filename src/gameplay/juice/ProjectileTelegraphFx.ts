import * as BABYLON from "@babylonjs/core";
import { GlowSpriteBatch } from "./GlowSpriteBatch";
import { TelegraphInkBatch } from "../combat/TelegraphInkBatch";
import { ARENA_CONFIG } from "../../core/engine/ArenaConfig";
import { WEAVER_TELEGRAPH } from "../weaver/WeaverTelegraphTuning";

/**
 * Visual layer for Weaver attacks and web shots. Purely visual: it never touches gameplay
 * state. Driven by ProjectileSystem, which samples trails in sim time (update) and draws each
 * frame (render).
 *
 *  - Attack telegraphs (only while a wind-up is live, plus a short fade after release):
 *    aim lanes from the spinneret through the larva to the wall (one per bolt, so a berserk
 *    fan shows 3-5 lanes), a hot white-yellow target reticle on the larva, the strike dash lane
 *    and the shockwave blast radius. Acid lime normally, red-orange in berserk. Lanes and the
 *    reticle are solid "ink" with a dark outline so they read on teal, bloom and red alike.
 *  - Web shots: venom-violet (or red, damaging) bolts with a dark rim, hot centre and a long
 *    motion streak; web splat decals where they land (walls, bugs, the larva).
 */

export interface FxColor {
  r: number;
  g: number;
  b: number;
}

export interface WebPalette {
  /** Solid ink body. */
  body: FxColor;
  /** Hot centre. */
  centre: FxColor;
  /** Additive halo. */
  halo: FxColor;
  trailHead: FxColor;
  trailTail: FxColor;
  /** Solid motion streak behind the bolt. */
  streak: FxColor;
}

/** Normal web: venom violet (#b04cff) with a brighter lavender centre. Never the hero's white. */
export const PALETTE_VENOM: WebPalette = {
  body: { r: 0.6, g: 0.1, b: 1.4 },
  centre: { r: 1.45, g: 0.8, b: 2.3 },
  halo: { r: 0.4, g: 0.05, b: 1.0 },
  trailHead: { r: 0.8, g: 0.16, b: 1.9 },
  trailTail: { r: 0.16, g: 0.0, b: 0.42 },
  streak: { r: 0.5, g: 0.08, b: 1.2 }
};

/** Damaging shot: red in every phase, with a hot yellow-white centre. */
export const PALETTE_RED: WebPalette = {
  body: { r: 1.75, g: 0.1, b: 0.07 },
  centre: { r: 2.8, g: 1.35, b: 0.75 },
  halo: { r: 1.2, g: 0.04, b: 0.03 },
  trailHead: { r: 2.0, g: 0.22, b: 0.12 },
  trailTail: { r: 0.5, g: 0.0, b: 0.02 },
  streak: { r: 1.4, g: 0.08, b: 0.05 }
};

export interface TelegraphPalette {
  rail: FxColor;
  band: FxColor;
  fill: FxColor;
  chevron: FxColor;
  glow: FxColor;
  /** Target reticle: always hot white-yellow so it never sinks into the berserk red wash. */
  reticle: FxColor;
}

/** Normal wind-up: acid lime (matches the Weaver's #dffe00 flare). */
export const TELEGRAPH_ACID: TelegraphPalette = {
  rail: { r: 1.25, g: 1.8, b: 0.06 },
  band: { r: 0.3, g: 0.5, b: 0.0 },
  fill: { r: 0.5, g: 0.75, b: 0.02 },
  chevron: { r: 1.05, g: 1.5, b: 0.12 },
  glow: { r: 0.45, g: 0.65, b: 0.0 },
  reticle: { r: 2.25, g: 2.1, b: 1.0 }
};

/** Berserk wind-up: hot red-orange (#ff3b1f). */
export const TELEGRAPH_BERSERK: TelegraphPalette = {
  rail: { r: 2.9, g: 0.62, b: 0.12 },
  band: { r: 0.55, g: 0.05, b: 0.01 },
  fill: { r: 0.85, g: 0.14, b: 0.03 },
  chevron: { r: 2.4, g: 0.75, b: 0.16 },
  glow: { r: 1.0, g: 0.12, b: 0.02 },
  reticle: { r: 2.5, g: 2.3, b: 1.0 }
};

/** Dark violet-black ink used for outlines and backing. */
const INK = { r: 0.012, g: 0.0, b: 0.03 };

const TRAIL_SAMPLES = 28;
const SPARKLES = 8;
const Z = -0.4;
const Z_BACK = -0.38;
const WALL_X = ARENA_CONFIG.HORIZONTAL.PLAY_AREA_HALF_WIDTH - 0.05;
const LANE_MIN_Y = ARENA_CONFIG.PROJECTILE.OFFSCREEN_MIN_Y;
const LANE_MAX_Y = ARENA_CONFIG.PROJECTILE.OFFSCREEN_MAX_Y;
const LANE_MAX_LEN = 46;
/** Volley lane half-width: the bolt's collision radius (0.9) plus a hair. */
const VOLLEY_HALF_WIDTH = 1.0;
const STRIKE_HALF_WIDTH = 2.3;
const RAIL_WIDTH = 0.32;
const OUTLINE_WIDTH = 0.66;
const CHEVRON_SPACING = 2.7;
const CHEVRON_SPEED = 9.0;
const MAX_DECALS = 14;
const DECAL_LIFE = 1.15;
const MAX_AFTERGLOWS = 6;
/** Lanes that run off the bottom of the shaft stop this far past the larva, fading out. */
const OPEN_REACH_PAD = 14;
const OPEN_TAIL = 4.5;
const AFTERGLOW_LIFE = WEAVER_TELEGRAPH.RELEASE_AFTERGLOW;

interface BoltTrail {
  xs: Float32Array;
  ys: Float32Array;
  head: number;
  count: number;
}

interface ImpactDecal {
  active: boolean;
  x: number;
  y: number;
  t0: number;
  rot: number;
  scale: number;
  pal: WebPalette;
}

interface LaneAfterglow {
  active: boolean;
  t0: number;
  ox: number;
  oy: number;
  angle: number;
  targetDist: number;
  fanCount: number;
  fanStep: number;
  tele: TelegraphPalette;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Distance along (ux, uy) from (ox, oy) to the shaft walls (x) and vertical bounds (y). */
function wallDistance(ox: number, ux: number): number {
  if (ux > 1e-4) return Math.max(0, (WALL_X - ox) / ux);
  if (ux < -1e-4) return Math.max(0, (-WALL_X - ox) / ux);
  return Infinity;
}

function boundDistance(oy: number, uy: number): number {
  if (uy < -1e-4) return Math.max(0, (LANE_MIN_Y - oy) / uy);
  if (uy > 1e-4) return Math.max(0, (LANE_MAX_Y - oy) / uy);
  return Infinity;
}

export class ProjectileTelegraphFx {
  // Additive glow (halo, trails, motes).
  private readonly dots: GlowSpriteBatch;
  private readonly rings: GlowSpriteBatch;
  // Ink, drawn before the glows: dark outlines / backing.
  private readonly barBack: TelegraphInkBatch;
  private readonly discBack: TelegraphInkBatch;
  private readonly reticleBack: TelegraphInkBatch;
  private readonly ringBack: TelegraphInkBatch;
  // Ink, drawn after the glows, bottom to top.
  private readonly web: TelegraphInkBatch;
  private readonly ring: TelegraphInkBatch;
  private readonly bar: TelegraphInkBatch;
  private readonly chevron: TelegraphInkBatch;
  private readonly disc: TelegraphInkBatch;
  private readonly reticle: TelegraphInkBatch;

  private readonly trails = new Map<number, BoltTrail>();
  private readonly decals: ImpactDecal[] = [];
  private nextDecal = 0;
  private readonly afterglows: LaneAfterglow[] = [];
  private nextAfterglow = 0;
  private clock = 0;

  constructor(scene: BABYLON.Scene) {
    this.barBack = new TelegraphInkBatch("teleInkBarBack", scene, 256, "bar", -3);
    this.discBack = new TelegraphInkBatch("teleInkDiscBack", scene, 64, "disc", -3);
    this.reticleBack = new TelegraphInkBatch("teleInkReticleBack", scene, 16, "reticle", -3);
    this.ringBack = new TelegraphInkBatch("teleInkRingBack", scene, 12, "ring", -3);

    this.dots = new GlowSpriteBatch("webFxDots", scene, 1024, "dot", true);
    this.rings = new GlowSpriteBatch("webFxRings", scene, 48, "ring", true);

    this.web = new TelegraphInkBatch("teleInkWeb", scene, 48, "web", 1);
    this.ring = new TelegraphInkBatch("teleInkRing", scene, 16, "ring", 2);
    this.bar = new TelegraphInkBatch("teleInkBar", scene, 640, "bar", 3);
    this.chevron = new TelegraphInkBatch("teleInkChevron", scene, 160, "chevron", 4);
    this.disc = new TelegraphInkBatch("teleInkDisc", scene, 96, "disc", 5);
    this.reticle = new TelegraphInkBatch("teleInkReticle", scene, 8, "reticle", 6);

    for (let i = 0; i < MAX_DECALS; i++) {
      this.decals.push({ active: false, x: 0, y: 0, t0: 0, rot: 0, scale: 1, pal: PALETTE_VENOM });
    }
    for (let i = 0; i < MAX_AFTERGLOWS; i++) {
      this.afterglows.push({
        active: false,
        t0: 0,
        ox: 0,
        oy: 0,
        angle: 0,
        targetDist: -1,
        fanCount: 1,
        fanStep: 0,
        tele: TELEGRAPH_ACID
      });
    }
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
    for (let i = 0; i < this.decals.length; i++) this.decals[i].active = false;
    for (let i = 0; i < this.afterglows.length; i++) this.afterglows[i].active = false;
    this.dots.clear();
    this.rings.clear();
    this.barBack.clear();
    this.discBack.clear();
    this.reticleBack.clear();
    this.ringBack.clear();
    this.web.clear();
    this.ring.clear();
    this.bar.clear();
    this.chevron.clear();
    this.disc.clear();
    this.reticle.clear();
  }

  // ── Event-driven transients ──────────────────────────────────────────────

  /** A web splat that bursts where a bolt hit something it does not stay stuck to. */
  public addImpactSplat(x: number, y: number, pal: WebPalette, scale = 1): void {
    const d = this.decals[this.nextDecal];
    this.nextDecal = (this.nextDecal + 1) % MAX_DECALS;
    d.active = true;
    d.x = x;
    d.y = y;
    d.t0 = this.clock;
    d.rot = (this.clock * 7.31) % (Math.PI * 2);
    d.scale = scale;
    d.pal = pal;
  }

  /** The fired lanes linger and collapse for a moment after a volley is released. */
  public recordVolleyRelease(
    ox: number,
    oy: number,
    angle: number,
    targetDist: number,
    fanCount: number,
    fanStep: number,
    tele: TelegraphPalette
  ): void {
    const a = this.afterglows[this.nextAfterglow];
    this.nextAfterglow = (this.nextAfterglow + 1) % MAX_AFTERGLOWS;
    a.active = true;
    a.t0 = this.clock;
    a.ox = ox;
    a.oy = oy;
    a.angle = angle;
    a.targetDist = targetDist;
    a.fanCount = fanCount;
    a.fanStep = fanStep;
    a.tele = tele;
  }

  // ── Frame drawing ────────────────────────────────────────────────────────

  public begin(): void {
    this.dots.begin();
    this.rings.begin();
    this.barBack.begin();
    this.discBack.begin();
    this.reticleBack.begin();
    this.ringBack.begin();
    this.web.begin();
    this.ring.begin();
    this.bar.begin();
    this.chevron.begin();
    this.disc.begin();
    this.reticle.begin();
  }

  public end(): void {
    this.dots.end();
    this.rings.end();
    this.barBack.end();
    this.discBack.end();
    this.reticleBack.end();
    this.ringBack.end();
    this.web.end();
    this.ring.end();
    this.bar.end();
    this.chevron.end();
    this.disc.end();
    this.reticle.end();
  }

  /**
   * One attack lane: dark-outlined bright rails, a tinted band that fills with progress, a
   * charge front, marching chevrons along the line of fire and an end cap where it lands on a
   * wall (lanes running off the bottom stop a little past the larva and fade out).
   * `targetDist` > 0 leaves a gap around the reticle and keeps the stretch over the tether
   * (spinneret -> larva) light so the tether still reads through it.
   */
  private drawLane(
    ox: number,
    oy: number,
    angle: number,
    targetDist: number,
    reachDist: number,
    progress: number,
    fade: number,
    halfW: number,
    start: number,
    gapR: number,
    tele: TelegraphPalette,
    maxLen = LANE_MAX_LEN
  ): void {
    if (fade <= 0.01) return;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const wallLen = wallDistance(ox, ux);
    const openCap = Math.min(maxLen, boundDistance(oy, uy), reachDist > 0 ? reachDist + OPEN_REACH_PAD : LANE_MAX_LEN);
    const endsOnWall = wallLen <= openCap;
    const len = endsOnWall ? wallLen : openCap;
    if (len <= start + 0.4) return;
    const tail = endsOnWall ? 0 : Math.min(OPEN_TAIL, (len - start) * 0.4);
    const p = Math.max(0, Math.min(1, progress));
    const fillEnd = start + (len - start) * p;
    const hasGap = targetDist > start && targetDist < len + gapR;
    const gapA = hasGap ? targetDist - gapR : len;
    const gapB = hasGap ? targetDist + gapR : len;

    for (let segIdx = 0; segIdx < 2; segIdx++) {
      const a = segIdx === 0 ? start : Math.max(start, gapB);
      const b = segIdx === 0 ? Math.min(len, gapA) : len;
      if (b - a < 0.1) continue;
      // Stretch between the spinneret and the larva runs along the tether: keep it light.
      const overTether = hasGap && segIdx === 0;
      const solidEnd = tail > 0 ? Math.max(a, len - tail) : b;
      if (solidEnd > a) {
        this.pushLaneStrip(ox, oy, ux, uy, a, Math.min(b, solidEnd), fillEnd, halfW, overTether, fade, tele);
      }
      // Open-ended lanes fade out in three steps.
      if (tail > 0 && b > solidEnd) {
        const step = (b - solidEnd) / 3;
        for (let k = 0; k < 3; k++) {
          const ta = solidEnd + step * k;
          this.pushLaneStrip(ox, oy, ux, uy, ta, ta + step, fillEnd, halfW, overTether, fade * (0.6 - k * 0.2), tele);
        }
      }
    }

    // Charge front: a bright cross-bar racing down the lane as the wind-up completes.
    if (p > 0.02 && p < 0.995 && fillEnd < len - tail && (fillEnd < gapA || fillEnd > gapB)) {
      const fx = ox + ux * fillEnd;
      const fy = oy + uy * fillEnd;
      this.barBack.push(fx, fy, Z_BACK, angle + Math.PI * 0.5, halfW * 2 + 0.9, 0.62, INK.r, INK.g, INK.b, 0.55 * fade);
      this.bar.push(fx, fy, Z, angle + Math.PI * 0.5, halfW * 2 + 0.5, 0.32, tele.rail.r, tele.rail.g, tele.rail.b, fade);
    }

    // End cap: where the shot lands on the wall.
    if (endsOnWall) {
      const ex = ox + ux * len;
      const ey = oy + uy * len;
      this.barBack.push(ex, ey, Z_BACK, angle + Math.PI * 0.5, halfW * 2 + 1.3, 0.7, INK.r, INK.g, INK.b, 0.6 * fade);
      this.bar.push(ex, ey, Z, angle + Math.PI * 0.5, halfW * 2 + 0.9, 0.4, tele.rail.r, tele.rail.g, tele.rail.b, fade);
    }

    // Chevrons marching along the line of fire.
    const chevLen = halfW * 1.2;
    const chevW = halfW * 1.6;
    const spacing = CHEVRON_SPACING * Math.max(1, halfW / VOLLEY_HALF_WIDTH) * 0.85;
    const phase = (this.clock * CHEVRON_SPEED) % spacing;
    for (let s = start + 0.8 + phase; s < len - 0.6; s += spacing) {
      if (hasGap && s > gapA - 0.4 && s < gapB + 0.4) continue;
      const tailK = tail > 0 ? Math.max(0, Math.min(1, (len - s) / tail)) : 1;
      const k = (hasGap && s < targetDist ? 0.35 : 0.85) * fade * tailK;
      this.chevron.push(ox + ux * s, oy + uy * s, Z, angle, chevLen, chevW, tele.chevron.r, tele.chevron.g, tele.chevron.b, k);
    }
  }

  /** Backing, tinted band, progress fill and the two outlined rails for [a, b] of a lane. */
  private pushLaneStrip(
    ox: number,
    oy: number,
    ux: number,
    uy: number,
    a: number,
    b: number,
    fillEnd: number,
    halfW: number,
    overTether: boolean,
    fade: number,
    tele: TelegraphPalette
  ): void {
    if (b - a < 0.05 || fade <= 0.01) return;
    const nx = -uy;
    const ny = ux;
    const ax = ox + ux * a;
    const ay = oy + uy * a;
    const bx = ox + ux * b;
    const by = oy + uy * b;
    if (!overTether) {
      this.barBack.pushSegment(ax, ay, bx, by, Z_BACK, halfW * 2 + 0.9, INK.r, INK.g, INK.b, 0.34 * fade);
    }
    this.bar.pushSegment(ax, ay, bx, by, Z, halfW * 2, tele.band.r, tele.band.g, tele.band.b, (overTether ? 0.07 : 0.15) * fade);
    if (fillEnd > a) {
      const fb = Math.min(b, fillEnd);
      this.bar.pushSegment(
        ax,
        ay,
        ox + ux * fb,
        oy + uy * fb,
        Z,
        halfW * 1.7,
        tele.fill.r,
        tele.fill.g,
        tele.fill.b,
        (overTether ? 0.08 : 0.17) * fade
      );
    }
    for (let side = -1; side <= 1; side += 2) {
      const offX = nx * halfW * side;
      const offY = ny * halfW * side;
      this.barBack.pushSegment(ax + offX, ay + offY, bx + offX, by + offY, Z_BACK, OUTLINE_WIDTH, INK.r, INK.g, INK.b, 0.6 * fade);
      this.bar.pushSegment(ax + offX, ay + offY, bx + offX, by + offY, Z, RAIL_WIDTH, tele.rail.r, tele.rail.g, tele.rail.b, 0.95 * fade);
    }
  }

  /** Target reticle: hot white-yellow, dark-outlined, closing in as the wind-up completes. */
  private drawReticle(x: number, y: number, progress: number, fade: number, tele: TelegraphPalette): void {
    if (fade <= 0.01) return;
    const p = Math.max(0, Math.min(1, progress));
    const ease = 1 - (1 - p) * (1 - p);
    const radius = 3.1 - 1.3 * ease;
    const size = (radius * 2) / 0.79;
    const rot = this.clock * 1.1 + (1 - p) * 1.4;
    const c = tele.reticle;
    this.reticleBack.push(x, y, Z_BACK, rot, size * 1.09, size * 1.09, INK.r, INK.g, INK.b, 0.7 * fade);
    this.reticleBack.push(x, y, Z_BACK, rot, size * 0.92, size * 0.92, INK.r, INK.g, INK.b, 0.7 * fade);
    this.reticle.push(x, y, Z, rot, size, size, c.r, c.g, c.b, fade);
    // Lock: an outer bracket ring snaps in over the last third of the wind-up.
    const lock = smoothstep(0.62, 0.9, p);
    if (lock > 0) {
      const lockSize = size * (1.75 - 0.35 * lock);
      this.reticle.push(x, y, Z, -rot * 0.6 + Math.PI * 0.25, lockSize, lockSize, c.r, c.g, c.b, 0.85 * lock * fade);
    }
    const gk = 0.35 * fade;
    this.rings.push(x, y, Z, 0, (radius * 2) / 0.78, (radius * 2) / 0.78, tele.glow.r * gk, tele.glow.g * gk, tele.glow.b * gk);
  }

  /**
   * Volley wind-up: a violet charge at the spinneret, one aim lane per bolt (centre lane
   * through the larva) and the reticle on the larva.
   */
  public drawVolleyTelegraph(
    ox: number,
    oy: number,
    tx: number,
    ty: number,
    progress: number,
    fanCount: number,
    fanStep: number,
    tele: TelegraphPalette,
    web: WebPalette
  ): void {
    const p = Math.max(0, Math.min(1, progress));
    this.drawChargeOrb(ox, oy, p, tele, web);

    const dx = tx - ox;
    const dy = ty - oy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.5) return;
    const base = Math.atan2(dy, dx);
    // Visible from the first frames; pulses gently in the final lock window.
    const fadeIn = smoothstep(0.0, 0.06, p);
    const urgency = p > 0.75 ? 0.82 + 0.18 * Math.sin(this.clock * 38) : 1;
    const fade = fadeIn * urgency;
    const gapR = 3.1 - 1.3 * (1 - (1 - p) * (1 - p)) + 0.35;
    const n = Math.max(1, fanCount);
    for (let i = 0; i < n; i++) {
      const off = i - (n - 1) * 0.5;
      const isCentre = Math.abs(off) < 0.01;
      this.drawLane(
        ox,
        oy,
        base + off * fanStep,
        isCentre ? dist : -1,
        dist,
        p,
        isCentre ? fade : fade * 0.9,
        VOLLEY_HALF_WIDTH,
        1.5,
        gapR,
        tele
      );
    }
    this.drawReticle(tx, ty, p, fadeIn, tele);
  }

  private drawChargeOrb(ox: number, oy: number, p: number, tele: TelegraphPalette, web: WebPalette): void {
    const d = this.dots;
    const pulse = 0.5 + 0.5 * Math.sin(this.clock * (18 + p * 22));

    // Violet charge swelling toward release.
    const haloSize = 3.6 + p * 3.2 + pulse * 0.6;
    const hk = 0.6 + p * 0.7;
    d.push(ox, oy, Z, 0, haloSize, haloSize, web.halo.r * hk, web.halo.g * hk, web.halo.b * hk);
    const core = 1.3 + p * 1.1;
    this.discBack.push(ox, oy, Z_BACK, 0, core * 1.35, core * 1.35, INK.r, INK.g, INK.b, 0.5);
    this.disc.push(ox, oy, Z, 0, core, core, web.body.r, web.body.g, web.body.b, 1);
    const hot = core * 0.5;
    this.disc.push(ox, oy, Z, 0, hot, hot, web.centre.r, web.centre.g, web.centre.b, 0.95);

    // Silk motes spiralling into the spinneret.
    for (let i = 0; i < SPARKLES; i++) {
      const phase = (this.clock * 1.9 + i / SPARKLES) % 1;
      const rad = 4.2 * (1 - phase) + 0.4;
      const a = i * 2.39996 + this.clock * 2.5;
      const k = phase * (0.7 + p * 0.9);
      d.push(
        ox + Math.cos(a) * rad,
        oy + Math.sin(a) * rad,
        Z,
        a + Math.PI * 0.5,
        0.6,
        0.24,
        web.trailHead.r * k,
        web.trailHead.g * k,
        web.trailHead.b * k
      );
    }

    // Telegraph-coloured rings contracting onto the spinneret.
    for (let i = 0; i < 2; i++) {
      const ringPhase = (this.clock * 2.4 + i * 0.5) % 1;
      const r = 2.6 * (1 - ringPhase) + 0.95;
      const size = (r * 2) / 0.92;
      const alpha = ringPhase * (0.3 + 0.45 * p);
      this.ring.push(ox, oy, Z, 0, size, size, tele.rail.r, tele.rail.g, tele.rail.b, alpha);
    }
  }

  /** Lanes that just fired: they flash and collapse toward the line of fire. */
  private drawAfterglows(): void {
    for (let i = 0; i < this.afterglows.length; i++) {
      const g = this.afterglows[i];
      if (!g.active) continue;
      const age = this.clock - g.t0;
      if (age >= AFTERGLOW_LIFE || age < 0) {
        g.active = false;
        continue;
      }
      const k = 1 - age / AFTERGLOW_LIFE;
      const fade = k * k;
      const halfW = VOLLEY_HALF_WIDTH * (0.35 + 0.65 * k);
      const n = Math.max(1, g.fanCount);
      for (let j = 0; j < n; j++) {
        const off = j - (n - 1) * 0.5;
        const isCentre = Math.abs(off) < 0.01;
        this.drawLane(
          g.ox,
          g.oy,
          g.angle + off * g.fanStep,
          isCentre ? g.targetDist : -1,
          g.targetDist,
          1,
          fade,
          halfW,
          1.5,
          2.1,
          g.tele
        );
      }
    }
  }

  /** Strike wind-up: the dash lane (body-wide) and the locked target reticle. */
  public drawStrikeTelegraph(
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    progress: number,
    tele: TelegraphPalette
  ): void {
    // Held back for the first few frames so the fling-impact moment stays clean.
    const vis = smoothstep(0.1, 0.28, progress);
    if (vis <= 0) return;
    const dx = tx - wx;
    const dy = ty - wy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.5) {
      this.drawReticle(tx, ty, progress, vis, tele);
      return;
    }
    const angle = Math.atan2(dy, dx);
    const gapR = 3.1 - 1.3 * (1 - (1 - progress) * (1 - progress)) + 0.35;
    this.drawLane(wx, wy, angle, dist, dist, progress, vis, STRIKE_HALF_WIDTH, 3.0, gapR, tele, 26);
    this.drawReticle(tx, ty, progress, vis, tele);
  }

  /** Shockwave wind-up: the blast radius outlined, filling from the centre, arrows outward. */
  public drawShockwaveTelegraph(x: number, y: number, radius: number, progress: number, tele: TelegraphPalette): void {
    const vis = smoothstep(0.0, 0.1, progress);
    if (vis <= 0) return;
    const p = Math.max(0, Math.min(1, progress));
    const size = (radius * 2) / 0.92;
    this.ringBack.push(x, y, Z_BACK, 0, size * 1.022, size * 1.022, INK.r, INK.g, INK.b, 0.6 * vis);
    this.ringBack.push(x, y, Z_BACK, 0, size * 0.978, size * 0.978, INK.r, INK.g, INK.b, 0.6 * vis);
    this.ring.push(x, y, Z, 0, size, size, tele.rail.r, tele.rail.g, tele.rail.b, 0.97 * vis);
    // Danger zone filling outward with the wind-up.
    const fill = radius * 2 * (0.25 + 0.75 * p);
    this.disc.push(x, y, Z, 0, fill, fill, tele.band.r, tele.band.g, tele.band.b, 0.14 * vis);
    // Inner pulse rings racing to the edge.
    const pulse = (this.clock * 1.8) % 1;
    const ps = size * (0.2 + 0.8 * pulse);
    this.ring.push(x, y, Z, 0, ps, ps, tele.fill.r, tele.fill.g, tele.fill.b, 0.6 * (1 - pulse) * vis);
    // Outward chevrons around the rim.
    const spokes = 12;
    const push = ((this.clock * 1.6) % 1) * 0.9;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2 + 0.13;
      const r = radius + 0.7 + push;
      this.chevron.push(x + Math.cos(a) * r, y + Math.sin(a) * r, Z, a, 1.1, 1.5, tele.chevron.r, tele.chevron.g, tele.chevron.b, 0.9 * vis);
    }
    const gk = 0.5 * vis;
    this.rings.push(x, y, Z, 0, (radius * 2) / 0.78, (radius * 2) / 0.78, tele.glow.r * gk, tele.glow.g * gk, tele.glow.b * gk);
  }

  /** Bolt in flight: dark rim, violet (or red) body, hot centre and a long motion streak. */
  public drawBolt(id: number, x: number, y: number, vx: number, vy: number, pal: WebPalette): void {
    const d = this.dots;
    const speed = Math.sqrt(vx * vx + vy * vy);
    const ang = speed > 0.01 ? Math.atan2(vy, vx) : -Math.PI * 0.5;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);

    const trail = this.trails.get(id);
    if (trail && trail.count > 1) {
      // Additive glow streak along the real path.
      let prevX = x;
      let prevY = y;
      for (let i = 0; i < trail.count; i++) {
        const idx = (trail.head - 1 - i + TRAIL_SAMPLES) % TRAIL_SAMPLES;
        const sx = trail.xs[idx];
        const sy = trail.ys[idx];
        const t = (i + 1) / TRAIL_SAMPLES;
        const k = 1.35 * (1 - t) * (1 - t);
        const w = 1.7 * (1 - t) + 0.2;
        const r = pal.trailHead.r + (pal.trailTail.r - pal.trailHead.r) * t;
        const g = pal.trailHead.g + (pal.trailTail.g - pal.trailHead.g) * t;
        const b = pal.trailHead.b + (pal.trailTail.b - pal.trailHead.b) * t;
        d.pushSegment(prevX, prevY, sx, sy, Z + 0.05, w, r * k, g * k, b * k);
        prevX = sx;
        prevY = sy;
      }
      // Solid tapered streak (three sections) so the motion reads on any background.
      const n = trail.count;
      let px = x;
      let py = y;
      for (let sct = 1; sct <= 3; sct++) {
        const i = Math.min(n - 1, Math.round((n - 1) * (sct / 3)));
        const idx = (trail.head - 1 - i + TRAIL_SAMPLES) % TRAIL_SAMPLES;
        const sx = trail.xs[idx];
        const sy = trail.ys[idx];
        const w = 0.95 - sct * 0.22;
        const a = 0.95 - sct * 0.24;
        this.barBack.pushSegment(px, py, sx, sy, Z_BACK, w + 0.4, INK.r, INK.g, INK.b, a * 0.45);
        this.bar.pushSegment(px, py, sx, sy, Z, w, pal.streak.r, pal.streak.g, pal.streak.b, a);
        px = sx;
        py = sy;
      }
    }

    this.discBack.push(x, y, Z_BACK, ang, 3.7, 2.6, INK.r, INK.g, INK.b, 0.5);
    d.push(x, y, Z, 0, 6.6, 6.6, pal.halo.r * 0.85, pal.halo.g * 0.85, pal.halo.b * 0.85);
    const stretch = Math.min(1.2, speed * 0.05);
    this.disc.push(x, y, Z, ang, 2.9 + stretch, 2.0, pal.body.r, pal.body.g, pal.body.b, 1);
    this.disc.push(x + ux * 0.35, y + uy * 0.35, Z, ang, 1.5 + stretch * 0.4, 0.95, pal.centre.r, pal.centre.g, pal.centre.b, 1);
  }

  /**
   * Bolt stuck on a wall or bug: a lingering silk web splat (flash on landing, then a steady
   * violet web for as long as it stays stuck). `wallSide` pulls wall splats into the shaft.
   */
  public drawSplat(x: number, y: number, age: number, seed: number, wallSide: number, pal: WebPalette): void {
    const flash = Math.max(0, 1 - age * 3.2);
    const pop = age < 0.12 ? 0.55 + 0.45 * (age / 0.12) : 1;
    const size = 4.8 * pop * (1 + 0.22 * flash);
    const cx = x - wallSide * 0.75;
    const rot = seed * 2.39996;
    this.discBack.push(cx, y, Z_BACK, 0, size * 0.8, size * 0.8, INK.r, INK.g, INK.b, 0.32);
    const hk = 0.32 + flash * 1.1;
    this.dots.push(cx, y, Z, 0, size * 1.35, size * 1.35, pal.halo.r * hk, pal.halo.g * hk, pal.halo.b * hk);
    const bk = 1 + flash * 0.8;
    this.web.push(cx, y, Z, rot, size, size, pal.body.r * bk, pal.body.g * bk, pal.body.b * bk, 0.95);
  }

  /** Transient splats + fired-lane afterglows. Call once per frame inside begin/end. */
  public drawTransients(): void {
    this.drawAfterglows();
    for (let i = 0; i < this.decals.length; i++) {
      const dcl = this.decals[i];
      if (!dcl.active) continue;
      const age = this.clock - dcl.t0;
      if (age >= DECAL_LIFE || age < 0) {
        dcl.active = false;
        continue;
      }
      const pop = age < 0.1 ? 0.4 + 0.6 * (age / 0.1) : 1;
      const k = 1 - age / DECAL_LIFE;
      const alpha = 1 - (1 - k) * (1 - k);
      const size = 4.4 * dcl.scale * pop;
      const flash = Math.max(0, 1 - age * 4);
      const hk = 0.25 * alpha + flash * 1.2;
      this.dots.push(dcl.x, dcl.y, Z, 0, size * 1.4, size * 1.4, dcl.pal.halo.r * hk, dcl.pal.halo.g * hk, dcl.pal.halo.b * hk);
      this.web.push(dcl.x, dcl.y, Z, dcl.rot, size, size, dcl.pal.body.r, dcl.pal.body.g, dcl.pal.body.b, 0.9 * alpha);
    }
  }

  /**
   * Web cocoon around a trapped larva: crossing violet silk strands that loosen and drop away
   * as the escape progresses, with a flash on every struggle input.
   */
  public drawCocoon(x: number, y: number, mass: number, progress: number, flash: number): void {
    const d = this.dots;
    const z = -0.5;
    const strands = Math.max(1, Math.ceil((1 - progress) * (4 + Math.min(3, mass))));
    const radius = 1.15 + Math.min(1.5, (mass - 1) * 0.4);
    const k = 0.75 + flash * 1.4 + 0.15 * Math.sin(this.clock * 6);
    const v = PALETTE_VENOM.trailHead;
    for (let i = 0; i < strands; i++) {
      const ang = i * (Math.PI / strands) + this.clock * 0.6 * (i % 2 === 0 ? 1 : -1);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const off = ((i % 3) - 1) * 0.28;
      d.pushSegment(
        x - ca * radius - sa * off,
        y - sa * radius + ca * off,
        x + ca * radius - sa * off,
        y + sa * radius + ca * off,
        z,
        0.22,
        v.r * k,
        v.g * k,
        v.b * k
      );
    }
    const halo = 3.4 + radius;
    const h = PALETTE_VENOM.halo;
    d.push(x, y, z + 0.05, 0, halo, halo, h.r * 0.6 * k, h.g * 0.6 * k, h.b * 0.6 * k);
    const ringSize = ((radius + 0.35) * 2) / 0.78;
    this.rings.push(x, y, z, 0, ringSize, ringSize, v.r * 0.6 * k, v.g * 0.6 * k, v.b * 0.6 * k);
  }

  public dispose(): void {
    this.dots.dispose();
    this.rings.dispose();
    this.barBack.dispose();
    this.discBack.dispose();
    this.reticleBack.dispose();
    this.ringBack.dispose();
    this.web.dispose();
    this.ring.dispose();
    this.bar.dispose();
    this.chevron.dispose();
    this.disc.dispose();
    this.reticle.dispose();
    this.trails.clear();
  }
}
