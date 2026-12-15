import * as BABYLON from "@babylonjs/core";
import { GlowSpriteBatch } from "./GlowSpriteBatch";
import { TelegraphInkBatch } from "../combat/TelegraphInkBatch";
import { ARENA_CONFIG, WEAVER_AI_TUNING } from "../../core/engine/ArenaConfig";
import { WEAVER_TELEGRAPH } from "../weaver/WeaverTelegraphTuning";

/**
 * Visual layer for Weaver attacks and web shots. Purely visual: it never touches gameplay
 * state. Driven by ProjectileSystem, which samples trails in sim time (update) and draws each
 * frame (render).
 *
 * Attack telegraphs (only while a wind-up is live, plus a short fade after a volley release).
 * Each attack has its own shape so they can be told apart from one still:
 *  - VOLLEY: one aim lane per bolt that starts at the spinneret and ENDS in an arrowhead at
 *    the target ring around the larva (incoming, never a launch preview). Thin bright rails,
 *    notched chevrons marching toward the larva (the tether shows through their open tips).
 *    Acid lime normally, red-orange in berserk.
 *  - STRIKE: a wide red-orange dash corridor with dashed edges and big chevrons along the
 *    Weaver's real dash path, corner brackets on the locked target and claw glints on the
 *    Weaver's front legs, all ramping with the prep.
 *  - SHOCKWAVE: the blast radius outlined, an outlined danger ring expanding to it with the
 *    wind-up, and outward chevrons on the rim.
 *
 * Hero readability: the target ring is a thin translucent hairline AROUND the larva with a
 * clear gap (dimmer than the larva), plus four small ticks that flash only in the final lock.
 * A "hero guard" circle around the larva clips every lane, corridor, chevron and glint, so
 * nothing opaque or glowing from a telegraph is ever drawn on top of it.
 *
 * Web shots: venom-violet (or red, damaging) bolts with a dark rim, hot centre and a long
 * motion streak; web splat decals where they land (walls, bugs, the larva).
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
  /** Target ring / brackets around the larva: kept below the larva's white (no bloom). */
  mark: FxColor;
  /** Small final-lock tick flash (the only bright element near the larva, and never on it). */
  lock: FxColor;
}

/** Normal volley wind-up: acid lime (matches the Weaver's #dffe00 flare). */
export const TELEGRAPH_ACID: TelegraphPalette = {
  rail: { r: 1.25, g: 1.8, b: 0.06 },
  band: { r: 0.3, g: 0.5, b: 0.0 },
  fill: { r: 0.5, g: 0.75, b: 0.02 },
  chevron: { r: 1.05, g: 1.5, b: 0.12 },
  glow: { r: 0.45, g: 0.65, b: 0.0 },
  mark: { r: 0.56, g: 0.8, b: 0.06 },
  lock: { r: 1.5, g: 1.9, b: 0.45 }
};

/** Berserk volley wind-up: hot red-orange (#ff3b1f). */
export const TELEGRAPH_BERSERK: TelegraphPalette = {
  rail: { r: 2.9, g: 0.62, b: 0.12 },
  band: { r: 0.55, g: 0.05, b: 0.01 },
  fill: { r: 0.85, g: 0.14, b: 0.03 },
  chevron: { r: 2.4, g: 0.75, b: 0.16 },
  glow: { r: 1.0, g: 0.12, b: 0.02 },
  mark: { r: 0.95, g: 0.34, b: 0.14 },
  lock: { r: 2.3, g: 1.15, b: 0.5 }
};

/** Body-dash STRIKE and SHOCKWAVE: hot danger orange in every phase. */
export const TELEGRAPH_STRIKE: TelegraphPalette = {
  rail: { r: 2.75, g: 0.95, b: 0.16 },
  band: { r: 0.6, g: 0.1, b: 0.01 },
  fill: { r: 1.0, g: 0.24, b: 0.03 },
  chevron: { r: 2.6, g: 1.0, b: 0.2 },
  glow: { r: 1.1, g: 0.3, b: 0.04 },
  mark: { r: 1.05, g: 0.46, b: 0.12 },
  lock: { r: 2.6, g: 1.5, b: 0.6 }
};

/** Dark violet-black ink used for outlines and backing. */
const INK = { r: 0.012, g: 0.0, b: 0.03 };

const TRAIL_SAMPLES = 28;
const SPARKLES = 8;
const Z = -0.4;
const Z_BACK = -0.38;
/**
 * Attack telegraphs ("under" ink) sit just behind the gameplay plane and are depth-tested, so
 * the tether strand (and any actor) in front of them always stays on top of a lane.
 */
const ZU = 0.3;
const ZU_BACK = 0.32;
const WALL_X = ARENA_CONFIG.HORIZONTAL.PLAY_AREA_HALF_WIDTH - 0.05;
const LANE_MIN_Y = ARENA_CONFIG.PROJECTILE.OFFSCREEN_MIN_Y;
const LANE_MAX_Y = ARENA_CONFIG.PROJECTILE.OFFSCREEN_MAX_Y;
/** Lanes stop this far short of a wall so their arrowhead never clips into it. */
const WALL_PAD = 0.35;
/** Volley lane half-width: the bolt's collision radius (0.9) plus a hair. */
const VOLLEY_HALF_WIDTH = 1.0;
const RAIL_WIDTH = 0.32;
const OUTLINE_WIDTH = 0.66;
/**
 * Lane geometry: start at the charge orb's edge. A lane clamped by a wall to less than
 * MIN_LANE_LEN is not drawn at all (never a stub); an unclamped aimed lane at close range
 * shrinks to just its arrowhead (down to MIN_ARROW_LEN).
 */
