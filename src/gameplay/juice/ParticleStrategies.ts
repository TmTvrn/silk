import * as BABYLON from "@babylonjs/core";
import { VISUAL_JUICE_CONFIG } from "../../core/engine/ArenaConfig";
import { vrand } from "./VisualRandom";

/**
 * Full description of one glow particle. Strategies fill a reusable spec object and hand it
 * to the emit context, which copies the values into its pooled particle storage.
 * Colours are linear and may exceed 1.0 (HDR bloom).
 */
export interface GlowParticleSpec {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  /** Sprite size (metres) at birth and at death. */
  size0: number;
  size1: number;
  /** Extra streak length per m/s of speed (0 = round spark). */
  stretch: number;
  /** Exponential velocity damping per second. */
  drag: number;
  /** Vertical acceleration (m/s^2). */
  gravity: number;
  r0: number;
  g0: number;
  b0: number;
  r1: number;
  g1: number;
  b1: number;
  /** "dot" glow spark or "shard" silk/chitin splinter. */
  shard: boolean;
  /** Angular velocity for shards (rad/s). */
  spin: number;
  /** Aspect ratio for shards (length / width). */
  aspect: number;
  /**
   * Fixed streak length (metres) at birth, shrinking to zero over the particle's life and
   * oriented along the launch velocity. Lets a near-static particle read as an impact line.
   */
  length?: number;
  /**
   * Draw depth-tested instead of as an overlay: actors in front (the larva, the Weaver's
   * carapace) occlude it, so a glow can backlight a silhouette instead of covering it.
   */
  depthTested?: boolean;
}

export interface IParticleEmitContext {
  /** Legacy simple emitter: a glowing spark that fades from `color`. */
  emitRawParticle(
    position: BABYLON.Vector3,
    velocity: BABYLON.Vector3,
    life: number,
    color: BABYLON.Color3
  ): void;
  /** Rich emitter: copies the spec into the particle pool. */
  emitGlow(spec: GlowParticleSpec): void;
  /** Expanding additive shock ring in the gameplay plane. */
  emitRing(
    x: number,
    y: number,
    z: number,
    radius0: number,
    radius1: number,
    life: number,
    r: number,
    g: number,
    b: number
  ): void;
}

export interface IParticleEmitterStrategy {
  emit(context: IParticleEmitContext, position: BABYLON.Vector3): void;
}

export function createGlowSpec(): GlowParticleSpec {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0.5,
    size0: 0.4,
    size1: 0.1,
    stretch: 0,
    drag: 3,
    gravity: 0,
    r0: 1,
    g0: 1,
    b0: 1,
    r1: 0,
    g1: 0,
    b1: 0,
    shard: false,
    spin: 0,
    aspect: 1
  };
}

/** Shared scratch spec: emit() calls are synchronous and never re-entrant. */
const SPEC = createGlowSpec();

function resetSpec(position: BABYLON.Vector3): GlowParticleSpec {
  SPEC.x = position.x;
  SPEC.y = position.y;
  SPEC.z = position.z - 0.6;
  SPEC.vx = 0;
  SPEC.vy = 0;
  SPEC.vz = 0;
  SPEC.stretch = 0;
  SPEC.drag = 3;
  SPEC.gravity = 0;
  SPEC.shard = false;
  SPEC.spin = 0;
  SPEC.aspect = 1;
  SPEC.length = 0;
  SPEC.depthTested = false;
  return SPEC;
}

function rand(min: number, max: number): number {
  return min + vrand() * (max - min);
}

function setColors(
  s: GlowParticleSpec,
  r0: number,
  g0: number,
  b0: number,
  r1: number,
  g1: number,
  b1: number
): void {
  s.r0 = r0;
  s.g0 = g0;
  s.b0 = b0;
  s.r1 = r1;
  s.g1 = g1;
  s.b1 = b1;
}

