import { ARENA_CONFIG } from "../../core/engine/ArenaConfig";
import { ISystem } from "../../contracts/ISystem";
import { SystemPhase } from "../../contracts/SystemPhase";
import { SystemContext } from "../../core/engine/SystemContext";
import { GameEvent } from "../../core/events/GameEvents";
import { SubscriptionTracker } from "../../core/utils/EngineUtils";
import {
  HealthComponent,
  ParticleRequestComponent,
  TransformComponent,
  TraversalStateComponent,
  KinematicVelocityComponent
} from "../../core/ecs/Components";
import * as BABYLON from "@babylonjs/core";
import {
  IParticleEmitContext,
  GlowParticleSpec,
  FlingImpactStrategy,
  FlingLaunchBurstStrategy,
  HealthBugWeaverHitStrategy,
  WebSplatStrategy
} from "./ParticleStrategies";
import { GlowSpriteBatch } from "./GlowSpriteBatch";
import { GlowRibbon } from "./GlowRibbon";
import { GlowRings } from "./GlowRings";
import { vrand } from "./VisualRandom";
import { PlayerDeathShatter } from "./PlayerDeathShatter";
import { clearWeaverHit, isHealthBugSource, markWeaverHit, weaverHitPoint } from "./WeaverHitPoint";

/** Particle budget (single draw call per batch). Oldest particles are recycled when full. */
const MAX_PARTICLES = 420;
const MAX_RINGS = 8;

/** Fling motion trail: sampled in sim time so it follows the real arc even under QA stepping. */
const TRAIL_CAPACITY = 36;
const TRAIL_LIFE = 0.42;
const TRAIL_MIN_SPEED = 13.0;
/** Bold comet trail: soft sheath + bright core, thickest just behind the larva. */
const TRAIL_GLOW_HALF_WIDTH = 1.6;
const TRAIL_CORE_HALF_WIDTH = 0.7;
/** Drawn just behind the larva's centre plane so the hero's own body always occludes it. */
const TRAIL_Z = 0.45;
/** Burst origin on the visible carapace (the collision radius sits outside the body shell). */
const IMPACT_CARAPACE_FRACTION = 0.78;
/**
 * The comet fades in over this distance behind the larva, so its white-hot head never sits on
 * (and bleaches) the pearl body: a dark gap keeps the hero's silhouette crisp at the contact.
 */
const TRAIL_HEAD_GAP = 0.55;
const TRAIL_HEAD_FADE = 1.6;
/**
 * On a landed fling the comet is cut at the contact: no new samples while the larva rebounds
 * (so the trail never folds back over the hit), and the existing arc burns out faster.
 */
const TRAIL_CUT_TIME = 0.24;
const TRAIL_CUT_AGE_RATE = 2.2;

interface GlowParticle extends GlowParticleSpec {
  active: boolean;
  age: number;
  angle: number;
  length: number;
  depthTested: boolean;
}

interface ShockRing {
  active: boolean;
  x: number;
  y: number;
  z: number;
  r0: number;
  r1: number;
  age: number;
  life: number;
  cr: number;
  cg: number;
  cb: number;
}

interface TrailSample {
  x: number;
  y: number;
  age: number;
  hot: number;
}

export class JuiceSystem implements ISystem, IParticleEmitContext {
  readonly phase = SystemPhase.RenderSync;

  private particles: GlowParticle[] = [];
  private rings: ShockRing[] = [];
  private nextParticle = 0;
  private nextRing = 0;

  private dotBatch: GlowSpriteBatch | null = null;
  private backBatch: GlowSpriteBatch | null = null;
  private shardBatch: GlowSpriteBatch | null = null;
  private ringBatch: GlowRings | null = null;
  private trailRibbon: GlowRibbon | null = null;
  private trailCore: GlowRibbon | null = null;

  private trail: TrailSample[] = [];
  private trailHead = 0;
  private trailCount = 0;
  /** Sim seconds left in the post-hit trail cut (see TRAIL_CUT_TIME). */
  private trailCut = 0;