const LANE_START = 1.35;
const MIN_LANE_LEN = 3.0;
const MIN_ARROW_LEN = 0.8;
const SHORT_ARROW_LEN = 2.6;
/** Fan side lanes (berserk) run at least this far: their bolts fly past the larva, not at it. */
const SIDE_LANE_MIN_LEN = 8.5;
const HEAD_LEN = 1.55;
const HEAD_FLARE = 0.55;
/** Arrow tips stop this far outside the target ring. */
const RING_GAP = 0.3;
/** Band fills leave this much (either side of the centre line) clear for the tether. */
const CENTRE_CLEAR = 0.32;
const CHEVRON_SPACING = 2.2;
const CHEVRON_SPEED = 7.5;
/** Target ring radius: closes from R0 to R1 over the wind-up (larva half-height is ~1.3 m). */
const RETICLE_R0 = 3.4;
const RETICLE_R1 = 2.35;
const HAIRLINE_R = 0.94;
const RING_TEX_R = 0.92;
/** Telegraph ink and glow never overlap this circle around the larva. */
export const HERO_GUARD_RADIUS = 1.65;
/** Strike: corridor half-width (the Weaver's body), start past its body, reach of the dash. */
const STRIKE_HALF_WIDTH = 2.3;
const STRIKE_START = 4.0;
const STRIKE_REACH = WEAVER_AI_TUNING.DASH.SPEED_NORMAL * WEAVER_AI_TUNING.DASH.THRUST_TIME + 1.5;
const STRIKE_DASH = 1.25;
const STRIKE_GAP = 0.7;
const MAX_DECALS = 14;
const DECAL_LIFE = 1.15;
const MAX_AFTERGLOWS = 6;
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

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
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

/** Target-ring radius for a wind-up progress (closes in as the aim locks). */
function reticleRadius(p: number): number {
  const q = clamp01(p);
  const ease = 1 - (1 - q) * (1 - q);
  return RETICLE_R0 - (RETICLE_R0 - RETICLE_R1) * ease;
}

export class ProjectileTelegraphFx {
  // Additive glow (halo, trails, motes, glints).
  private readonly dots: GlowSpriteBatch;
  private readonly rings: GlowSpriteBatch;
  // Overlay ink (bolts, splats, charge orb), drawn before the glows: dark backing.
  private readonly barBack: TelegraphInkBatch;
  private readonly discBack: TelegraphInkBatch;
  // Overlay ink, drawn after the glows, bottom to top.
  private readonly web: TelegraphInkBatch;
  private readonly ring: TelegraphInkBatch;
  private readonly bar: TelegraphInkBatch;
  private readonly disc: TelegraphInkBatch;
  // Telegraph ink (lanes, corridor, rings, brackets): depth-tested, behind the tether strand.
  private readonly uBarBack: TelegraphInkBatch;
  private readonly uRingBack: TelegraphInkBatch;
  private readonly uNotchBack: TelegraphInkBatch;
  private readonly uRing: TelegraphInkBatch;
  private readonly uHairline: TelegraphInkBatch;
  private readonly uBar: TelegraphInkBatch;
  private readonly uChevron: TelegraphInkBatch;
  private readonly uNotch: TelegraphInkBatch;
  private readonly overlayBatches: TelegraphInkBatch[];
  private readonly underBatches: TelegraphInkBatch[];

  private readonly trails = new Map<number, BoltTrail>();
  private readonly decals: ImpactDecal[] = [];
  private nextDecal = 0;
  private readonly afterglows: LaneAfterglow[] = [];
  private nextAfterglow = 0;
  private clock = 0;

  // Hero guard (larva position this frame); radius 0 disables it.
  private guardX = 0;
  private guardY = 0;
  private guardR = 0;