/** Radial burst of glowing streaks: shared by the hit-spark strategies. */
function emitStreakBurst(
  context: IParticleEmitContext,
  position: BABYLON.Vector3,
  count: number,
  speedMin: number,
  speedMax: number,
  lifeMin: number,
  lifeMax: number,
  hot: { r: number; g: number; b: number },
  cool: { r: number; g: number; b: number }
): void {
  for (let i = 0; i < count; i++) {
    const s = resetSpec(position);
    const a = vrand() * Math.PI * 2;
    const speed = rand(speedMin, speedMax);
    s.vx = Math.cos(a) * speed;
    s.vy = Math.sin(a) * speed + 2.0;
    s.x += Math.cos(a) * rand(0.1, 0.6);
    s.y += Math.sin(a) * rand(0.1, 0.6);
    s.life = rand(lifeMin, lifeMax);
    s.size0 = rand(0.24, 0.34);
    s.size1 = 0.06;
    s.stretch = 0.055;
    s.drag = 5.5;
    s.gravity = -14;
    setColors(s, hot.r, hot.g, hot.b, cool.r, cool.g, cool.b);
    context.emitGlow(s);
  }
}

export class PlayerSparkStrategy implements IParticleEmitterStrategy {
  constructor(private count?: number) {}

  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const count = this.count ?? VISUAL_JUICE_CONFIG.PARTICLES.BURST.PLAYER.COUNT;
    // Cyan-white streaks (the hero's own colour, never mistaken for a hazard) that are born
    // OUTSIDE the larva's body and race away, so the hit never paints a white blob over it.
    for (let i = 0; i < count + 6; i++) {
      const s = resetSpec(position);
      const a = vrand() * Math.PI * 2;
      const speed = rand(10, 24);
      const r0 = rand(1.0, 1.5);
      s.x += Math.cos(a) * r0;
      s.y += Math.sin(a) * r0;
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed + 1.5;
      s.life = rand(0.2, 0.42);
      s.size0 = rand(0.2, 0.3);
      s.size1 = 0.05;
      s.stretch = 0.05;
      s.drag = 5.5;
      s.gravity = -12;
      setColors(s, 1.5, 2.0, 2.4, 0.15, 0.55, 1.0);
      context.emitGlow(s);
    }
    context.emitRing(position.x, position.y, position.z - 0.6, 1.5, 4.2, 0.24, 1.0, 1.5, 1.9);
  }
}

export class WeaverSparkStrategy implements IParticleEmitterStrategy {
  constructor(private count?: number) {}

  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const count = this.count ?? VISUAL_JUICE_CONFIG.PARTICLES.BURST.WEAVER.COUNT;
    emitStreakBurst(
      context,
      position,
      count,
      10,
      26,
      0.25,
      0.55,
      { r: 2.4, g: 1.6, b: 0.9 },
      { r: 1.0, g: 0.05, b: 0.45 }
    );
  }
}

export class LandingDustStrategy implements IParticleEmitterStrategy {
  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const config = VISUAL_JUICE_CONFIG.PARTICLES.BURST.LANDING;
    for (let i = 0; i < config.COUNT; i++) {
      const s = resetSpec(position);
      s.vx = (vrand() - 0.5) * config.VELOCITY_X_MAX * 1.6;
      s.vy = vrand() * config.VELOCITY_Y_MAX * 1.5;
      s.life = rand(config.LIFE_MIN, config.LIFE_MAX);
      s.size0 = rand(0.35, 0.6);
      s.size1 = 0.9;
      s.drag = 4;
      s.gravity = -2;
      setColors(s, 0.55, 0.6, 0.35, 0.05, 0.08, 0.04);
      context.emitGlow(s);
    }
  }
}

export class WallSparksStrategy implements IParticleEmitterStrategy {
  constructor(private wallNormalX: number) {}

  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const config = VISUAL_JUICE_CONFIG.PARTICLES.BURST.WALL;
    for (let i = 0; i < config.COUNT; i++) {
      const s = resetSpec(position);
      s.vx = this.wallNormalX * rand(config.VELOCITY_X_MIN, config.VELOCITY_X_MAX) * 1.4;
      s.vy = (vrand() - 0.3) * config.VELOCITY_Y_MAX * 1.4;
      s.life = rand(config.LIFE_MIN, config.LIFE_MAX);
      s.size0 = 0.26;
      s.size1 = 0.05;
      s.stretch = 0.05;
      s.drag = 5;
      s.gravity = -16;
      setColors(s, 2.0, 1.5, 1.0, 0.9, 0.1, 0.4);
      context.emitGlow(s);
    }
  }
}

