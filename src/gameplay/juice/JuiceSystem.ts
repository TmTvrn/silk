import { ARENA_CONFIG } from "../../core/engine/ArenaConfig";
import { ISystem } from "../../contracts/ISystem";
import { SystemPhase } from "../../contracts/SystemPhase";
import { SystemContext } from "../../core/engine/SystemContext";
import { GameEvent } from "../../core/events/GameEvents";
import { SubscriptionTracker } from "../../core/utils/EngineUtils";
import {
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
  PlayerDeathBurstStrategy,
  WebSplatStrategy
} from "./ParticleStrategies";
import { GlowSpriteBatch } from "./GlowSpriteBatch";
import { GlowRibbon } from "./GlowRibbon";
import { GlowRings } from "./GlowRings";
import { vrand } from "./VisualRandom";

/** Particle budget (single draw call per batch). Oldest particles are recycled when full. */
const MAX_PARTICLES = 420;
const MAX_RINGS = 8;

/** Fling motion trail: sampled in sim time so it follows the real arc even under QA stepping. */
const TRAIL_CAPACITY = 30;
const TRAIL_LIFE = 0.34;
const TRAIL_MIN_SPEED = 13.0;
const TRAIL_HEAD_HALF_WIDTH = 0.62;

interface GlowParticle extends GlowParticleSpec {
  active: boolean;
  age: number;
  angle: number;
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
  private shardBatch: GlowSpriteBatch | null = null;
  private ringBatch: GlowRings | null = null;
  private trailRibbon: GlowRibbon | null = null;
  private trailCore: GlowRibbon | null = null;

  private trail: TrailSample[] = [];
  private trailHead = 0;
  private trailCount = 0;

  private readonly impactStrategy = new FlingImpactStrategy();
  private readonly deathStrategy = new PlayerDeathBurstStrategy();
  private readonly splatStrategy = new WebSplatStrategy();
  private readonly _origin = new BABYLON.Vector3();
  private readonly _tracker = new SubscriptionTracker();
  private legacyTrailHidden: BABYLON.TrailMesh | null = null;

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
        aspect: 1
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
    this.shardBatch = new GlowSpriteBatch("juiceGlowShards", scene, 128, "shard", true);
    this.ringBatch = new GlowRings("juiceShockRing", scene, MAX_RINGS);
    this.trailRibbon = new GlowRibbon("flingTrailGlow", scene, TRAIL_CAPACITY + 1, 4.0);
    this.trailCore = new GlowRibbon("flingTrailCore", scene, TRAIL_CAPACITY + 1, 26.0);

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DAMAGED, (payload) => {
        if (payload.amount > 0) this.spawnWeaverImpact(payload.amount);
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_DIED, () => {
        const pT = this.context.stores
          .get<TransformComponent>("transform")
          .get(this.context.refs.player);
        if (pT) {
          this._origin.set(pT.x, pT.y, 0);
          this.deathStrategy.emit(this, this._origin);
        }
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
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => this.clearAll())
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
    p.angle = vrand() * Math.PI * 2;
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

  private spawnWeaverImpact(amount: number): void {
    const transforms = this.context.stores.get<TransformComponent>("transform");
    const wT = transforms.get(this.context.refs.weaver);
    const pT = transforms.get(this.context.refs.player);
    if (!wT) return;

    const radius = ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
    let nx = 0;
    let ny = -1;
    let cx = wT.x;
    let cy = wT.y;
    let dirX = 0;
    let dirY = 1;

    if (pT) {
      const dx = pT.x - wT.x;
      const dy = pT.y - wT.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 0.001 && dist < radius + 6.0) {
        // A real contact: burst on the carapace facing the larva.
        nx = dx / dist;
        ny = dy / dist;
        cx = wT.x + nx * radius * 0.85;
        cy = wT.y + ny * radius * 0.85;
      }
      const pV = this.context.stores
        .get<KinematicVelocityComponent>("velocity")
        .get(this.context.refs.player);
      const speed = pV ? Math.sqrt(pV.x * pV.x + pV.y * pV.y) : 0;
      if (pV && speed > 1.0) {
        dirX = pV.x / speed;
        dirY = pV.y / speed;
      } else {
        dirX = -nx;
        dirY = -ny;
      }
    }

    this.impactStrategy.normalX = nx;
    this.impactStrategy.normalY = ny;
    this.impactStrategy.dirX = dirX;
    this.impactStrategy.dirY = dirY;
    this.impactStrategy.power = amount >= 20 ? 1.0 : 0.65;
    this._origin.set(cx, cy, 0);
    this.impactStrategy.emit(this, this._origin);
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
  }