  constructor(scene: BABYLON.Scene) {
    this.uBarBack = new TelegraphInkBatch("teleInkLaneBack", scene, 384, "bar", -4, true);
    this.uRingBack = new TelegraphInkBatch("teleInkLaneRingBack", scene, 16, "ring", -4, true);
    this.uNotchBack = new TelegraphInkBatch("teleInkLaneNotchBack", scene, 48, "notch", -4, true);
    this.barBack = new TelegraphInkBatch("teleInkBarBack", scene, 160, "bar", -3);
    this.discBack = new TelegraphInkBatch("teleInkDiscBack", scene, 64, "disc", -3);

    this.dots = new GlowSpriteBatch("webFxDots", scene, 1024, "dot", true);
    this.rings = new GlowSpriteBatch("webFxRings", scene, 48, "ring", true);

    this.uRing = new TelegraphInkBatch("teleInkLaneRing", scene, 16, "ring", -2, true);
    this.uHairline = new TelegraphInkBatch("teleInkLaneHairline", scene, 8, "hairline", -2, true);
    this.uBar = new TelegraphInkBatch("teleInkLaneBar", scene, 640, "bar", -1, true);
    this.uChevron = new TelegraphInkBatch("teleInkLaneChevron", scene, 32, "chevron", -1, true);
    this.uNotch = new TelegraphInkBatch("teleInkLaneNotch", scene, 192, "notch", -1, true);
    this.web = new TelegraphInkBatch("teleInkWeb", scene, 48, "web", 1);
    this.ring = new TelegraphInkBatch("teleInkRing", scene, 16, "ring", 2);
    this.bar = new TelegraphInkBatch("teleInkBar", scene, 256, "bar", 3);
    this.disc = new TelegraphInkBatch("teleInkDisc", scene, 96, "disc", 5);

    this.overlayBatches = [this.barBack, this.discBack, this.web, this.ring, this.bar, this.disc];
    this.underBatches = [
      this.uBarBack,
      this.uRingBack,
      this.uNotchBack,
      this.uRing,
      this.uHairline,
      this.uBar,
      this.uChevron,
      this.uNotch
    ];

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

  private clearBatches(): void {
    this.dots.clear();
    this.rings.clear();
    for (let i = 0; i < this.overlayBatches.length; i++) this.overlayBatches[i].clear();
    for (let i = 0; i < this.underBatches.length; i++) this.underBatches[i].clear();
  }

  /**
   * Match decided (PLAYER_DIED / WEAVER_DIED): drop every telegraph remnant at once (lane
   * afterglows and whatever was drawn last frame). Bolts and splats redraw next frame.
   */
  public clearTelegraphs(): void {
    for (let i = 0; i < this.afterglows.length; i++) this.afterglows[i].active = false;
    this.clearBatches();
  }

  public resetAll(): void {
    for (const t of this.trails.values()) t.count = 0;
    for (let i = 0; i < this.decals.length; i++) this.decals[i].active = false;
    for (let i = 0; i < this.afterglows.length; i++) this.afterglows[i].active = false;
    this.clearBatches();
  }

  /** Larva position for this frame: telegraph ink and glow keep out of this circle. */
  public setHeroGuard(x: number, y: number, radius: number): void {
    this.guardX = x;
    this.guardY = y;
    this.guardR = Math.max(0, radius);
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
    for (let i = 0; i < this.overlayBatches.length; i++) this.overlayBatches[i].begin();
    for (let i = 0; i < this.underBatches.length; i++) this.underBatches[i].begin();
  }

  public end(): void {
    this.dots.end();
    this.rings.end();
    for (let i = 0; i < this.overlayBatches.length; i++) this.overlayBatches[i].end();
    for (let i = 0; i < this.underBatches.length; i++) this.underBatches[i].end();
  }

  // ── Hero guard helpers ───────────────────────────────────────────────────

  /** True when a sprite of the given radius centred at (x, y) would touch the larva. */
  private guarded(x: number, y: number, r: number): boolean {
    if (this.guardR <= 0) return false;
    const dx = x - this.guardX;
    const dy = y - this.guardY;
    const rr = this.guardR + r;
    return dx * dx + dy * dy < rr * rr;
  }

  /** A bar segment with the part that would cross the hero guard cut out. */
  private segment(
    batch: TelegraphInkBatch,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    z: number,
    width: number,
    r: number,
    g: number,
    b: number,
    a: number
  ): void {
    if (a <= 0.004) return;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1e-4) return;
    if (this.guardR <= 0) {
      batch.pushSegment(ax, ay, bx, by, z, width, r, g, b, a);
      return;
    }
    const ux = dx / len;
    const uy = dy / len;
    const cx = this.guardX - ax;
    const cy = this.guardY - ay;
    const along = cx * ux + cy * uy;
    const perp = Math.abs(cx * uy - cy * ux);
    const reach = this.guardR + width * 0.5;
    if (perp >= reach) {
      batch.pushSegment(ax, ay, bx, by, z, width, r, g, b, a);
      return;
    }
    const half = Math.sqrt(reach * reach - perp * perp);
    const s0 = along - half;
    const s1 = along + half;
    if (s1 <= 0 || s0 >= len) {
      batch.pushSegment(ax, ay, bx, by, z, width, r, g, b, a);
      return;
    }
    if (s0 > 0.05) batch.pushSegment(ax, ay, ax + ux * s0, ay + uy * s0, z, width, r, g, b, a);
    if (s1 < len - 0.05) batch.pushSegment(ax + ux * s1, ay + uy * s1, bx, by, z, width, r, g, b, a);
  }

  /**
   * A filled strip of half-width `halfW` along a->b, split in two with the centre line left
   * clear (CENTRE_CLEAR either side) so the tether strand running down a lane is never tinted.
   */
  private strip(
    batch: TelegraphInkBatch,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    nx: number,
    ny: number,
    halfW: number,
    z: number,
    r: number,
    g: number,
    b: number,
    a: number
  ): void {
    const w = halfW - CENTRE_CLEAR;
    if (w <= 0.02) return;
    const mid = (halfW + CENTRE_CLEAR) * 0.5;
    for (let side = -1; side <= 1; side += 2) {
      const ox = nx * mid * side;
      const oy = ny * mid * side;
      this.segment(batch, ax + ox, ay + oy, bx + ox, by + oy, z, w, r, g, b, a);
    }
  }

  // ── Volley ───────────────────────────────────────────────────────────────