/**
 * Web-silk splat: a ring of white-violet silk threads and flecks.
 * Used whenever a web bolt bursts (wall, bug, player, deflection).
 */
export class WebSplatStrategy implements IParticleEmitterStrategy {
  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const config = VISUAL_JUICE_CONFIG.PARTICLES.BURST.PROJECTILE;
    const count = config.COUNT + 6;
    for (let i = 0; i < count; i++) {
      const s = resetSpec(position);
      const a = (i / count) * Math.PI * 2 + vrand() * 0.4;
      const speed = rand(6, 16);
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed;
      s.life = rand(0.3, 0.6);
      s.size0 = rand(0.26, 0.38);
      s.size1 = 0.05;
      s.stretch = 0.06;
      s.drag = 6;
      s.gravity = -6;
      setColors(s, 1.9, 1.8, 2.4, 0.45, 0.2, 0.9);
      context.emitGlow(s);
    }
    context.emitRing(position.x, position.y, position.z - 0.6, 0.5, 3.6, 0.3, 1.1, 1.0, 1.6);
  }
}

export class LaunchTrailStrategy implements IParticleEmitterStrategy {
  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const trail = VISUAL_JUICE_CONFIG.PARTICLES.BURST.TRAIL;
    const s = resetSpec(position);
    s.x += (vrand() - 0.5) * trail.OFFSET_X;
    s.y += (vrand() - 0.5) * trail.OFFSET_Y;
    s.vx = (vrand() - 0.5) * trail.VELOCITY_X_MAX * 2;
    s.vy = (vrand() - 0.5) * trail.VELOCITY_Y_MAX * 2;
    s.life = rand(trail.LIFE_MIN, trail.LIFE_MAX);
    s.size0 = rand(0.3, 0.45);
    s.size1 = 0.05;
    s.drag = 3;
    setColors(s, 1.8, 1.7, 1.2, 0.9, 0.15, 0.5);
    context.emitGlow(s);
  }
}

export class WallStickSparksStrategy implements IParticleEmitterStrategy {
  constructor(
    public wallNormalX: number,
    public tension: number,
    public dt: number
  ) {}

  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const baseChance = 0.15;
    const tensionBonus = this.tension * 0.85;
    const totalChance = Math.min(1.0, baseChance + tensionBonus);

    const ticks = Math.max(1, Math.round(this.dt * 60.0));
    for (let t = 0; t < ticks; t++) {
      if (vrand() < totalChance) {
        const speedMult = 1.0 + this.tension * 1.5;
        const s = resetSpec(position);
        s.vx = this.wallNormalX * rand(3.0, 8.0) * speedMult;
        s.vy = (vrand() - 0.2) * 4.0 * speedMult;
        s.life = rand(0.15, 0.4);
        s.size0 = 0.22 + this.tension * 0.1;
        s.size1 = 0.04;
        s.stretch = 0.05;
        s.drag = 4;
        s.gravity = -14;
        // Stage palette: silk-white slack, amber taut, magenta-red overload.
        if (this.tension >= 0.8) {
          setColors(s, 2.4, 0.6, 1.1, 1.0, 0.05, 0.3);
        } else if (this.tension >= 0.427) {
          setColors(s, 2.2, 1.3, 0.3, 0.9, 0.35, 0.02);
        } else {
          setColors(s, 1.5, 1.5, 1.7, 0.3, 0.3, 0.6);
        }
        context.emitGlow(s);
      }
    }
  }
}

export const PLAYER_SPARK_STRATEGY = new PlayerSparkStrategy();
export const WEAVER_SPARK_STRATEGY = new WeaverSparkStrategy();
export const LANDING_DUST_STRATEGY = new LandingDustStrategy();
export const WEB_SPLAT_STRATEGY = new WebSplatStrategy();
export const LAUNCH_TRAIL_STRATEGY = new LaunchTrailStrategy();