  private readonly impactStrategy = new FlingImpactStrategy();
  private readonly launchStrategy = new FlingLaunchBurstStrategy();
  private readonly bugHitStrategy = new HealthBugWeaverHitStrategy();
  private readonly splatStrategy = new WebSplatStrategy();
  private readonly playerDeath = new PlayerDeathShatter();
  private readonly _origin = new BABYLON.Vector3();
  private readonly _tracker = new SubscriptionTracker();
  private legacyTrailHidden: BABYLON.TrailMesh | null = null;
  private camX = 0;
  private camY = 0;
  private camDist = 38;

  constructor(private context: SystemContext) {}

  public init(): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        age: 0,
        angle: 0,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 1,
        size0: 0,
        size1: 0,
        stretch: 0,
        drag: 0,
        gravity: 0,
        r0: 0,
        g0: 0,
        b0: 0,
        r1: 0,
        g1: 0,
        b1: 0,
        shard: false,
        spin: 0,
        aspect: 1,
        length: 0,
        depthTested: false
      });
    }
    for (let i = 0; i < MAX_RINGS; i++) {
      this.rings.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        r0: 0,
        r1: 0,
        age: 0,
        life: 1,
        cr: 0,
        cg: 0,
        cb: 0
      });
    }
    for (let i = 0; i < TRAIL_CAPACITY; i++) {
      this.trail.push({ x: 0, y: 0, age: 0, hot: 0 });
    }

    this.dotBatch = new GlowSpriteBatch("juiceGlowDots", scene, MAX_PARTICLES, "dot", true);
    this.backBatch = new GlowSpriteBatch("juiceBackGlow", scene, 48, "dot", false);
    this.shardBatch = new GlowSpriteBatch("juiceGlowShards", scene, 128, "shard", true);
    this.ringBatch = new GlowRings("juiceShockRing", scene, MAX_RINGS);
    this.trailRibbon = new GlowRibbon("flingTrailGlow", scene, TRAIL_CAPACITY + 1, 3.2);
    this.trailCore = new GlowRibbon("flingTrailCore", scene, TRAIL_CAPACITY + 1, 2.6);
    this.playerDeath.init(scene);

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DAMAGED, (payload) => {
        if (payload.amount <= 0) return;
        if (isHealthBugSource(payload.source)) this.spawnHealthBugImpact(payload.amount, payload.source);
        else this.spawnWeaverImpact(payload.amount, payload.source);
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_DIED, () => {
        if (this.playerDeath.isActive) return;
        const transforms = this.context.stores.get<TransformComponent>("transform");
        const pT = transforms.get(this.context.refs.player);
        if (!pT) return;
        const wT = transforms.get(this.context.refs.weaver);
        const pNode = this.context.visualQuery.getTransformNode(this.context.refs.player);
        // The comet would otherwise stay glued to a larva that is no longer there.
        this.trailCount = 0;
        this.playerDeath.trigger(
          pNode,
          pT.x,
          pT.y,
          wT ? wT.x - pT.x : 0,
          wT ? wT.y - pT.y : 1
        );
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_STATE_CHANGE, (payload) => {
        if (payload.state === "LAUNCHING" && (payload.flingStage ?? 0) >= 3) this.spawnLaunchBurst();
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PROJECTILE_IMPACT, (payload) => {
        this._origin.set(payload.x, payload.y, 0);
        this.splatStrategy.emit(this, this._origin);
        if (payload.isWall) {
          // Splash flat against the wall: a fan of silk threads back into the shaft.
          const nx = payload.x > 0 ? -1 : 1;
          this.emitWallSplash(payload.x, payload.y, nx);
        }
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.clearAll();
        this.trailCut = 0;
        this.playerDeath.reset();
        clearWeaverHit();
      })
    );
  }

  // ── Emit API ──────────────────────────────────────────────────────────────

  private acquireParticle(): GlowParticle {
    // Prefer a free slot near the cursor; otherwise recycle the oldest (cursor) slot.
    for (let i = 0; i < 8; i++) {
      const idx = (this.nextParticle + i) % MAX_PARTICLES;
      if (!this.particles[idx].active) {
        this.nextParticle = (idx + 1) % MAX_PARTICLES;
        return this.particles[idx];
      }
    }
    const p = this.particles[this.nextParticle];
    this.nextParticle = (this.nextParticle + 1) % MAX_PARTICLES;
    return p;
  }

  public emitGlow(spec: GlowParticleSpec): void {
    if (this.particles.length === 0) return;
    const p = this.acquireParticle();
    p.active = true;
    p.age = 0;
    p.x = spec.x;
    p.y = spec.y;
    p.z = spec.z;
    p.vx = spec.vx;
    p.vy = spec.vy;
    p.vz = spec.vz;
    p.life = Math.max(0.01, spec.life);
    p.size0 = spec.size0;
    p.size1 = spec.size1;
    p.stretch = spec.stretch;
    p.drag = spec.drag;
    p.gravity = spec.gravity;
    p.r0 = spec.r0;
    p.g0 = spec.g0;
    p.b0 = spec.b0;
    p.r1 = spec.r1;
    p.g1 = spec.g1;
    p.b1 = spec.b1;
    p.shard = spec.shard;
    p.spin = spec.spin;
    p.aspect = spec.aspect;
    p.length = spec.length ?? 0;
    p.depthTested = spec.depthTested ?? false;
    // Streaks keep their launch heading even once drag has bled their speed away.
    p.angle =
      !spec.shard && (spec.vx !== 0 || spec.vy !== 0)
        ? Math.atan2(spec.vy, spec.vx)
        : vrand() * Math.PI * 2;
  }

  public emitRawParticle(
    position: BABYLON.Vector3,
    velocity: BABYLON.Vector3,
    life: number,
    color: BABYLON.Color3
  ): void {
    if (this.particles.length === 0) return;
    const p = this.acquireParticle();
    p.active = true;
    p.age = 0;
    p.x = position.x;
    p.y = position.y;
    p.z = position.z - 0.6;
    p.vx = velocity.x;
    p.vy = velocity.y;
    p.vz = 0;
    p.life = Math.max(0.01, life);
    p.size0 = 0.32;
    p.size1 = 0.06;
    p.stretch = 0.05;
    p.drag = 4.5;
    p.gravity = -18;
    p.r0 = color.r * 1.8;
    p.g0 = color.g * 1.8;
    p.b0 = color.b * 1.8;
    p.r1 = color.r * 0.4;
    p.g1 = color.g * 0.25;
    p.b1 = color.b * 0.5;
    p.shard = false;
    p.spin = 0;
    p.aspect = 1;
    p.angle = 0;
    p.length = 0;
    p.depthTested = false;
  }

  public emitRing(
    x: number,
    y: number,
    z: number,
    radius0: number,
    radius1: number,
    life: number,
    r: number,
    g: number,
    b: number
  ): void {
    if (this.rings.length === 0) return;
    const ring = this.rings[this.nextRing];
    this.nextRing = (this.nextRing + 1) % MAX_RINGS;
    ring.active = true;
    ring.x = x;
    ring.y = y;
    ring.z = z;
    ring.r0 = radius0;
    ring.r1 = radius1;
    ring.age = 0;
    ring.life = Math.max(0.01, life);
    ring.cr = r;
    ring.cg = g;
    ring.cb = b;
  }

  // ── Event bursts ──────────────────────────────────────────────────────────

  private spawnWeaverImpact(amount: number, source: string): void {
    const transforms = this.context.stores.get<TransformComponent>("transform");
    const wT = transforms.get(this.context.refs.weaver);
    const pT = transforms.get(this.context.refs.player);
    if (!wT) return;

    const radius = ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
    let nx = 0;
    let ny = -1;
    let cx = wT.x;
    let cy = wT.y - radius * IMPACT_CARAPACE_FRACTION;
    let larvaDistance = 2.2;

    if (pT) {
      const dx = pT.x - wT.x;
      const dy = pT.y - wT.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 0.001 && dist < radius + 8.0) {
        // A real contact: burst on the visible carapace facing the larva.
        nx = dx / dist;
        ny = dy / dist;
        const r = radius * IMPACT_CARAPACE_FRACTION;
        cx = wT.x + nx * r;
        cy = wT.y + ny * r;
        larvaDistance = Math.max(0.8, dist - r);
      }
    }

    // Incoming direction from the trail's recorded arc (the collision has already applied
    // the rebound to the larva's velocity, so the velocity no longer says where it came from).
    let inX = -nx;
    let inY = -ny;
    if (this.trailCount >= 3) {
      const a = this.trail[(this.trailHead - 1 + TRAIL_CAPACITY) % TRAIL_CAPACITY];
      const b = this.trail[(this.trailHead - Math.min(this.trailCount, 5) + TRAIL_CAPACITY) % TRAIL_CAPACITY];
      const ddx = a.x - b.x;
      const ddy = a.y - b.y;
      const l = Math.sqrt(ddx * ddx + ddy * ddy);
      if (l > 0.5 && (ddx * nx + ddy * ny) / l < -0.1) {
        inX = ddx / l;
        inY = ddy / l;
      }
    }

    this.impactStrategy.normalX = nx;
    this.impactStrategy.normalY = ny;
    this.impactStrategy.dirX = inX;
    this.impactStrategy.dirY = inY;
    this.impactStrategy.larvaDistance = larvaDistance;
    this.impactStrategy.power = amount >= 20 ? 1.0 : 0.65;
    this._origin.set(cx, cy, 0);
    // The killing blow belongs to the death shatter (which erupts from this marked point):
    // a second, slow-motion impact burst on top of it would only bury the break-up.
    const wHealth = this.context.stores.get<HealthComponent>("health").get(this.context.refs.weaver);
    if (!wHealth || wHealth.current > 0) this.impactStrategy.emit(this, this._origin);
    markWeaverHit(cx, cy, nx, ny, source);
    if (source === "PLAYER_FLING") this.trailCut = TRAIL_CUT_TIME;
  }

  /** Stage-3 release: recoil threads snap back into the wall, sparks and dust kick off it. */
  private spawnLaunchBurst(): void {
    const pId = this.context.refs.player;
    const pT = this.context.stores.get<TransformComponent>("transform").get(pId);
    const pV = this.context.stores.get<KinematicVelocityComponent>("velocity").get(pId);
    if (!pT) return;
    const side = pT.x >= 0 ? 1 : -1;
    // Only a release from the wall gets the wall burst.
    if (Math.abs(pT.x) < ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X - 2.5) return;
    let dx = -side;
    let dy = 0.6;
    if (pV) {
      const l = Math.sqrt(pV.x * pV.x + pV.y * pV.y);
      if (l > 0.5) {
        dx = pV.x / l;
        dy = pV.y / l;
      }
    }
    const l2 = Math.sqrt(dx * dx + dy * dy) || 1;
    this.launchStrategy.wallNormalX = -side;
    this.launchStrategy.dirX = dx / l2;
    this.launchStrategy.dirY = dy / l2;
    // At the wall face the larva just pushed off from (its skin touched the stone there).
    const wallX = side * (ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X + ARENA_CONFIG.ENTITY.PLAYER_RADIUS * 0.5);
    const y = pV ? pT.y - pV.y * (1 / 60) : pT.y;
    this._origin.set(wallX, y, 0);
    this.launchStrategy.emit(this, this._origin);
  }

  /** Green-gold burst where a health bug struck the carapace (marked by HealthBugSystem). */
  private spawnHealthBugImpact(amount: number, source: string): void {
    const wT = this.context.stores.get<TransformComponent>("transform").get(this.context.refs.weaver);
    if (!wT) return;
    const radius = ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
    let cx = wT.x;
    let cy = wT.y - radius * IMPACT_CARAPACE_FRACTION;
    let nx = 0;
    let ny = -1;
    if (weaverHitPoint.valid && weaverHitPoint.source === source) {
      cx = weaverHitPoint.x;
      cy = weaverHitPoint.y;
      nx = weaverHitPoint.nx;
      ny = weaverHitPoint.ny;
    }
    this.bugHitStrategy.normalX = nx;
    this.bugHitStrategy.normalY = ny;
    this.bugHitStrategy.power = amount >= 30 ? 1.2 : amount >= 20 ? 1.0 : 0.8;
    this._origin.set(cx, cy, 0);
    this.bugHitStrategy.emit(this, this._origin);
    markWeaverHit(cx, cy, nx, ny, source);
  }

  private emitWallSplash(x: number, y: number, normalX: number): void {
    for (let i = 0; i < 8; i++) {
      const a = (vrand() - 0.5) * 2.4;
      const speed = 6 + vrand() * 10;
      this.emitGlowInline(
        x,
        y,
        normalX * Math.cos(a) * speed,
        Math.sin(a) * speed,
        0.3 + vrand() * 0.3,
        0.3,
        0.06,
        0.06
      );
    }
  }

  private emitGlowInline(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size0: number,
    size1: number,
    stretch: number
  ): void {
    const p = this.acquireParticle();
    p.active = true;
    p.age = 0;
    p.x = x;
    p.y = y;
    p.z = -0.6;
    p.vx = vx;
    p.vy = vy;
    p.vz = 0;
    p.life = life;
    p.size0 = size0;
    p.size1 = size1;
    p.stretch = stretch;
    p.drag = 5;
    p.gravity = -8;
    p.r0 = 1.8;
    p.g0 = 1.7;
    p.b0 = 2.3;
    p.r1 = 0.4;
    p.g1 = 0.15;
    p.b1 = 0.8;
    p.shard = false;
    p.spin = 0;
    p.aspect = 1;
    p.angle = 0;
    p.length = 0;
    p.depthTested = false;
  }

  // ── Simulation ────────────────────────────────────────────────────────────

  public update(dt: number): void {
    const reqStore = this.context.stores.get<ParticleRequestComponent>("particleRequest");
    for (const [id, req] of reqStore.entries()) {
      if (req.strategy) {
        this._origin.set(req.x, req.y, req.z);
        req.strategy.emit(this, this._origin);
      }
      this.context.world.destroy(id);
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vy += p.gravity * dt;
      p.vx *= damp;
      p.vy *= damp;
      p.vz *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.angle += p.spin * dt;
    }

    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.life) r.active = false;
    }

    this.updateTrail(dt);
    this.playerDeath.update(dt, this.context.runtime.activeTimeScale);
  }

  private updateTrail(dt: number): void {
    const cutting = this.trailCut > 0;
    if (cutting) this.trailCut = Math.max(0, this.trailCut - dt);
    const ageStep = cutting ? dt * TRAIL_CUT_AGE_RATE : dt;
    for (let i = 0; i < this.trailCount; i++) {
      const idx = (this.trailHead - 1 - i + TRAIL_CAPACITY) % TRAIL_CAPACITY;
      this.trail[idx].age += ageStep;
    }
    // Drop expired samples from the tail.
    while (this.trailCount > 0) {
      const tailIdx = (this.trailHead - this.trailCount + TRAIL_CAPACITY) % TRAIL_CAPACITY;
      if (this.trail[tailIdx].age > TRAIL_LIFE) this.trailCount--;
      else break;
    }

    const pId = this.context.refs.player;
    const pT = this.context.stores.get<TransformComponent>("transform").get(pId);
    const pV = this.context.stores.get<KinematicVelocityComponent>("velocity").get(pId);
    const trav = this.context.stores.get<TraversalStateComponent>("traversal").get(pId);
    if (!pT || !pV || !trav) return;

    const speed = Math.sqrt(pV.x * pV.x + pV.y * pV.y);
    const flinging = trav.state === "LAUNCHING" || speed > TRAIL_MIN_SPEED;
    if (!flinging || dt <= 0 || cutting) return;

    const s = this.trail[this.trailHead];
    s.x = pT.x;
    s.y = pT.y;
    s.age = 0;
    s.hot = trav.state === "LAUNCHING" && ((trav.flingStage ?? 0) >= 3 || (trav.launchPower ?? 0) >= 0.8) ? 1 : 0;
    this.trailHead = (this.trailHead + 1) % TRAIL_CAPACITY;
    this.trailCount = Math.min(TRAIL_CAPACITY, this.trailCount + 1);
  }

  // ── Drawing ───────────────────────────────────────────────────────────────

  public render(): void {
    this.hideLegacyTrailMesh();
    if (!this.dotBatch || !this.shardBatch || !this.ringBatch || !this.backBatch) return;

    const dots = this.dotBatch;
    const back = this.backBatch;
    const shards = this.shardBatch;
    dots.begin();
    back.begin();
    shards.begin();
    this.refreshCameraFrame();
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const t = p.age / p.life;
      const fade = (1 - t) * (1 - t * 0.35);
      const size = p.size0 + (p.size1 - p.size0) * t;
      const r = (p.r0 + (p.r1 - p.r0) * t) * fade;
      const g = (p.g0 + (p.g1 - p.g0) * t) * fade;
      const b = (p.b0 + (p.b1 - p.b0) * t) * fade;
      if (p.shard) {
        shards.push(p.x, p.y, p.z, p.angle, size * p.aspect, size, r, g, b);
      } else if (p.depthTested) {
        // Behind the gameplay plane: push out from the view axis so it lines up on screen.
        const f = (this.camDist + p.z) / this.camDist;
        const bx = this.camX + (p.x - this.camX) * f;
        const by = this.camY + (p.y - this.camY) * f;
        back.push(bx, by, p.z, 0, size * f, size * f, r, g, b);
      } else if (p.stretch > 0 || p.length > 0) {
        const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        const angle = speed > 0.05 ? Math.atan2(p.vy, p.vx) : p.angle;
        const len = size + speed * p.stretch + p.length * (1 - t);
        dots.push(p.x, p.y, p.z, angle, len, size, r, g, b);
      } else {
        dots.push(p.x, p.y, p.z, 0, size, size, r, g, b);
      }
    }
    dots.end();
    back.end();
    shards.end();

    const rings = this.ringBatch;
    rings.begin();
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i];
      if (!ring.active) continue;
      const t = ring.age / ring.life;
      const ease = 1 - (1 - t) * (1 - t) * (1 - t);
      const radius = ring.r0 + (ring.r1 - ring.r0) * ease;
      const fade = (1 - t) * (1 - t);
      // Crisp, thin band that thins further as it expands.
      const halfWidth = (0.13 + ring.r1 * 0.018) * (1 - 0.5 * t);
      rings.pushRing(ring.x, ring.y, ring.z, radius, halfWidth, ring.cr * fade, ring.cg * fade, ring.cb * fade);
    }
    rings.end();

    this.renderTrail();

    if (this.playerDeath.isActive) {
      // Once the match is over the sim stops ticking; let the broken larva keep sinking slowly
      // behind the defeat card instead of hanging frozen.
      if (this.context.runtime.gameFinished) {
        const scene = this.context.visualQuery.getScene();
        const ms = scene ? scene.getEngine().getDeltaTime() : 0;
        this.playerDeath.step(Math.min(0.05, Math.max(0, ms / 1000)) * 0.35);
      }
      this.playerDeath.render();
    }
  }

  private refreshCameraFrame(): void {
    const scene = this.context.visualQuery.getScene();
    const camera = scene ? scene.activeCamera : null;
    this.camX = camera ? camera.position.x : 0;
    this.camY = camera ? camera.position.y : 0;
    this.camDist = camera ? Math.max(1, -camera.position.z) : 38;
  }

  private renderTrail(): void {
    const glow = this.trailRibbon;
    const core = this.trailCore;
    if (!glow || !core) return;
    if (this.trailCount < 2) {
      glow.clear();
      core.clear();
      return;
    }

    // Head = larva as rendered this frame (interpolated), then samples newest → oldest.
    const pNode = this.context.visualQuery.getTransformNode(this.context.refs.player);
    const newest = this.trail[(this.trailHead - 1 + TRAIL_CAPACITY) % TRAIL_CAPACITY];
    // During the post-hit cut the comet ends at the contact instead of following the rebound.
    const head = this.trailCut <= 0 ? pNode : null;
    const headX = head ? head.position.x : newest.x;
    const headY = head ? head.position.y : newest.y;
    const hot = newest.hot;

    glow.begin();
    core.begin();
    const trailF = (this.camDist + TRAIL_Z) / this.camDist;
    const total = this.trailCount + 1;
    let travelled = 0;
    let prevX = headX;
    let prevY = headY;
    for (let i = 0; i < total; i++) {
      let x: number;
      let y: number;
      let age: number;
      let sampleHot = hot;
      if (i === 0) {
        x = headX;
        y = headY;
        age = 0;
      } else {
        const s = this.trail[(this.trailHead - i + TRAIL_CAPACITY) % TRAIL_CAPACITY];
        x = s.x;
        y = s.y;
        age = s.age;
        sampleHot = s.hot;
      }
      const sdx = x - prevX;
      const sdy = y - prevY;
      travelled += Math.sqrt(sdx * sdx + sdy * sdy);
      prevX = x;
      prevY = y;
      const gapT = Math.max(0, Math.min(1, (travelled - TRAIL_HEAD_GAP) / TRAIL_HEAD_FADE));
      const gap = gapT * gapT * (3 - 2 * gapT);
      const lifeT = Math.min(1, age / TRAIL_LIFE);
      const along = i / (total - 1);
      // Comet taper: swells to full width a short way behind the larva, then thins to a
      // point along the recorded arc while the whole trail fades with age.
      const swell = Math.min(1, 0.45 + along * 5.0);
      const taper = Math.max(0, 1 - Math.pow(along, 1.3)) * swell * (1 - lifeT * 0.7);
      const fade = Math.max(0, (1 - Math.pow(lifeT, 1.3)) * (1 - Math.pow(along, 1.5)));
      const k = fade * (0.45 + 0.55 * fade) * gap;
      // Stage-3: amber-rose head cooling to hot magenta-red.
      // Lower stages: pearl-white head cooling to silk violet.
      let r: number;
      let g: number;
      let b: number;
      if (sampleHot) {
        // Amber-rose head (never hero-white) cooling to the overload magenta-red.
        r = 2.5 - along * 0.6;
        g = 1.45 - along * 1.3;
        b = 0.95 + along * 0.4;
      } else {
        r = 2.0 - along * 0.9;
        g = 2.0 - along * 1.4;
        b = 2.4 - along * 0.5;
      }
      // Parallax-correct so the comet head stays glued to the larva anywhere on screen.
      x = this.camX + (x - this.camX) * trailF;
      y = this.camY + (y - this.camY) * trailF;
      glow.addPoint(x, y, TRAIL_Z + 0.05, TRAIL_GLOW_HALF_WIDTH * taper + 0.03, r * 0.42 * k, g * 0.42 * k, b * 0.42 * k);
      core.addPoint(x, y, TRAIL_Z, TRAIL_CORE_HALF_WIDTH * taper + 0.02, r * k, g * k, b * k);
    }
    glow.end();
    core.end();
  }

  /**
   * The factory-built Babylon TrailMesh records positions only when the scene draws, so under
   * deterministic stepping (and on frame drops) it degenerates into long kinked grey polylines
   * across the shaft. The sim-time ribbon above replaces it; keep the legacy mesh hidden.
   */
  private hideLegacyTrailMesh(): void {
    const pNode = this.context.visualQuery.getTransformNode(this.context.refs.player);
    if (!pNode) return;
    const meta = pNode.metadata as { trailMesh?: unknown } | null | undefined;
    const trail = meta ? meta.trailMesh : undefined;
    if (trail instanceof BABYLON.TrailMesh) {
      if (this.legacyTrailHidden !== trail) {
        trail.stop();
        this.legacyTrailHidden = trail;
      }
      if (trail.isEnabled()) trail.setEnabled(false);
    }
  }

  private clearAll(): void {
    for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;
    for (let i = 0; i < this.rings.length; i++) this.rings[i].active = false;
    this.trailCount = 0;
    if (this.dotBatch) this.dotBatch.clear();
    if (this.backBatch) this.backBatch.clear();
    if (this.shardBatch) this.shardBatch.clear();
    if (this.ringBatch) this.ringBatch.clear();
    if (this.trailRibbon) this.trailRibbon.clear();
    if (this.trailCore) this.trailCore.clear();
  }

  public dispose(): void {
    this._tracker.clear();
    this.playerDeath.dispose();
    if (this.dotBatch) this.dotBatch.dispose();
    if (this.backBatch) this.backBatch.dispose();
    if (this.shardBatch) this.shardBatch.dispose();
    if (this.ringBatch) this.ringBatch.dispose();
    if (this.trailRibbon) this.trailRibbon.dispose();
    if (this.trailCore) this.trailCore.dispose();
    this.dotBatch = null;
    this.backBatch = null;
    this.shardBatch = null;
    this.ringBatch = null;
    this.trailRibbon = null;
    this.trailCore = null;
    this.particles = [];
    this.rings = [];
  }
}