  /**
   * One incoming aim lane: from the spinneret to `endDist` (the target ring), ending in an
   * arrowhead that points at the larva. Clamped cleanly at a wall (the arrowhead moves to the
   * clamp point); a lane too short to read is skipped entirely, never drawn as a stub.
   */
  private drawLane(
    ox: number,
    oy: number,
    angle: number,
    endDist: number,
    progress: number,
    fade: number,
    halfW: number,
    tele: TelegraphPalette
  ): void {
    if (fade <= 0.01) return;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const reach = Math.min(endDist, wallDistance(ox, ux) - WALL_PAD, boundDistance(oy, uy));
    const start = LANE_START;
    const avail = reach - start;
    const clamped = reach < endDist - 0.01;
    if (avail < (clamped ? MIN_LANE_LEN : MIN_ARROW_LEN)) return;
    // Close range: the whole lane is one arrowhead from the orb to the target ring.
    const headLen = avail < SHORT_ARROW_LEN ? avail : Math.min(HEAD_LEN, avail * 0.4);
    const shaftEnd = reach - headLen;
    const hasShaft = shaftEnd - start > 0.1;
    const p = clamp01(progress);
    const fillEnd = start + (shaftEnd - start) * p;
    const nx = -uy;
    const ny = ux;

    const ax = ox + ux * start;
    const ay = oy + uy * start;
    const bx = ox + ux * shaftEnd;
    const by = oy + uy * shaftEnd;
    if (hasShaft) this.drawLaneShaft(ax, ay, bx, by, ux, uy, fillEnd - start, halfW, fade, tele);
    this.drawLaneHead(bx, by, ox + ux * reach, oy + uy * reach, ux, uy, halfW, hasShaft, fade, tele);
    if (!hasShaft) return;

    // Charge front: a cross-bar (open in the middle for the tether) racing toward the larva.
    if (p > 0.02 && p < 0.995 && fillEnd < shaftEnd - 0.2) {
      const fx = ox + ux * fillEnd;
      const fy = oy + uy * fillEnd;
      for (let side = -1; side <= 1; side += 2) {
        const ix = fx + nx * 0.3 * side;
        const iy = fy + ny * 0.3 * side;
        const ox2 = fx + nx * (halfW + 0.25) * side;
        const oy2 = fy + ny * (halfW + 0.25) * side;
        this.segment(this.uBarBack, ix, iy, ox2, oy2, ZU_BACK, 0.62, INK.r, INK.g, INK.b, 0.5 * fade);
        this.segment(this.uBar, ix, iy, ox2, oy2, ZU, 0.3, tele.rail.r, tele.rail.g, tele.rail.b, fade);
      }
    }

    // Notched chevrons marching toward the larva, brighter as they close in.
    const chevLen = halfW * 1.1;
    const chevW = halfW * 1.55;
    const phase = (this.clock * CHEVRON_SPEED) % CHEVRON_SPACING;
    const span = Math.max(0.01, shaftEnd - start);
    for (let s = start + 0.7 + phase; s < shaftEnd - 0.5; s += CHEVRON_SPACING) {
      const cx = ox + ux * s;
      const cy = oy + uy * s;
      if (this.guarded(cx, cy, chevW * 0.5)) continue;
      const near = (s - start) / span;
      const k = (0.4 + 0.5 * near) * fade;
      this.uNotch.push(cx, cy, ZU, angle, chevLen, chevW, tele.chevron.r, tele.chevron.g, tele.chevron.b, k);
    }
  }

  /** Lane shaft: faint band (the tether reads through it), progress fill, two outlined rails. */
  private drawLaneShaft(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    ux: number,
    uy: number,
    fillLen: number,
    halfW: number,
    fade: number,
    tele: TelegraphPalette
  ): void {
    const nx = -uy;
    const ny = ux;
    this.strip(this.uBar, ax, ay, bx, by, nx, ny, halfW, ZU, tele.band.r, tele.band.g, tele.band.b, 0.1 * fade);
    if (fillLen > 0.05) {
      const fx = ax + ux * fillLen;
      const fy = ay + uy * fillLen;
      this.strip(this.uBar, ax, ay, fx, fy, nx, ny, halfW * 0.85, ZU, tele.fill.r, tele.fill.g, tele.fill.b, 0.14 * fade);
    }
    for (let side = -1; side <= 1; side += 2) {
      const offX = nx * halfW * side;
      const offY = ny * halfW * side;
      this.segment(this.uBarBack, ax + offX, ay + offY, bx + offX, by + offY, ZU_BACK, OUTLINE_WIDTH, INK.r, INK.g, INK.b, 0.6 * fade);
      this.segment(this.uBar, ax + offX, ay + offY, bx + offX, by + offY, ZU, RAIL_WIDTH, tele.rail.r, tele.rail.g, tele.rail.b, 0.95 * fade);
    }
  }

  /**
   * Arrowhead from the shaft end (bx, by) to the tip: the rails flare out and converge on the
   * target, the tip left open so the tether shows through.
   */
  private drawLaneHead(
    bx: number,
    by: number,
    tipX: number,
    tipY: number,
    ux: number,
    uy: number,
    halfW: number,
    hasShaft: boolean,
    fade: number,
    tele: TelegraphPalette
  ): void {
    const nx = -uy;
    const ny = ux;
    // A shaftless close-range arrow keeps a dart-like proportion instead of a flat wedge.
    const hdx = tipX - bx;
    const hdy = tipY - by;
    const headLen = Math.sqrt(hdx * hdx + hdy * hdy);
    const flare = hasShaft ? halfW + HEAD_FLARE : Math.min(halfW + HEAD_FLARE, 0.55 + headLen * 0.6);
    for (let side = -1; side <= 1; side += 2) {
      const hx = bx + nx * flare * side;
      const hy = by + ny * flare * side;
      const ex = tipX + nx * 0.2 * side;
      const ey = tipY + ny * 0.2 * side;
      if (hasShaft) {
        // Rail end -> flare corner.
        const rx = bx + nx * halfW * side;
        const ry = by + ny * halfW * side;
        this.segment(this.uBarBack, rx, ry, hx, hy, ZU_BACK, OUTLINE_WIDTH, INK.r, INK.g, INK.b, 0.6 * fade);
        this.segment(this.uBar, rx, ry, hx, hy, ZU, RAIL_WIDTH, tele.rail.r, tele.rail.g, tele.rail.b, 0.95 * fade);
      }
      // Flare corner -> tip.
      this.segment(this.uBarBack, hx, hy, ex, ey, ZU_BACK, OUTLINE_WIDTH + 0.08, INK.r, INK.g, INK.b, 0.65 * fade);
      this.segment(this.uBar, hx, hy, ex, ey, ZU, RAIL_WIDTH + 0.06, tele.rail.r, tele.rail.g, tele.rail.b, fade);
    }
  }