export class MuzzleFlashStrategy implements IParticleEmitterStrategy {
  constructor(
    private dirX: number,
    private dirY: number,
    private hot: { r: number; g: number; b: number } = { r: 2.0, g: 1.9, b: 2.6 }
  ) {}

  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const count = 16;
    for (let i = 0; i < count; i++) {
      const s = resetSpec(position);
      const angleOffset = (vrand() - 0.5) * 0.7;
      const speed = rand(14, 28);
      const cos = Math.cos(angleOffset);
      const sin = Math.sin(angleOffset);
      s.vx = (this.dirX * cos - this.dirY * sin) * speed;
      s.vy = (this.dirX * sin + this.dirY * cos) * speed;
      s.life = rand(0.14, 0.3);
      s.size0 = 0.3;
      s.size1 = 0.05;
      s.stretch = 0.05;
      s.drag = 6;
      setColors(s, this.hot.r, this.hot.g, this.hot.b, this.hot.r * 0.3, this.hot.g * 0.1, this.hot.b * 0.4);
      context.emitGlow(s);
    }
    // Bright flash at the spinneret.
    const f = resetSpec(position);
    f.life = 0.12;
    f.size0 = 3.2;
    f.size1 = 1.2;
    f.drag = 0;
    setColors(f, this.hot.r, this.hot.g, this.hot.b, 0, 0, 0);
    context.emitGlow(f);
  }
}

export class MaterializeImplosionStrategy implements IParticleEmitterStrategy {
  constructor(private color: BABYLON.Color3 = new BABYLON.Color3(1, 1, 1)) {}

  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const count = 24;
    const duration = 0.45;

    for (let i = 0; i < count; i++) {
      const theta = vrand() * 2.0 * Math.PI;
      const radius = 3.0 + vrand() * 1.5;
      const sx = Math.cos(theta) * radius;
      const sy = Math.sin(theta) * radius;

      const s = resetSpec(position);
      s.x += sx;
      s.y += sy;
      s.vx = -sx / duration;
      s.vy = -sy / duration;
      s.life = duration;
      s.size0 = 0.18;
      s.size1 = 0.34;
      s.stretch = 0.03;
      s.drag = 0;
      setColors(
        s,
        this.color.r * 0.6,
        this.color.g * 0.6,
        this.color.b * 0.6,
        this.color.r * 1.6,
        this.color.g * 1.6,
        this.color.b * 1.6
      );
      context.emitGlow(s);
    }
  }
}

/**
 * Stage-3 fling impact on the Weaver, built to read in the frozen hit-stop frame:
 *  - a SMALL, brief white-gold contact point set INTO the carapace (never on the larva), with
 *    a tight magenta glow under it and a backlit rim glow behind the body's edge;
 *  - a crisp impact star and a radial spray of spark streaks that are born already spread out
 *    (so the burst reads even while time stands still) and fly AWAY from the larva: along the
 *    carapace and back over the dark chitin, never into the cone where the larva rebounds;
 *  - torn silk shards and hot carapace chips in the same fan;
 *  - two thin shock rings that start outside the larva and frame the hit.
 */
export class FlingImpactStrategy implements IParticleEmitterStrategy {
  /** Outward carapace normal at the contact (Weaver -> larva). */
  public normalX = 0;
  public normalY = 1;
  /** Incoming fling direction (before the rebound). */
  public dirX = 0;
  public dirY = 1;
  public power = 1;
  /** Distance from the burst origin to the larva's centre, along the normal. */
  public larvaDistance = 2.2;

  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const p = Math.max(0.4, Math.min(1.4, this.power));
    const nx = this.normalX;
    const ny = this.normalY;
    const baseN = Math.atan2(ny, nx);
    const d = Math.max(0.8, this.larvaDistance);
    // The larva (half-length ~0.9) sits along the normal at distance d: keep a clear cone.
    const cone = Math.max(1.0, Math.min(1.4, Math.atan2(IMPACT_LARVA_CLEAR, d) + 0.5));
    const lx = position.x + nx * d;
    const ly = position.y + ny * d;
    // Grinder sparks skid along the carapace in the direction the larva was travelling.
    const tx = -ny;
    const ty = nx;
    const slide = this.dirX * tx + this.dirY * ty >= 0 ? 1 : -1;