  private updateTrail(dt: number): void {
    for (let i = 0; i < this.trailCount; i++) {
      const idx = (this.trailHead - 1 - i + TRAIL_CAPACITY) % TRAIL_CAPACITY;
      this.trail[idx].age += dt;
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
    if (!flinging || dt <= 0) return;

    const s = this.trail[this.trailHead];
    s.x = pT.x;
    s.y = pT.y;
    s.age = 0;
    s.hot = trav.state === "LAUNCHING" && (trav.launchPower ?? 0) >= 0.8 ? 1 : 0;
    this.trailHead = (this.trailHead + 1) % TRAIL_CAPACITY;
    this.trailCount = Math.min(TRAIL_CAPACITY, this.trailCount + 1);
  }

  // ── Drawing ───────────────────────────────────────────────────────────────

  public render(): void {
    this.hideLegacyTrailMesh();
    if (!this.dotBatch || !this.shardBatch || !this.ringBatch) return;

    const dots = this.dotBatch;
    const shards = this.shardBatch;
    dots.begin();
    shards.begin();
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
      } else if (p.stretch > 0) {
        const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        const angle = speed > 0.01 ? Math.atan2(p.vy, p.vx) : p.angle;
        dots.push(p.x, p.y, p.z, angle, size + speed * p.stretch, size, r, g, b);
      } else {
        dots.push(p.x, p.y, p.z, 0, size, size, r, g, b);
      }
    }
    dots.end();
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
      // Crisp band that thins as it expands.
      const halfWidth = (0.2 + ring.r1 * 0.035) * (1 - 0.5 * t);
      rings.pushRing(ring.x, ring.y, ring.z, radius, halfWidth, ring.cr * fade, ring.cg * fade, ring.cb * fade);
    }
    rings.end();

    this.renderTrail();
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
    const headX = pNode ? pNode.position.x : newest.x;
    const headY = pNode ? pNode.position.y : newest.y;
    const hot = newest.hot;

    glow.begin();
    core.begin();
    const total = this.trailCount + 1;
    for (let i = 0; i < total; i++) {
      let x: number;
      let y: number;
      let age: number;
      if (i === 0) {
        x = headX;
        y = headY;
        age = 0;
      } else {
        const s = this.trail[(this.trailHead - i + TRAIL_CAPACITY) % TRAIL_CAPACITY];
        x = s.x;
        y = s.y;
        age = s.age;
      }
      const lifeT = Math.min(1, age / TRAIL_LIFE);
      const along = i / (total - 1);
      const taper = Math.max(0, 1 - Math.max(lifeT, along));
      const fade = taper * taper;
      // White-gold head cooling to magenta (overload) or violet (normal) along the tail.
      const r = hot ? 2.2 - along * 1.0 : 1.7 - along * 1.0;
      const g = hot ? 1.8 - along * 1.6 : 1.6 - along * 1.3;
      const b = hot ? 1.2 - along * 0.6 : 2.2 - along * 0.9;
      glow.addPoint(x, y, -0.3, TRAIL_HEAD_HALF_WIDTH * taper + 0.02, r * 0.45 * fade, g * 0.45 * fade, b * 0.45 * fade);
      core.addPoint(x, y, -0.35, TRAIL_HEAD_HALF_WIDTH * 0.42 * taper + 0.01, r * fade, g * fade, b * fade);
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
    if (this.shardBatch) this.shardBatch.clear();
    if (this.ringBatch) this.ringBatch.clear();
    if (this.trailRibbon) this.trailRibbon.clear();
    if (this.trailCore) this.trailCore.clear();
  }

  public dispose(): void {
    this._tracker.clear();
    if (this.dotBatch) this.dotBatch.dispose();
    if (this.shardBatch) this.shardBatch.dispose();
    if (this.ringBatch) this.ringBatch.dispose();
    if (this.trailRibbon) this.trailRibbon.dispose();
    if (this.trailCore) this.trailCore.dispose();
    this.dotBatch = null;
    this.shardBatch = null;
    this.ringBatch = null;
    this.trailRibbon = null;
    this.trailCore = null;
    this.particles = [];
    this.rings = [];
  }
}