  /**
   * Target ring around the larva: a thin translucent hairline with a clear gap, dimmer than
   * the larva, plus four short ticks outside it that rotate into place and flash only in the
   * final lock window. Nothing is drawn inside the ring.
   */
  private drawReticle(x: number, y: number, progress: number, fade: number, tele: TelegraphPalette): void {
    if (fade <= 0.01) return;
    const p = clamp01(progress);
    const ease = 1 - (1 - p) * (1 - p);
    const radius = reticleRadius(p);
    const lock = smoothstep(0.78, 0.92, p);
    const pulse = lock > 0 ? lock * (0.5 + 0.5 * Math.sin(this.clock * 30)) : 0;
    const c = tele.mark;

    const backSize = (radius * 2) / RING_TEX_R;
    this.uRingBack.push(x, y, ZU_BACK, 0, backSize * 1.02, backSize * 1.02, INK.r, INK.g, INK.b, 0.32 * fade);
    this.uRingBack.push(x, y, ZU_BACK, 0, backSize * 0.985, backSize * 0.985, INK.r, INK.g, INK.b, 0.32 * fade);
    const size = (radius * 2) / HAIRLINE_R;
    this.uHairline.push(x, y, ZU, 0, size, size, c.r, c.g, c.b, (0.5 + 0.15 * lock) * fade);

    // Bracket ticks outside the ring, swinging into the diagonals as the aim locks.
    const rot = Math.PI * 0.25 + (1 - ease) * 1.25;
    const inner = radius + 0.2;
    const outer = radius + 0.2 + 0.62 + 0.2 * (1 - ease);
    const tr = c.r + (tele.lock.r - c.r) * pulse;
    const tg = c.g + (tele.lock.g - c.g) * pulse;
    const tb = c.b + (tele.lock.b - c.b) * pulse;
    for (let i = 0; i < 4; i++) {
      const a = rot + i * Math.PI * 0.5;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x0 = x + ca * inner;
      const y0 = y + sa * inner;
      const x1 = x + ca * outer;
      const y1 = y + sa * outer;
      this.uBarBack.pushSegment(x0, y0, x1, y1, ZU_BACK, 0.42, INK.r, INK.g, INK.b, 0.5 * fade);
      this.uBar.pushSegment(x0, y0, x1, y1, ZU, 0.17, tr, tg, tb, (0.85 + 0.15 * lock) * fade);
    }
  }