    // 1. Contact point: small, brief, set into the carapace surface away from the larva.
    const under = resetSpec(position);
    under.z -= 0.25;
    under.x -= nx * 0.95;
    under.y -= ny * 0.95;
    under.life = 0.11;
    under.size0 = 2.5 * p;
    under.size1 = 1.2;
    under.drag = 0;
    setColors(under, 1.15, 0.2, 0.75, 0.3, 0.02, 0.2);
    context.emitGlow(under);

    const core = resetSpec(position);
    core.z -= 0.3;
    core.x -= nx * 0.45;
    core.y -= ny * 0.45;
    core.life = 0.07;
    core.size0 = 1.25 * p;
    core.size1 = 0.3;
    core.drag = 0;
    setColors(core, 2.6, 2.0, 1.15, 1.4, 0.3, 0.5);
    context.emitGlow(core);

    // 2. Backlit rim glow: depth-tested behind the carapace and pulled into the body, so it
    //    outlines the Weaver's edge without lighting up the space around the larva.
    const rim = resetSpec(position);
    rim.x -= nx * 1.4;
    rim.y -= ny * 1.4;
    rim.z = position.z + 1.9;
    rim.life = 0.26;
    rim.size0 = 5.5 * p;
    rim.size1 = 6.5 * p;
    rim.drag = 0;
    rim.depthTested = true;
    setColors(rim, 0.95, 0.25, 0.6, 0.3, 0.04, 0.22);
    context.emitGlow(rim);

    // 3. Impact star: crisp lines from the contact, along the carapace and back over it.
    for (let i = 0; i < 5; i++) {
      let rel: number;
      if (i < 2) rel = (i === 0 ? 1 : -1) * rand(1.45, 1.75);
      else rel = (i % 2 === 0 ? 1 : -1) * rand(2.0, 2.85);
      const a = baseN + rel;
      const len = rand(2.0, 3.6) * p;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const s = resetSpec(position);
      s.z -= 0.2;
      s.x += ca * len * 0.5;
      s.y += sa * len * 0.5;
      s.vx = ca * 0.6;
      s.vy = sa * 0.6;
      s.drag = 0;
      s.life = rand(0.1, 0.14);
      s.size0 = 0.24;
      s.size1 = 0.1;
      s.length = len;
      if (i % 2 === 0) setColors(s, 2.7, 1.5, 0.3, 1.3, 0.25, 0.02);
      else setColors(s, 2.4, 0.5, 1.8, 1.0, 0.05, 0.55);
      context.emitGlow(s);
    }

    // 4. Spark spray, pre-spread along each spark's heading so the frozen frame already shows
    //    a radial burst of streaks. Headings stay outside the larva's cone.
    const sprayCount = Math.round(28 * p);
    for (let i = 0; i < sprayCount; i++) {
      const side = vrand() < 0.65 ? slide : -slide;
      // Weighted toward the tangent (sparks skidding off the surface), some back over the body.
      const u = vrand();
      const rel = side * (cone + (Math.PI - 0.25 - cone) * u * u);
      const a = baseN + rel;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      let off = rand(0.3, 2.6);
      // Never born on top of the larva.
      for (let k = 0; k < 3; k++) {
        const ddx = position.x + ca * off - lx;
        const ddy = position.y + sa * off - ly;
        if (ddx * ddx + ddy * ddy >= IMPACT_LARVA_CLEAR * IMPACT_LARVA_CLEAR) break;
        off *= 0.5;
      }
      const s = resetSpec(position);
      s.x += ca * off;
      s.y += sa * off;
      const speed = rand(22, 46) * (0.8 + 0.2 * p);
      s.vx = ca * speed;
      s.vy = sa * speed;
      s.life = rand(0.24, 0.5);
      s.size0 = rand(0.22, 0.32);
      s.size1 = 0.06;
      s.length = rand(0.9, 2.0);
      s.stretch = 0.03;
      s.drag = 4.0;
      s.gravity = -15;
      const k = i % 5;
      if (k === 0) setColors(s, 2.7, 2.1, 1.1, 1.2, 0.3, 0.05);
      else if (k === 1 || k === 3) setColors(s, 2.7, 1.45, 0.25, 1.1, 0.18, 0.0);
      else setColors(s, 2.4, 0.45, 1.75, 0.8, 0.0, 0.42);
      context.emitGlow(s);
    }