  /**
   * Volley wind-up: a violet charge at the spinneret, one incoming aim lane per bolt ending at
   * the target ring (centre lane on the larva) and the target ring around the larva.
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
    const p = clamp01(progress);
    this.drawChargeOrb(ox, oy, p, web);

    const dx = tx - ox;
    const dy = ty - oy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.5) return;
    const base = Math.atan2(dy, dx);
    // Visible from the first frames; pulses in the final lock window.
    const fadeIn = smoothstep(0.0, 0.06, p);
    const urgency = p > 0.75 ? 0.82 + 0.18 * Math.sin(this.clock * 38) : 1;
    const fade = fadeIn * urgency;
    // The aimed lane ends at the target ring; fan side lanes (bolts that fly past the larva)
    // keep a readable length even at close range. The hero guard keeps them off the larva.
    const end = dist - reticleRadius(p) - RING_GAP;
    const sideEnd = Math.max(end, SIDE_LANE_MIN_LEN);
    const n = Math.max(1, fanCount);
    for (let i = 0; i < n; i++) {
      const off = i - (n - 1) * 0.5;
      const isCentre = Math.abs(off) < 0.01;
      this.drawLane(
        ox,
        oy,
        base + off * fanStep,
        isCentre ? end : sideEnd,
        p,
        isCentre ? fade : fade * 0.88,
        VOLLEY_HALF_WIDTH,
        tele
      );
    }
    this.drawReticle(tx, ty, p, fadeIn, tele);
  }

  private drawChargeOrb(ox: number, oy: number, p: number, web: WebPalette): void {
    const d = this.dots;
    const pulse = 0.5 + 0.5 * Math.sin(this.clock * (18 + p * 22));
    // Room between the spinneret and the larva: the charge glow never spills onto the hero.
    let room = Infinity;
    if (this.guardR > 0) {
      const gx = this.guardX - ox;
      const gy = this.guardY - oy;
      room = Math.max(0.9, Math.sqrt(gx * gx + gy * gy) - this.guardR);
    }

    // Violet charge swelling toward release.
    const haloSize = Math.min(3.6 + p * 3.2 + pulse * 0.6, room * 2);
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
      const mx = ox + Math.cos(a) * rad;
      const my = oy + Math.sin(a) * rad;
      if (this.guarded(mx, my, 0.3)) continue;
      d.push(
        mx,
        my,
        Z,
        a + Math.PI * 0.5,
        0.6,
        0.24,
        web.trailHead.r * k,
        web.trailHead.g * k,
        web.trailHead.b * k
      );
    }

    // Violet silk rings contracting onto the spinneret (violet, so they never read as a
    // second target ring; the telegraph hue belongs to the lanes and the ring on the larva).
    const rc = web.trailHead;
    for (let i = 0; i < 2; i++) {
      const ringPhase = (this.clock * 2.4 + i * 0.5) % 1;
      const r = 2.2 * (1 - ringPhase) + 0.95;
      if (r > room) continue;
      const size = (r * 2) / RING_TEX_R;
      const alpha = ringPhase * (0.25 + 0.4 * p);
      this.ring.push(ox, oy, Z, 0, size, size, rc.r, rc.g, rc.b, alpha);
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
      const end = g.targetDist - RETICLE_R1 - RING_GAP;
      const sideEnd = Math.max(end, SIDE_LANE_MIN_LEN);
      const n = Math.max(1, g.fanCount);
      for (let j = 0; j < n; j++) {
        const off = j - (n - 1) * 0.5;
        const isCentre = Math.abs(off) < 0.01;
        this.drawLane(g.ox, g.oy, g.angle + off * g.fanStep, isCentre ? end : sideEnd, 1, fade, halfW, g.tele);
      }
    }
  }

  // ── Strike ───────────────────────────────────────────────────────────────

  /**
   * Strike wind-up (body dash): a wide red-orange corridor along the real dash path (from the
   * Weaver through the locked target to where the dash ends or hits a wall), corner brackets
   * on the locked target and claw glints on the Weaver's front legs. Everything ramps with
   * the prep progress and pulses in the last quarter.
   */
  public drawStrikeTelegraph(wx: number, wy: number, tx: number, ty: number, progress: number): void {
    const p = clamp01(progress);
    // Held back for the first frames so the fling-impact moment stays clean.
    const vis = smoothstep(0.06, 0.22, p);
    if (vis <= 0) return;
    const tele = TELEGRAPH_STRIKE;
    const dx = tx - wx;
    const dy = ty - wy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const angle = dist > 0.5 ? Math.atan2(dy, dx) : -Math.PI * 0.5;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const urgency = p > 0.72 ? 0.8 + 0.2 * Math.sin(this.clock * 40) : 1;
    const fade = vis * urgency;

    const reach = Math.min(STRIKE_REACH, wallDistance(wx, ux) - WALL_PAD, boundDistance(wy, uy));
    if (reach - STRIKE_START >= MIN_LANE_LEN) {
      this.drawStrikeCorridor(wx, wy, ux, uy, angle, reach, p, fade, tele);
    }
    if (dist > 0.5) this.drawTargetBrackets(tx, ty, angle, p, vis, tele);
    this.drawClawGlints(wx, wy, ux, uy, p, vis, tele);
  }

  private drawStrikeCorridor(
    wx: number,
    wy: number,
    ux: number,
    uy: number,
    angle: number,
    reach: number,
    p: number,
    fade: number,
    tele: TelegraphPalette
  ): void {
    const halfW = STRIKE_HALF_WIDTH;
    const nx = -uy;
    const ny = ux;
    const start = STRIKE_START;
    const ax = wx + ux * start;
    const ay = wy + uy * start;
    const bx = wx + ux * reach;
    const by = wy + uy * reach;
    // The corridor fills from the Weaver toward the end of the dash as the prep completes.
    const fillEnd = start + (reach - start) * (0.15 + 0.85 * smoothstep(0.1, 0.95, p));
    const fx = wx + ux * fillEnd;
    const fy = wy + uy * fillEnd;

    this.strip(this.uBarBack, ax, ay, bx, by, nx, ny, halfW + 0.35, ZU_BACK, INK.r, INK.g, INK.b, 0.22 * fade);
    this.strip(this.uBar, ax, ay, bx, by, nx, ny, halfW, ZU, tele.band.r, tele.band.g, tele.band.b, 0.12 * fade);
    this.strip(this.uBar, ax, ay, fx, fy, nx, ny, halfW * 0.92, ZU, tele.fill.r, tele.fill.g, tele.fill.b, 0.17 * fade);

    // Dashed edges marching along the dash direction.
    const period = STRIKE_DASH + STRIKE_GAP;
    const phase = (this.clock * 6) % period;
    for (let side = -1; side <= 1; side += 2) {
      const offX = nx * halfW * side;
      const offY = ny * halfW * side;
      for (let s = start - period + phase; s < reach; s += period) {
        const s0 = Math.max(start, s);
        const s1 = Math.min(reach, s + STRIKE_DASH);
        if (s1 - s0 < 0.15) continue;
        const x0 = wx + ux * s0 + offX;
        const y0 = wy + uy * s0 + offY;
        const x1 = wx + ux * s1 + offX;
        const y1 = wy + uy * s1 + offY;
        const k = s0 < fillEnd ? 1 : 0.55;
        this.segment(this.uBarBack, x0, y0, x1, y1, ZU_BACK, 0.78, INK.r, INK.g, INK.b, 0.62 * fade);
        this.segment(this.uBar, x0, y0, x1, y1, ZU, 0.4, tele.rail.r, tele.rail.g, tele.rail.b, k * fade);
      }
    }

    // End cap: where the dash stops (its full reach, or the wall it slams into).
    for (let side = -1; side <= 1; side += 2) {
      const x0 = bx + nx * 0.35 * side;
      const y0 = by + ny * 0.35 * side;
      const x1 = bx + nx * (halfW + 0.45) * side;
      const y1 = by + ny * (halfW + 0.45) * side;
      this.segment(this.uBarBack, x0, y0, x1, y1, ZU_BACK, 0.85, INK.r, INK.g, INK.b, 0.6 * fade);
      this.segment(this.uBar, x0, y0, x1, y1, ZU, 0.45, tele.rail.r, tele.rail.g, tele.rail.b, fade);
    }

    // Big corridor-wide chevrons inside the filled part, pointing along the dash.
    const chevLen = halfW * 0.8;
    const chevW = halfW * 1.6;
    const spacing = 2.9;
    const cphase = (this.clock * 9) % spacing;
    for (let s = start + 1.1 + cphase; s < Math.min(fillEnd, reach - 0.9); s += spacing) {
      const cx = wx + ux * s;
      const cy = wy + uy * s;
      if (this.guarded(cx, cy, chevW * 0.45)) continue;
      this.uNotchBack.push(cx, cy, ZU_BACK, angle, chevLen * 1.18, chevW * 1.12, INK.r, INK.g, INK.b, 0.55 * fade);
      this.uNotch.push(cx, cy, ZU, angle, chevLen, chevW, tele.chevron.r, tele.chevron.g, tele.chevron.b, 0.9 * fade);
    }
  }

  /** Four corner brackets (square, aligned to the dash) closing in on the locked target. */
  private drawTargetBrackets(tx: number, ty: number, angle: number, p: number, vis: number, tele: TelegraphPalette): void {
    const ease = 1 - (1 - p) * (1 - p);
    const h = 3.7 - 0.95 * ease;
    const arm = 1.0;
    const lock = smoothstep(0.75, 0.92, p);
    const pulse = lock * (0.5 + 0.5 * Math.sin(this.clock * 30));
    const c = tele.mark;
    const r = c.r + (tele.lock.r - c.r) * pulse;
    const g = c.g + (tele.lock.g - c.g) * pulse;
    const b = c.b + (tele.lock.b - c.b) * pulse;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const nx = -uy;
    const ny = ux;
    for (let i = 0; i < 4; i++) {
      const su = i < 2 ? 1 : -1;
      const sn = i % 2 === 0 ? 1 : -1;
      const cx = tx + ux * h * su + nx * h * sn;
      const cy = ty + uy * h * su + ny * h * sn;
      const ex1 = cx - ux * arm * su;
      const ey1 = cy - uy * arm * su;
      const ex2 = cx - nx * arm * sn;
      const ey2 = cy - ny * arm * sn;
      this.segment(this.uBarBack, cx, cy, ex1, ey1, ZU_BACK, 0.6, INK.r, INK.g, INK.b, 0.6 * vis);
      this.segment(this.uBarBack, cx, cy, ex2, ey2, ZU_BACK, 0.6, INK.r, INK.g, INK.b, 0.6 * vis);
      this.segment(this.uBar, cx, cy, ex1, ey1, ZU, 0.26, r, g, b, 0.95 * vis);
      this.segment(this.uBar, cx, cy, ex2, ey2, ZU, 0.26, r, g, b, 0.95 * vis);
    }
  }