    // 5. Torn silk shards from the cocoon and 6. hot carapace chips, in the same fan.
    const shardCount = Math.round(7 * p);
    const chipCount = Math.round(6 * p);
    for (let i = 0; i < shardCount + chipCount; i++) {
      const chip = i >= shardCount;
      const side = vrand() < 0.6 ? slide : -slide;
      const a = baseN + side * rand(cone + 0.1, chip ? 2.6 : 2.2);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const off = rand(0.7, 1.9);
      const s = resetSpec(position);
      s.x += ca * off;
      s.y += sa * off;
      const speed = chip ? rand(12, 24) : rand(10, 22);
      s.vx = ca * speed;
      s.vy = sa * speed + 2.5;
      s.life = chip ? rand(0.45, 0.8) : rand(0.55, 0.9);
      s.size0 = chip ? rand(0.4, 0.58) : rand(0.38, 0.6);
      s.size1 = 0.14;
      s.drag = chip ? 2.2 : 2.6;
      s.gravity = chip ? -24 : -22;
      s.shard = true;
      s.spin = (vrand() - 0.5) * (chip ? 24 : 20);
      s.aspect = chip ? 1.7 : 2.6;
      // Silk-violet, not hero-white: torn strands must not read as a second larva.
      if (chip) setColors(s, 2.4, 0.75, 0.2, 0.7, 0.06, 0.02);
      else setColors(s, 1.25, 0.95, 2.0, 0.45, 0.1, 0.75);
      context.emitGlow(s);
    }

    // 7. Thin shock rings that start outside the larva and frame the contact.
    const clearR = d + 1.35;
    context.emitRing(position.x, position.y, position.z - 0.7, clearR, clearR + 6.5 * p, 0.3, 1.7, 0.4, 1.25);
    context.emitRing(position.x, position.y, position.z - 0.75, clearR - 0.3, clearR + 3.2 * p, 0.2, 1.9, 1.15, 0.3);
  }
}

/** Radius around the larva's centre that impact particles are never born inside. */
const IMPACT_LARVA_CLEAR = 1.25;

/**
 * Stage-3 release at the wall: the overloaded silk that held the larva snaps back into the
 * stone (bright recoil threads retracting to their anchors), a hot magenta-amber spark kick, a
 * drifting dust puff off the wall and a flat shock ring. Sprays along and off the wall, never
 * down the launch line, so the larva leaves the burst cleanly.
 */
export class FlingLaunchBurstStrategy implements IParticleEmitterStrategy {
  /** Wall normal (into the shaft): -1 on the right wall, +1 on the left. */
  public wallNormalX = 1;
  /** Launch direction (unit). */
  public dirX = 0;
  public dirY = 1;

  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const wn = this.wallNormalX >= 0 ? 1 : -1;
    const launchA = Math.atan2(this.dirY, this.dirX);
    const normalA = wn > 0 ? 0 : Math.PI;

    // Kick flash on the wall where the larva tore free (small, brief).
    const f = resetSpec(position);
    f.z -= 0.2;
    f.x -= wn * 0.2;
    f.life = 0.09;
    f.size0 = 2.0;
    f.size1 = 0.5;
    f.drag = 0;
    setColors(f, 2.4, 1.1, 1.5, 0.9, 0.1, 0.5);
    context.emitGlow(f);

    // Recoil threads: silk strands anchored on the wall, snapping back into it. Each streak's
    // inner end stays on its anchor while the outer end races back (length -> 0, centre -> anchor).
    const threads = 8;
    for (let i = 0; i < threads; i++) {
      // Fan from straight up the wall, through the shaft, to straight down it.
      const spread = ((i + 0.5) / threads - 0.5) * 2.8 + (vrand() - 0.5) * 0.25;
      let a = normalA + spread;
      a = avoidAngle(a, launchA, 0.32);
      const len = rand(4.8, 7.6);
      const life = rand(0.26, 0.38);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ax = position.x + (vrand() - 0.5) * 0.15;
      const ay = position.y + (vrand() - 0.5) * 0.8;
      const s = resetSpec(position);
      s.x = ax + ca * len * 0.5;
      s.y = ay + sa * len * 0.5;
      s.z = position.z - 0.5;
      s.vx = -ca * (len * 0.5) / life;
      s.vy = -sa * (len * 0.5) / life;
      s.drag = 0;
      s.life = life;
      s.size0 = 0.24;
      s.size1 = 0.1;
      s.length = len;
      setColors(s, 2.3, 2.1, 3.0, 2.0, 0.35, 1.3);
      context.emitGlow(s);
    }

    // Spark kick off the wall (amber / overload magenta), along and away from the stone.
    for (let i = 0; i < 20; i++) {
      let a = normalA + (vrand() - 0.5) * 2.8;
      a = avoidAngle(a, launchA, 0.35);
      const speed = rand(14, 32);
      const s = resetSpec(position);
      s.x += Math.cos(a) * rand(0.1, 0.6);
      s.y += Math.sin(a) * rand(0.1, 0.6);
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed;
      s.life = rand(0.26, 0.46);
      s.size0 = rand(0.22, 0.3);
      s.size1 = 0.05;
      s.length = rand(0.6, 1.3);
      s.stretch = 0.04;
      s.drag = 5;
      s.gravity = -16;
      if (i % 2 === 0) setColors(s, 2.6, 1.3, 0.35, 1.0, 0.15, 0.02);
      else setColors(s, 2.4, 0.5, 1.5, 0.8, 0.02, 0.4);
      context.emitGlow(s);
    }

    // Dust puff: soft, dim motes rolling off the wall that linger after the larva is gone.
    for (let i = 0; i < 9; i++) {
      const a = normalA + (vrand() - 0.5) * 2.2;
      const speed = rand(2.5, 7);
      const s = resetSpec(position);
      s.x += wn * rand(0.1, 0.5);
      s.y += (vrand() - 0.5) * 1.2;
      s.z = position.z - 0.4;
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed - 0.5;
      s.life = rand(0.55, 0.9);
      s.size0 = rand(0.7, 1.0);
      s.size1 = rand(1.8, 2.6);
      s.drag = 3.2;
      s.gravity = -1.5;
      setColors(s, 0.6, 0.5, 0.75, 0.08, 0.06, 0.12);
      context.emitGlow(s);
    }

    context.emitRing(position.x, position.y, position.z - 0.6, 0.3, 3.4, 0.26, 2.0, 0.8, 1.7);
    context.emitRing(position.x, position.y, position.z - 0.65, 0.2, 1.9, 0.18, 2.2, 1.4, 0.4);
  }
}

/** Push an angle at least `halfWidth` away from `center` (keeps sprays off the launch line). */
function avoidAngle(angle: number, center: number, halfWidth: number): number {
  let d = angle - center;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  if (Math.abs(d) >= halfWidth) return angle;
  return center + (d >= 0 ? halfWidth : -halfWidth);
}

/**
 * A hazard dispersing when the Weaver dies: a tiny ember pop where it stood, over before the
 * shatter's slow motion could let it linger.
 */
export class HazardDisperseStrategy implements IParticleEmitterStrategy {
  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    for (let i = 0; i < 8; i++) {
      const a = vrand() * Math.PI * 2;
      const speed = rand(6, 14);
      const s = resetSpec(position);
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed;
      // Gone before the death cinematic's slow motion could make it linger as clutter.
      s.life = rand(0.035, 0.06);
      s.size0 = rand(0.22, 0.32);
      s.size1 = 0.05;
      s.stretch = 0.04;
      s.drag = 5;
      setColors(s, 1.6, 0.5, 0.15, 0.4, 0.04, 0.02);
      context.emitGlow(s);
    }
  }
}