  /** Claw glints: sharp four-point flares on the Weaver's two front legs, toward the target. */
  private drawClawGlints(
    wx: number,
    wy: number,
    ux: number,
    uy: number,
    p: number,
    vis: number,
    tele: TelegraphPalette
  ): void {
    const ramp = smoothstep(0.05, 0.95, p);
    const nx = -uy;
    const ny = ux;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const gx = wx + ux * 2.7 + nx * 2.0 * side;
      const gy = wy + uy * 2.7 + ny * 2.0 * side;
      if (this.guarded(gx, gy, 1.2)) continue;
      const twinkle = 0.8 + 0.2 * Math.sin(this.clock * 23 + i * 2.1);
      const k = vis * (0.45 + 1.0 * ramp) * twinkle;
      const len = 1.6 + 3.6 * ramp;
      const rot = Math.PI * 0.25 + this.clock * 1.6 * side;
      const cr = 2.4 * k;
      const cg = 1.4 * k;
      const cb = 0.6 * k;
      this.dots.push(gx, gy, ZU, rot, len, 0.24, cr, cg, cb);
      this.dots.push(gx, gy, ZU, rot + Math.PI * 0.5, len * 0.7, 0.2, cr, cg, cb);
      const hs = 1.6 + 0.8 * ramp;
      this.dots.push(gx, gy, ZU, 0, hs, hs, tele.glow.r * k, tele.glow.g * k, tele.glow.b * k);
    }
  }

  // ── Shockwave ────────────────────────────────────────────────────────────

  /**
   * Shockwave wind-up: the blast radius outlined, an outlined danger ring expanding from the
   * Weaver to it as the wind-up completes, and outward chevrons on the rim.
   */
  public drawShockwaveTelegraph(x: number, y: number, radius: number, progress: number): void {
    const p = clamp01(progress);
    const vis = smoothstep(0.0, 0.08, p);
    if (vis <= 0) return;
    const tele = TELEGRAPH_STRIKE;
    const urgency = p > 0.75 ? 0.8 + 0.2 * Math.sin(this.clock * 36) : 1;

    // Blast radius: thin outlined boundary, firming up with the wind-up.
    const size = (radius * 2) / RING_TEX_R;
    this.uRingBack.push(x, y, ZU_BACK, 0, size * 1.02, size * 1.02, INK.r, INK.g, INK.b, 0.5 * vis);
    this.uRingBack.push(x, y, ZU_BACK, 0, size * 0.98, size * 0.98, INK.r, INK.g, INK.b, 0.5 * vis);
    const bk = 0.45 + 0.45 * p;
    this.uRing.push(x, y, ZU, 0, size, size, tele.rail.r * 0.8, tele.rail.g * 0.8, tele.rail.b * 0.8, bk * vis * urgency);

    // Expanding danger ring: from the Weaver's body out to the blast radius.
    const grow = 1 - (1 - p) * (1 - p) * (1 - p);
    const re = radius * (0.25 + 0.75 * grow);
    const es = (re * 2) / RING_TEX_R;
    this.uRingBack.push(x, y, ZU_BACK, 0, es * 1.035, es * 1.035, INK.r, INK.g, INK.b, 0.65 * vis);
    this.uRingBack.push(x, y, ZU_BACK, 0, es * 0.965, es * 0.965, INK.r, INK.g, INK.b, 0.65 * vis);
    this.uRing.push(x, y, ZU, 0, es, es, tele.rail.r, tele.rail.g, tele.rail.b, vis * urgency);
    this.uRing.push(x, y, ZU, 0, es * 1.012, es * 1.012, tele.rail.r, tele.rail.g, tele.rail.b, 0.8 * vis * urgency);
    const gk = 0.45 * vis;
    const gs = (re * 2) / 0.78;
    this.rings.push(x, y, ZU, 0, gs, gs, tele.glow.r * gk, tele.glow.g * gk, tele.glow.b * gk);

    // Outward chevrons around the rim.
    const spokes = 12;
    const push = ((this.clock * 1.6) % 1) * 0.9;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2 + 0.13;
      const r = radius + 0.7 + push;
      const cx = x + Math.cos(a) * r;
      const cy = y + Math.sin(a) * r;
      if (this.guarded(cx, cy, 0.8)) continue;
      this.uChevron.push(cx, cy, ZU, a, 1.1, 1.5, tele.chevron.r, tele.chevron.g, tele.chevron.b, 0.9 * vis);
    }
  }

  // ── Bolts, splats, cocoon ────────────────────────────────────────────────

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

  /** Splat opacity near the larva: webs never sit opaque on top of the hero. */
  private heroClearance(x: number, y: number, radius: number): number {
    if (this.guardR <= 0) return 1;
    const dx = x - this.guardX;
    const dy = y - this.guardY;
    const d = Math.sqrt(dx * dx + dy * dy);
    return 0.22 + 0.78 * smoothstep(this.guardR, this.guardR + radius, d);
  }

  /**
   * Bolt stuck on a wall or bug: a lingering silk web splat (flash on landing, then a steady
   * violet web for as long as it stays stuck). `offsetX` moves the splat off its anchor (into
   * the shaft for wall webs, out past the bug's edge for bug webs); `scale` shrinks it.
   */
  public drawSplat(
    x: number,
    y: number,
    age: number,
    seed: number,
    offsetX: number,
    scale: number,
    pal: WebPalette
  ): void {
    const flash = Math.max(0, 1 - age * 3.2);
    const pop = age < 0.12 ? 0.55 + 0.45 * (age / 0.12) : 1;
    const size = 4.8 * scale * pop * (1 + 0.22 * flash);
    const cx = x + offsetX;
    const rot = seed * 2.39996;
    const clear = this.heroClearance(cx, y, size * 0.5);
    this.discBack.push(cx, y, Z_BACK, 0, size * 0.8, size * 0.8, INK.r, INK.g, INK.b, 0.32 * clear);
    const hk = (0.32 + flash * 1.1) * clear;
    this.dots.push(cx, y, Z, 0, size * 1.35, size * 1.35, pal.halo.r * hk, pal.halo.g * hk, pal.halo.b * hk);
    const bk = 1 + flash * 0.8;
    this.web.push(cx, y, Z, rot, size, size, pal.body.r * bk, pal.body.g * bk, pal.body.b * bk, 0.95 * clear);
  }

  /** Transient splats + fired-lane afterglows. Call once per frame inside begin/end. */
  public drawTransients(drawLaneAfterglows: boolean): void {
    if (drawLaneAfterglows) this.drawAfterglows();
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
      const size = 4.4 * dcl.scale * pop;
      const alpha = (1 - (1 - k) * (1 - k)) * this.heroClearance(dcl.x, dcl.y, size * 0.5);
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
    // Soft halo kept low so the trapped larva still reads through its cocoon.
    const halo = 3.4 + radius;
    const h = PALETTE_VENOM.halo;
    d.push(x, y, z + 0.05, 0, halo, halo, h.r * 0.35 * k, h.g * 0.35 * k, h.b * 0.35 * k);
    const ringSize = ((radius + 0.35) * 2) / 0.78;
    this.rings.push(x, y, z, 0, ringSize, ringSize, v.r * 0.6 * k, v.g * 0.6 * k, v.b * 0.6 * k);
  }

  public dispose(): void {
    this.dots.dispose();
    this.rings.dispose();
    for (let i = 0; i < this.overlayBatches.length; i++) this.overlayBatches[i].dispose();
    for (let i = 0; i < this.underBatches.length; i++) this.underBatches[i].dispose();
    this.trails.clear();
  }
}