/**
 * A health bug rupturing (or pinballing) into the Weaver: a distinct green-gold "restore"
 * burst on the carapace where it struck, so every chunk of boss damage has a visible cause.
 * A plus-shaped flare echoes the health bug's own icon; green-gold sparks, two rings and a
 * few hot chitin chips knocked off the Weaver complete it.
 */
export class HealthBugWeaverHitStrategy implements IParticleEmitterStrategy {
  /** Outward carapace normal at the contact (Weaver -> bug). */
  public normalX = 0;
  public normalY = -1;
  public power = 1;

  public emit(context: IParticleEmitContext, position: BABYLON.Vector3): void {
    const p = Math.max(0.6, Math.min(1.3, this.power));
    const nx = this.normalX;
    const ny = this.normalY;
    const baseN = Math.atan2(ny, nx);

    const core = resetSpec(position);
    core.z -= 0.3;
    core.life = 0.14;
    core.size0 = 2.6 * p;
    core.size1 = 0.9;
    core.drag = 0;
    setColors(core, 1.5, 2.6, 0.7, 0.4, 1.2, 0.15);
    context.emitGlow(core);

    // Plus-shaped flare (two crossed bars), the health bug's icon.
    for (let i = 0; i < 2; i++) {
      const s = resetSpec(position);
      s.z -= 0.35;
      s.vx = i === 0 ? 0.01 : 0;
      s.vy = i === 0 ? 0 : 0.01;
      s.drag = 0;
      s.life = 0.22;
      s.size0 = 0.42;
      s.size1 = 0.16;
      s.length = 3.4 * p;
      setColors(s, 1.9, 2.5, 0.5, 0.5, 1.3, 0.1);
      context.emitGlow(s);
    }

    // Green-gold spark spray, mostly out of the carapace along the contact normal.
    const sparkCount = Math.round(30 * p);
    for (let i = 0; i < sparkCount; i++) {
      const s = resetSpec(position);
      const a = i % 3 === 0 ? vrand() * Math.PI * 2 : baseN + (vrand() - 0.5) * 2.6;
      const speed = rand(10, 32);
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed + 2;
      s.x += Math.cos(a) * rand(0.2, 0.8);
      s.y += Math.sin(a) * rand(0.2, 0.8);
      s.life = rand(0.28, 0.6);
      s.size0 = rand(0.3, 0.46);
      s.size1 = 0.07;
      s.stretch = 0.07;
      s.drag = 4.2;
      s.gravity = -12;
      if (i % 2 === 0) setColors(s, 2.5, 2.2, 0.55, 0.9, 0.6, 0.02);
      else setColors(s, 0.9, 2.6, 0.6, 0.12, 0.9, 0.1);
      context.emitGlow(s);
    }

    // A few hot chitin chips knocked off the boss: the hit hurt it.
    for (let i = 0; i < 5; i++) {
      const s = resetSpec(position);
      const a = baseN + (vrand() - 0.5) * 2.0;
      const speed = rand(10, 20);
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed + 3;
      s.life = rand(0.45, 0.75);
      s.size0 = rand(0.4, 0.56);
      s.size1 = 0.14;
      s.drag = 2.2;
      s.gravity = -24;
      s.shard = true;
      s.spin = (vrand() - 0.5) * 22;
      s.aspect = 1.7;
      setColors(s, 2.3, 0.8, 0.2, 0.7, 0.06, 0.02);
      context.emitGlow(s);
    }

    context.emitRing(position.x, position.y, position.z - 0.7, 0.9, 5.8 * p, 0.32, 0.9, 2.2, 0.45);
    context.emitRing(position.x, position.y, position.z - 0.75, 0.6, 3.4 * p, 0.22, 2.2, 1.9, 0.35);
  }
}

export const HAZARD_DISPERSE_STRATEGY = new HazardDisperseStrategy();
