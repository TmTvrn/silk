import { ISystem } from "../../contracts/ISystem";
import { SystemPhase } from "../../contracts/SystemPhase";
import { SystemContext } from "../../core/engine/SystemContext";
import { GameEvent } from "../../core/events/GameEvents";
import { ARENA_CONFIG } from "../../core/engine/ArenaConfig";
import { ActorCosmeticComponent } from "../../core/ecs/Components";
import * as BABYLON from "@babylonjs/core";
import { GlowSpriteBatch } from "./GlowSpriteBatch";
import { GlowRings } from "./GlowRings";
import { vrand } from "./VisualRandom";
import { computePlayBand, createPlayBand } from "./PlayfieldBounds";
import { weaverHitPoint } from "./WeaverHitPoint";

/**
 * Weaver death: the boss's OWN parts break apart inside a burst of light.
 *
 * On WEAVER_DIED the Weaver's visual hierarchy is walked and every readable part (each leg
 * snapped at the knee into coxa and tibia+foot, the abdomen, thorax and head, the hourglass
 * marking, each eye, any carapace plates) is cloned into world space with its exact pose. The
 * original body is hidden and the clones are flung outward with spin, drag and gravity.
 *
 * The FLYING PARTS carry the spectacle, as dark silhouettes against a dark shaft:
 *  - behind every part: a bright burning ember rim shaped to it, and a hot wake streaming back
 *    toward the wound it was blasted out of, so each leg and shell piece reads on its own;
 *  - a brief backlight (small inner glow and a few thin rays) only while the break opens;
 *  - in front: a core burst at the killing-blow point that blooms for a split second, then
 *    collapses to a tight hot point that burns through the slow motion; a brief anamorphic
 *    flare, a moderate spark cloud, crisp shock rings, hot chitin chips and embers shed by
 *    the flying parts.
 * No full-screen wash: the burst never bleaches the shaft or the parts.
 *
 * Bounded: ~40 cloned meshes (shared geometry/materials), 14 chips, 84 sparks, 220 embers,
 * four sprite batches and two rings. Everything runs on its own "shatter clock" so the burst
 * develops at a readable pace while the rest of the sim hangs in slow motion.
 */

type PartKind = "leg" | "body" | "eye" | "mark";

interface FlyingPart {
  node: BABYLON.TransformNode;
  kind: PartKind;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  drag: number;
  /** Glow footprint in the root's local space: centre, long half-axis and short half-axis. */
  localCenter: BABYLON.Vector3;
  localAxis: BABYLON.Vector3;
  localPerp: BABYLON.Vector3;
  glow: number;
  shedTimer: number;
  /** World position the part was blasted out from (its wake streams back toward it). */
  originX: number;
  originY: number;
  alive: boolean;
}

interface Fragment {
  mesh: BABYLON.Mesh;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  life: number;
  age: number;
  hot: boolean;
  active: boolean;
}

interface Spark {
  active: boolean;
  /** Shatter-clock delay before this spark launches (later waves refill the cloud). */
  delay: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  drag: number;
  tone: number;
}

interface Ember {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  hot: number;
  seed: number;
}

const PART_GRAVITY = -12.0;
/**
 * Break-up playback rate (fraction of real time) while the death cinematic slows the sim. The
 * ~3.5 s (real) cinematic spans ~1.4 s of shatter clock, which every layer below outlasts.
 */
const SLOWMO_SHATTER_RATE = 0.4;
const FRAGMENT_COUNT = 14;
const FRAGMENT_HOT_COUNT = 6;
const FRAGMENT_DRAG = 3.4;
const FRAGMENT_GRAVITY = -26.0;
const SPARK_COUNT = 84;
const EMBER_COUNT = 220;
const EMBER_BURST = 34;
/** Embers shed per second by each flying part while it is still hot (a dotted ember wake). */
const PART_SHED_RATE = 3.0;
const PART_SHED_TIME = 1.8;
/** The wound itself keeps spitting a few embers while the core burns. */
const CORE_SHED_RATE = 10;
const CORE_SHED_TIME = 1.0;
/** Spark waves: [count, delay] — the opening blast, then two thin refills from the core. */
const SPARK_WAVES: readonly [number, number][] = [
  [50, 0],
  [18, 0.3],
  [16, 0.62]
];
/** After-shocks: the dying core convulses, re-flares and throws another ring and spark wave. */
const AFTERSHOCKS: readonly number[] = [0.56, 0.95];
/** The burst holds near its peak until here (end of the slow motion), then burns out. */
const HOLD_TIME = 1.3;

/**
 * Core burst (front, at the killing blow): blooms for a split second, then collapses to a
 * tight hot point that burns through the slow motion and gutters out.
 */
const CORE_PEAK_TIME = 0.05;
const CORE_SHRINK_TIME = 0.2;
const CORE_LIFE = 1.5;
const CORE_PEAK_SIZE = 3.2;
const CORE_POINT_SIZE = 0.85;
const FLARE_LIFE = 0.3;
/** Brief backlight behind the parts while the break opens (no full-screen wash). */
const INNER_LIFE = 0.75;
const RAY_COUNT = 8;
const RAY_LIFE = 0.75;
/** Hot wake behind each part, streaming back toward the wound. */
const WAKE_LIFE = 1.5;
const WAKE_MAX = 5.5;
/**
 * Shock-ring pulses (start, life, start radius, end radius, half width, r, g, b): a fast
 * white-gold ring and a slower orange one at the break, then two smaller after-shocks. At most
 * two are alive at once (pool of two).
 */
const RING_PULSES: readonly [number, number, number, number, number, number, number, number][] = [
  [0.0, 0.55, 1.5, 17.0, 0.24, 2.6, 2.1, 1.2],
  [0.03, 0.85, 0.8, 10.3, 0.17, 2.3, 0.85, 0.25],
  [0.56, 0.6, 1.0, 14.0, 0.22, 2.6, 2.0, 1.05],
  [0.95, 0.7, 0.8, 11.0, 0.18, 2.4, 0.95, 0.3]
];
/** Parts glow white-gold hot at the break and cool to a dull ember over this long. */
const COOL_TIME = 3.2;
/** Glows sit behind the parts (camera looks down +Z), so the parts' silhouettes read on top. */
const BACK_Z = 3.2;
const FRONT_Z = -1.6;
/** White-gold core and the ember ramp the debris cools through. */
const CORE_GLOW = { r: 1.0, g: 0.78, b: 0.45 };
const RIM_HOT = { r: 3.0, g: 1.45, b: 0.42 };
const RIM_COOL = { r: 1.7, g: 0.42, b: 0.1 };

/** Parts that break off on their own (detached from whatever they hang from). */
const DETACH_PATTERN = /coxa|tibia|femur|hourglass|eye|plate|fang|chelicer|mandible|pedipalp|spinneret|stinger/i;
/** Decorations that must never fly as debris (auras, telegraph cues, glow cards). */
const SKIP_PATTERN = /aura|halo|telegraph|aim|reticle|glow|beam|indicator|shadow|cue|tracer|flash/i;

export class WeaverShatterSystem implements ISystem {
  readonly phase = SystemPhase.RenderSync;

  private parts: FlyingPart[] = [];
  private fragments: Fragment[] = [];
  private sparks: Spark[] = [];
  private embers: Ember[] = [];
  private nextEmber = 0;
  private hotShardMat: BABYLON.PBRMaterial | null = null;
  private chitinShardMat: BABYLON.PBRMaterial | null = null;
  private unsubscribes: (() => void)[] = [];

  /** Backlight (depth-tested, behind the parts): wash, inner glow, rays. */
  private fxBack: GlowSpriteBatch | null = null;
  /** Burning edges and motion streaks of the long parts (legs). */
  private fxRim: GlowSpriteBatch | null = null;
  /** Burning edges of the round parts (abdomen, thorax, head, marking). */
  private fxDisc: GlowSpriteBatch | null = null;
  /** Overlay: core burst, flare, sparks, chips, embers. */
  private fxFront: GlowSpriteBatch | null = null;
  private fxRings: GlowRings | null = null;
  private hasShattered = false;

  /** Killing-blow point (core burst) and backlight centre (between the wound and the body). */
  private coreX = 0;
  private coreY = 0;
  private lightX = 0;
  private lightY = 0;
  private blastAge = -1;
  private coreShedTimer = 0;
  private blastNX = 0;
  private blastNY = -1;
  private cloneSerial = 0;
  private readonly rayAngles = new Float32Array(RAY_COUNT);
  private readonly rayLengths = new Float32Array(RAY_COUNT);
  private readonly rayWidths = new Float32Array(RAY_COUNT);
  private readonly band = createPlayBand();
  private readonly _q = new BABYLON.Quaternion();
  private readonly _q2 = new BABYLON.Quaternion();
  private readonly _v = new BABYLON.Vector3();
  private readonly _a = new BABYLON.Vector3();
  private readonly _p = new BABYLON.Vector3();
  private readonly _scale = new BABYLON.Vector3();
  private readonly _pos = new BABYLON.Vector3();
  private readonly _rot = new BABYLON.Quaternion();
  private camX = 0;
  private camY = 0;
  private camDist = 38;

  constructor(private context: SystemContext) {}

  public init(): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;

    // Molten core splinters: white-gold, self-lit.
    this.hotShardMat = new BABYLON.PBRMaterial("shatterHotShardMat", scene);
    this.hotShardMat.albedoColor = new BABYLON.Color3(0.9, 0.75, 0.5);
    this.hotShardMat.emissiveColor = new BABYLON.Color3(1.0, 0.68, 0.3);
    this.hotShardMat.emissiveIntensity = 2.2;
    this.hotShardMat.metallic = 0.2;
    this.hotShardMat.roughness = 0.5;
    this.hotShardMat.backFaceCulling = false;

    // Carapace chips: dark lacquered chitin whose cracked faces still burn orange.
    this.chitinShardMat = new BABYLON.PBRMaterial("shatterChitinShardMat", scene);
    this.chitinShardMat.albedoColor = new BABYLON.Color3(0.08, 0.04, 0.1);
    this.chitinShardMat.emissiveColor = new BABYLON.Color3(1.0, 0.36, 0.1);
    this.chitinShardMat.emissiveIntensity = 1.0;
    this.chitinShardMat.metallic = 0.7;
    this.chitinShardMat.roughness = 0.3;
    this.chitinShardMat.backFaceCulling = false;

    this.fxBack = new GlowSpriteBatch("shatterBackGlow", scene, 48, "dot", false);
    this.fxRim = new GlowSpriteBatch("shatterRimBeam", scene, 176, "beam", false);
    this.fxDisc = new GlowSpriteBatch("shatterRimDisc", scene, 24, "disc", false);
    this.fxFront = new GlowSpriteBatch("shatterFrontGlow", scene, 480, "dot", true);
    this.fxRings = new GlowRings("shatterRing", scene, 2);
    for (let i = 0; i < SPARK_COUNT; i++) {
      this.sparks.push({ active: false, delay: -1, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, size: 0.3, drag: 3, tone: 0 });
    }
    for (let i = 0; i < EMBER_COUNT; i++) {
      this.embers.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        age: 0,
        life: 1,
        size: 0.3,
        hot: 0,
        seed: vrand() * 10
      });
    }

    this.buildFragments(scene);

    this.unsubscribes.push(
      this.context.broker.subscribe(GameEvent.WEAVER_DIED, () => {
        const weaverNode = this.context.visualQuery.getTransformNode(this.context.refs.weaver);
        if (weaverNode && !this.hasShattered) {
          this.hasShattered = true;
          // The killing blow's full-body hit flash would bleach the (material-sharing) parts
          // white for the whole slow-motion break-up; the shatter burst replaces it.
          const cosmetic = this.context.stores
            .get<ActorCosmeticComponent>("cosmetic")
            .get(this.context.refs.weaver);
          if (cosmetic) cosmetic.hitFlashTimer = 0;
          try {
            this.shatter(weaverNode);
            // Each part is now a world-space clone: hide the original body while they fly.
            weaverNode.setEnabled(false);
          } catch {
            // Never let a malformed visual hierarchy break the death sequence: keep the
            // intact body visible instead of a half-built break-up.
            this.clearDebris();
          }
        }
      })
    );

    this.unsubscribes.push(
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.hasShattered = false;
        this.clearDebris();
        const weaverNode = this.context.visualQuery.getTransformNode(this.context.refs.weaver);
        if (weaverNode) {
          weaverNode.setEnabled(true);
        }
      })
    );
  }

  /** Small irregular chitin chips (tetrahedra), built once and reused. */
  private buildFragments(scene: BABYLON.Scene): void {
    for (let i = 0; i < FRAGMENT_COUNT; i++) {
      const s = 0.32 + vrand() * 0.36;
      const pts = [
        new BABYLON.Vector3(0, s * (0.9 + vrand() * 0.5), 0),
        new BABYLON.Vector3(-s * (0.6 + vrand() * 0.4), -s * 0.4, -s * 0.3),
        new BABYLON.Vector3(s * (0.6 + vrand() * 0.4), -s * 0.45, -s * 0.25),
        new BABYLON.Vector3(vrand() * 0.2 * s, -s * 0.2, s * (0.5 + vrand() * 0.3))
      ];
      const positions: number[] = [];
      for (let k = 0; k < pts.length; k++) positions.push(pts[k].x, pts[k].y, pts[k].z);
      const indices = [0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2];
      const normals: number[] = [];
      BABYLON.VertexData.ComputeNormals(positions, indices, normals);
      const vd = new BABYLON.VertexData();
      vd.positions = positions;
      vd.indices = indices;
      vd.normals = normals;
      const mesh = new BABYLON.Mesh(`weaverChip_${i}`, scene);
      vd.applyToMesh(mesh);
      mesh.convertToFlatShadedMesh();
      mesh.isPickable = false;
      mesh.rotationQuaternion = new BABYLON.Quaternion();
      mesh.setEnabled(false);
      this.fragments.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinY: 0,
        spinZ: 0,
        life: 1,
        age: 0,
        hot: i < FRAGMENT_HOT_COUNT,
        active: false
      });
    }
  }

  // ── Break-up ──────────────────────────────────────────────────────────────

  private shatter(weaverNode: BABYLON.TransformNode): void {
    const scene = this.context.visualQuery.getScene();
    computePlayBand(scene, this.band);

    weaverNode.computeWorldMatrix(true);
    const descendants = weaverNode.getDescendants(false);
    for (let i = 0; i < descendants.length; i++) {
      const d = descendants[i];
      if (d instanceof BABYLON.TransformNode) d.computeWorldMatrix(true);
    }

    const origin = weaverNode.getAbsolutePosition();
    const ox = origin.x;
    const oy = origin.y;
    const oz = origin.z;

    // Collect the readable parts.
    const sources: { node: BABYLON.TransformNode; kind: PartKind }[] = [];
    const visit = (parent: BABYLON.Node, isRoot: boolean): void => {
      const children = parent.getChildren();
      for (let i = 0; i < children.length; i++) {
        const c = children[i];
        if (!(c instanceof BABYLON.TransformNode)) continue;
        if (!c.isEnabled(false) || SKIP_PATTERN.test(c.name)) continue;
        const isMesh = c instanceof BABYLON.AbstractMesh;
        const detach = DETACH_PATTERN.test(c.name) || (isRoot && isMesh);
        const visible = isMesh ? (c as BABYLON.AbstractMesh).isVisible || hasVisibleMesh(c) : hasVisibleMesh(c);
        if (detach && visible) {
          sources.push({ node: c, kind: classify(c.name) });
        }
        visit(c, isRoot && !detach && !isMesh);
      }
    };
    visit(weaverNode, true);

    const wallLimit = ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X;
    // The camera re-frames the death with the Weaver in the upper-middle of the shot and the
    // cinematic letterbox eats into the top, so cap upward drift against that framing.
    const topLimit = Math.max(this.band.top, oy + 14.0) - 3.5;
    for (let i = 0; i < sources.length; i++) {
      const src = sources[i];
      const clone = this.cloneSubtree(src.node, null);
      if (!clone) continue;
      // Mesh.clone() keeps the SOURCE's parent when no new parent is given, which would leave
      // the part inside the (about to be hidden) Weaver. Detach it into world space.
      clone.parent = null;
      // Exact world pose of the source.
      src.node.getWorldMatrix().decompose(this._scale, this._rot, this._pos);
      clone.position.copyFrom(this._pos);
      clone.scaling.copyFrom(this._scale);
      clone.rotationQuaternion = this._rot.clone();
      clone.setEnabled(true);

      const footprint = measureFootprint(src.node);
      // Outward direction from the body centre through the part's centre.
      BABYLON.Vector3.TransformCoordinatesToRef(footprint.center, src.node.getWorldMatrix(), this._v);
      const partX = this._v.x;
      const partY = this._v.y;
      let dx = this._v.x - ox;
      let dy = this._v.y - oy;
      let dl = Math.sqrt(dx * dx + dy * dy);
      if (dl < 0.6) {
        const a = -Math.PI * 0.5 + (vrand() - 0.5) * 2.2;
        dx = Math.cos(a);
        dy = Math.sin(a);
        dl = 1;
      }
      dx /= dl;
      dy /= dl;

      const tuning = PART_TUNING[src.kind];
      const speed = tuning.speedMin + vrand() * (tuning.speedMax - tuning.speedMin);
      // Immediate crack-open so the break reads from the very first frame.
      clone.position.x += dx * tuning.pop;
      clone.position.y += dy * tuning.pop;
      let vx = dx * speed + (vrand() - 0.5) * 6;
      let vy = dy * speed + (vrand() - 0.5) * 6 - 5;
      // Keep the break-up framed: the asymptotic drift (v / drag) stays inside the walls and
      // below the top HUD bar, so no part hides under the cabinet.
      const roomUp = Math.max(0, topLimit - clone.position.y);
      vy = Math.min(vy, roomUp * tuning.drag);
      const roomX = vx > 0 ? wallLimit - 0.8 - clone.position.x : clone.position.x + wallLimit - 0.8;
      if (Math.abs(vx) > Math.max(0, roomX) * tuning.drag) vx = Math.sign(vx) * Math.max(0, roomX) * tuning.drag;

      this.parts.push({
        node: clone,
        kind: src.kind,
        vx,
        vy,
        vz: (vrand() - 0.5) * 1.2,
        spinX: (vrand() - 0.5) * tuning.spin * 0.5,
        spinY: (vrand() - 0.5) * tuning.spin * 0.5,
        spinZ: (vrand() < 0.5 ? -1 : 1) * tuning.spin * (0.55 + vrand() * 0.45),
        drag: tuning.drag,
        localCenter: footprint.center,
        localAxis: footprint.axis,
        localPerp: footprint.perp,
        glow: tuning.glow,
        shedTimer: vrand() / PART_SHED_RATE,
        originX: partX,
        originY: partY,
        alive: true
      });
    }

    // Killing-blow point: where the last hit landed on the carapace (the fling contact, or a
    // health bug's rupture), nudged into the wound. Falls back to the underside of the body.
    const radius = ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
    let hx = ox;
    let hy = oy - radius * 0.55;
    let nx = 0;
    let ny = -1;
    if (weaverHitPoint.valid) {
      const ddx = weaverHitPoint.x - ox;
      const ddy = weaverHitPoint.y - oy;
      if (ddx * ddx + ddy * ddy < (radius + 4) * (radius + 4)) {
        hx = weaverHitPoint.x;
        hy = weaverHitPoint.y;
        nx = weaverHitPoint.nx;
        ny = weaverHitPoint.ny;
      }
    }
    // Set the core into the wound, away from the larva that struck it.
    const inset = 1.4;
    const lim = wallLimit - 2.5;
    this.coreX = Math.max(-lim, Math.min(lim, hx - nx * inset));
    this.coreY = hy - ny * inset;
    this.lightX = Math.max(-lim, Math.min(lim, (this.coreX + ox) * 0.5));
    this.lightY = (this.coreY + oy) * 0.5;

    this.spawnFragments(this.lightX, this.lightY, oz);
    this.spawnBlast(nx, ny);
  }

  /** Clone a part and its attached children, leaving out sub-parts that break off on their own. */
  private cloneSubtree(src: BABYLON.TransformNode, parent: BABYLON.Node | null): BABYLON.TransformNode | null {
    const name = `weaverDebris_${this.cloneSerial++}`;
    const clone = src.clone(name, parent, true);
    if (!clone) return null;
    clone.setEnabled(true);
    if (clone instanceof BABYLON.AbstractMesh && src instanceof BABYLON.AbstractMesh) {
      clone.isVisible = src.isVisible;
      clone.visibility = 1;
      clone.isPickable = false;
      clone.receiveShadows = false;
    }
    const children = src.getChildren();
    for (let i = 0; i < children.length; i++) {
      const c = children[i];
      if (!(c instanceof BABYLON.TransformNode)) continue;
      if (!c.isEnabled(false) || SKIP_PATTERN.test(c.name) || DETACH_PATTERN.test(c.name)) continue;
      this.cloneSubtree(c, clone);
    }
    return clone;
  }

  private spawnFragments(cx: number, cy: number, cz: number): void {
    for (let i = 0; i < this.fragments.length; i++) {
      const f = this.fragments[i];
      const a = vrand() * Math.PI * 2;
      const speed = 22 + vrand() * 30;
      const r0 = 0.5 + vrand() * 2.2;
      f.active = true;
      f.age = 0;
      f.life = 1.6 + vrand() * 1.4;
      f.vx = Math.cos(a) * speed;
      f.vy = Math.sin(a) * speed * 0.8 - 2;
      f.vz = (vrand() - 0.5) * 2;
      f.spinX = (vrand() - 0.5) * 16;
      f.spinY = (vrand() - 0.5) * 16;
      f.spinZ = (vrand() - 0.5) * 16;
      f.mesh.position.set(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cz - 0.8);
      f.mesh.scaling.setAll(1);
      f.mesh.material = f.hot ? this.hotShardMat : this.chitinShardMat;
      f.mesh.setEnabled(true);
    }
    if (this.hotShardMat) this.hotShardMat.emissiveIntensity = 2.2;
    if (this.chitinShardMat) this.chitinShardMat.emissiveIntensity = 1.0;
  }

  private spawnBlast(nx: number, ny: number): void {
    this.blastAge = 0;
    for (let i = 0; i < RAY_COUNT; i++) {
      this.rayAngles[i] = (i / RAY_COUNT) * Math.PI * 2 + (vrand() - 0.5) * 0.35;
      this.rayLengths[i] = (i % 2 === 0 ? 14 : 9) + vrand() * 6;
      this.rayWidths[i] = (i % 2 === 0 ? 0.34 : 0.24) + vrand() * 0.12;
    }

    // Dense radial spark cloud from the wound, weighted outward along the blow, refilled in
    // waves while the core burns.
    this.blastNX = nx;
    this.blastNY = ny;
    let idx = 0;
    for (let w = 0; w < SPARK_WAVES.length; w++) {
      const count = SPARK_WAVES[w][0];
      const delay = SPARK_WAVES[w][1];
      for (let i = 0; i < count && idx < this.sparks.length; i++, idx++) {
        const sp = this.sparks[idx];
        sp.active = false;
        sp.delay = delay;
        if (delay <= 0) this.launchSpark(sp, 1.0);
      }
    }
    this.coreShedTimer = 0;

    for (let i = 0; i < EMBER_COUNT; i++) this.embers[i].active = false;
    this.nextEmber = 0;
    for (let i = 0; i < EMBER_BURST; i++) {
      const a = vrand() * Math.PI * 2;
      const speed = 4 + vrand() * 22;
      const r0 = 0.5 + vrand() * 3.5;
      this.spawnEmber(
        this.lightX + Math.cos(a) * r0,
        this.lightY + Math.sin(a) * r0,
        Math.cos(a) * speed,
        Math.sin(a) * speed * 0.8,
        1.6 + vrand() * 2.6,
        0.14 + vrand() * 0.26,
        vrand()
      );
    }
  }

  private launchSpark(sp: Spark, power: number): void {
    const baseN = Math.atan2(this.blastNY, this.blastNX);
    const a = vrand() < 0.33 ? baseN + (vrand() - 0.5) * 2.4 : vrand() * Math.PI * 2;
    const fast = vrand() < 0.42;
    const speed = (fast ? 36 + vrand() * 42 : 9 + vrand() * 26) * power;
    const r0 = vrand() * 1.2;
    sp.active = true;
    sp.delay = -1;
    sp.age = 0;
    sp.life = fast ? 0.45 + vrand() * 0.5 : 0.6 + vrand() * 0.8;
    sp.x = this.coreX + Math.cos(a) * r0;
    sp.y = this.coreY + Math.sin(a) * r0;
    sp.vx = Math.cos(a) * speed;
    sp.vy = Math.sin(a) * speed;
    sp.size = fast ? 0.16 + vrand() * 0.1 : 0.2 + vrand() * 0.14;
    sp.drag = fast ? 2.6 + vrand() * 1.2 : 3.4 + vrand() * 1.6;
    sp.tone = vrand();
  }

  private spawnEmber(x: number, y: number, vx: number, vy: number, life: number, size: number, hot: number): void {
    const e = this.embers[this.nextEmber];
    this.nextEmber = (this.nextEmber + 1) % EMBER_COUNT;
    e.active = true;
    e.x = x;
    e.y = y;
    e.vx = vx;
    e.vy = vy;
    e.age = 0;
    e.life = life;
    e.size = size;
    e.hot = hot;
  }

  // ── Simulation ────────────────────────────────────────────────────────────

  public update(dt: number): void {
    // The death cinematic runs the sim at quarter speed; the break-up itself plays at ~half
    // real speed so the parts visibly fly apart within the first few tenths of a second
    // while everything else hangs in slow motion.
    const ts = this.context.runtime.activeTimeScale;
    const shatterDt = ts < 0.999 ? Math.max(dt, (dt / Math.max(ts, 0.05)) * SLOWMO_SHATTER_RATE) : dt;
    this.step(shatterDt);
  }

  private step(dt: number): void {
    if (dt <= 0) return;
    if (this.blastAge >= 0) {
      this.blastAge += dt;
      const cool = Math.max(0, 1 - this.blastAge / COOL_TIME);
      if (this.hotShardMat) this.hotShardMat.emissiveIntensity = 0.6 + 1.6 * cool;
      if (this.chitinShardMat) this.chitinShardMat.emissiveIntensity = 0.3 + 0.7 * cool;
    }

    const scene = this.context.visualQuery.getScene();
    computePlayBand(scene, this.band);
    const killY = this.band.bottom - 12;
    const shedding = this.blastAge >= 0 && this.blastAge < PART_SHED_TIME;

    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (!p.alive) continue;
      const damp = Math.exp(-p.drag * dt);
      p.vy += PART_GRAVITY * dt;
      p.vx *= damp;
      p.vy *= damp;
      p.vz *= damp;
      const n = p.node;
      n.position.x += p.vx * dt;
      n.position.y += p.vy * dt;
      n.position.z += p.vz * dt;
      this.spin(n.rotationQuaternion, p.spinX * dt, p.spinY * dt, p.spinZ * dt);
      if (n.position.y < killY) {
        p.alive = false;
        n.setEnabled(false);
        continue;
      }
      // Burning parts shed embers into their wake.
      if (shedding && p.kind !== "eye") {
        p.shedTimer -= dt;
        if (p.shedTimer <= 0) {
          p.shedTimer += (0.6 + vrand() * 0.8) / PART_SHED_RATE;
          const wm = n.computeWorldMatrix(true);
          BABYLON.Vector3.TransformCoordinatesToRef(p.localCenter, wm, this._v);
          BABYLON.Vector3.TransformNormalToRef(p.localAxis, wm, this._a);
          const along = (vrand() - 0.5) * 1.6;
          this.spawnEmber(
            this._v.x + this._a.x * along,
            this._v.y + this._a.y * along,
            p.vx * 0.15 + (vrand() - 0.5) * 3,
            p.vy * 0.15 + (vrand() - 0.5) * 3,
            0.8 + vrand() * 1.4,
            0.12 + vrand() * 0.2,
            0.4 + vrand() * 0.6
          );
        }
      }
    }

    for (let i = 0; i < this.fragments.length; i++) {
      const f = this.fragments[i];
      if (!f.active) continue;
      f.age += dt;
      if (f.age >= f.life || f.mesh.position.y < killY) {
        f.active = false;
        f.mesh.setEnabled(false);
        continue;
      }
      const damp = Math.exp(-FRAGMENT_DRAG * dt);
      f.vy += FRAGMENT_GRAVITY * dt;
      f.vx *= damp;
      f.vy *= damp;
      f.vz *= damp;
      f.mesh.position.x += f.vx * dt;
      f.mesh.position.y += f.vy * dt;
      f.mesh.position.z += f.vz * dt;
      this.spin(f.mesh.rotationQuaternion, f.spinX * dt, f.spinY * dt, f.spinZ * dt);
      const shrink = Math.min(1, (f.life - f.age) / 0.5);
      f.mesh.scaling.setAll(shrink);
    }

    if (this.blastAge >= 0 && this.blastAge < CORE_SHED_TIME) {
      this.coreShedTimer -= dt;
      while (this.coreShedTimer <= 0) {
        this.coreShedTimer += 1 / CORE_SHED_RATE;
        const a = vrand() * Math.PI * 2;
        const speed = 3 + vrand() * 9;
        this.spawnEmber(
          this.coreX + Math.cos(a) * 0.8,
          this.coreY + Math.sin(a) * 0.8,
          Math.cos(a) * speed,
          Math.sin(a) * speed,
          0.9 + vrand() * 1.3,
          0.14 + vrand() * 0.2,
          0.6 + vrand() * 0.4
        );
      }
    }

    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      if (!sp.active) {
        if (sp.delay > 0) {
          sp.delay -= dt;
          if (sp.delay <= 0) this.launchSpark(sp, 0.8);
        }
        continue;
      }
      sp.age += dt;
      if (sp.age >= sp.life) {
        sp.active = false;
        continue;
      }
      const damp = Math.exp(-sp.drag * dt);
      sp.vx *= damp;
      sp.vy = sp.vy * damp - 9.0 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
    }

    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      if (!e.active) continue;
      e.age += dt;
      if (e.age >= e.life) {
        e.active = false;
        continue;
      }
      const damp = Math.exp(-2.8 * dt);
      e.vx *= damp;
      e.vy = e.vy * damp + (1.4 - e.hot * 1.6) * dt;
      // Gentle curl so the embers drift like sparks in rising air.
      e.vx += Math.sin(e.age * 3.0 + e.seed) * 2.2 * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    }
  }

  private spin(q: BABYLON.Nullable<BABYLON.Quaternion>, ax: number, ay: number, az: number): void {
    if (!q) return;
    BABYLON.Quaternion.FromEulerAnglesToRef(ax, ay, az, this._q);
    this._q.multiplyToRef(q, this._q2);
    q.copyFrom(this._q2);
    q.normalize();
  }

  // ── Drawing ───────────────────────────────────────────────────────────────

  public render(): void {
    // Once the match is over the sim stops ticking; let the remains keep falling behind the
    // end card in real time instead of hanging frozen mid-air.
    if (this.context.runtime.gameFinished && (this.parts.length > 0 || this.blastAge >= 0)) {
      const scene = this.context.visualQuery.getScene();
      const ms = scene ? scene.getEngine().getDeltaTime() : 0;
      this.step(Math.min(0.05, Math.max(0, ms / 1000)));
    }

    const back = this.fxBack;
    const rim = this.fxRim;
    const disc = this.fxDisc;
    const front = this.fxFront;
    const rings = this.fxRings;
    if (!back || !rim || !disc || !front || !rings) return;
    back.begin();
    rim.begin();
    disc.begin();
    front.begin();
    rings.begin();
    const scene = this.context.visualQuery.getScene();
    const camera = scene ? scene.activeCamera : null;
    this.camX = camera ? camera.position.x : 0;
    this.camY = camera ? camera.position.y : 0;
    // Sprites off the gameplay plane are scaled out from (or in toward) the view axis by the
    // perspective ratio so each glow lines up on screen with what it outlines.
    this.camDist = camera ? Math.max(1, -camera.position.z) : 38;

    const age = this.blastAge;
    if (age >= 0) {
      this.drawBacklight(age);
      this.drawCoreBurst(age);
      this.drawRings(age);
      if (age > 8 && this.parts.length === 0) this.blastAge = -1;
    }
    const heat = age >= 0 ? Math.max(0, 1 - age / COOL_TIME) : 0;
    this.drawParts(heat);
    this.drawParticles();

    back.end();
    rim.end();
    disc.end();
    front.end();
    rings.end();
  }

  /**
   * Behind the parts, only while the break opens: a small hot inner glow and a few thin rays.
   * No full-screen wash, so the shaft stays dark and every part keeps its silhouette.
   */
  private drawBacklight(a: number): void {
    const back = this.fxBack;
    const rim = this.fxRim;
    if (!back || !rim) return;
    const lx = this.lightX;
    const ly = this.lightY;
    if (a < INNER_LIFE) {
      const t = a / INNER_LIFE;
      const ki = (1 - smoothstep(0.04, INNER_LIFE, a)) * Math.min(1, a / 0.03 + 0.4);
      const inner = 6.0 + 3.0 * t;
      this.pushOn(back, lx, ly, BACK_Z + 0.3, 0, inner, inner, 1.5 * ki, 0.72 * ki, 0.28 * ki);
    }
    if (a < RAY_LIFE) {
      const t = a / RAY_LIFE;
      const k = (1 - smoothstep(0.08, RAY_LIFE, a)) * Math.min(1, a / 0.05 + 0.3);
      const grow = (0.4 + 0.6 * Math.min(1, a / 0.1)) * (1 - 0.15 * t);
      const drift = a * 0.12;
      for (let i = 0; i < RAY_COUNT; i++) {
        const ang = this.rayAngles[i] + (i % 2 === 0 ? drift : -drift);
        const len = this.rayLengths[i] * grow;
        const rx = this.coreX + Math.cos(ang) * len * 0.5;
        const ry = this.coreY + Math.sin(ang) * len * 0.5;
        const rk = k * (i % 2 === 0 ? 1.0 : 0.6);
        // Crisp thin beams (not soft ellipses), so the rays never haze over the dark shaft.
        this.pushOn(rim, rx, ry, BACK_Z + 0.2, ang, len, this.rayWidths[i] * (1 - 0.4 * t), 1.25 * rk, 0.8 * rk, 0.32 * rk);
      }
    }
  }

  /** Front: core burst at the killing blow (a split-second bloom, then a tight hot point). */
  private drawCoreBurst(a: number): void {
    const front = this.fxFront;
    if (!front) return;
    const cx = this.coreX;
    const cy = this.coreY;
    if (a < CORE_LIFE) {
      const fade = 1 - smoothstep(HOLD_TIME, CORE_LIFE, a);
      const shock = this.aftershock(a);
      // 0 -> 1 over the bloom, then 1 -> 0 as it collapses to the point.
      const bloom = a < CORE_PEAK_TIME ? a / CORE_PEAK_TIME : 1 - smoothstep(CORE_PEAK_TIME, CORE_SHRINK_TIME, a);
      const pointT = a < CORE_PEAK_TIME ? 0 : 1 - bloom;
      const peak = 1.2 + (CORE_PEAK_SIZE - 1.2) * bloom;
      const size = (peak * (1 - pointT) + CORE_POINT_SIZE * pointT) * (1 + 0.45 * shock) * (0.55 + 0.45 * fade);
      const flicker = 0.85 + 0.15 * Math.sin(a * 23.0);
      const k = fade * flicker;
      // Warm gold point (white-hot only at the very bloom), so it never bleaches the parts.
      const hot = Math.max(bloom, 0.6 * shock);
      this.pushOn(front, cx, cy, FRONT_Z, 0, size, size, (2.4 + 0.3 * hot) * k, (1.45 + 0.75 * hot) * k, (0.55 + 0.75 * hot) * k);
      if (hot > 0.02) {
        const heart = size * 0.4;
        this.pushOn(front, cx, cy, FRONT_Z - 0.05, 0, heart, heart, 2.4 * hot * k, 2.3 * hot * k, 2.0 * hot * k);
      }
    }
    // A brief anamorphic flare as the break opens.
    if (a < FLARE_LIFE) {
      const t = a / FLARE_LIFE;
      const k = (1 - t) * (1 - t) * Math.min(1, a / 0.03 + 0.4);
      const len = 10 + 5 * t;
      this.pushOn(front, cx, cy, FRONT_Z, 0, len, 0.36, 1.5 * k, 1.15 * k, 0.6 * k);
      this.pushOn(front, cx, cy, FRONT_Z, Math.PI * 0.5, len * 0.45, 0.3, 1.2 * k, 0.9 * k, 0.5 * k);
    }
  }

  /** Crisp shock rings: the break, then two after-shocks (never more than two at once). */
  private drawRings(a: number): void {
    const rings = this.fxRings;
    if (!rings) return;
    for (let i = 0; i < RING_PULSES.length; i++) {
      const [start, life, r0, r1, hw, cr, cg, cb] = RING_PULSES[i];
      const b = a - start;
      if (b <= 0 || b >= life) continue;
      const t = b / life;
      const ease = 1 - (1 - t) * (1 - t) * (1 - t);
      const fade = Math.pow(1 - t, 1.1);
      const r = r0 + (r1 - r0) * ease;
      rings.pushRing(this.coreX, this.coreY, -0.5 - i * 0.02, r, hw * (1 - 0.45 * t), cr * fade, cg * fade, cb * fade);
    }
  }

  /** Burning ember edge shaped to every flying part, plus a short motion streak behind it. */
  private drawParts(heat: number): void {
    const rim = this.fxRim;
    const disc = this.fxDisc;
    const front = this.fxFront;
    if (!rim || !disc || !front) return;
    const level = 0.45 + 0.55 * heat;
    const age = Math.max(0, this.blastAge);
    const wakeFade = this.blastAge >= 0 ? 1 - smoothstep(0.35, WAKE_LIFE, age) : 0;
    const cr = (RIM_COOL.r + (RIM_HOT.r - RIM_COOL.r) * heat) * level;
    const cg = (RIM_COOL.g + (RIM_HOT.g - RIM_COOL.g) * heat) * level;
    const cb = (RIM_COOL.b + (RIM_HOT.b - RIM_COOL.b) * heat) * level;
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (!p.alive) continue;
      const wm = p.node.computeWorldMatrix(true);
      BABYLON.Vector3.TransformCoordinatesToRef(p.localCenter, wm, this._v);
      BABYLON.Vector3.TransformNormalToRef(p.localAxis, wm, this._a);
      BABYLON.Vector3.TransformNormalToRef(p.localPerp, wm, this._p);
      const k = p.glow;
      const halfLen = Math.max(0.1, Math.sqrt(this._a.x * this._a.x + this._a.y * this._a.y));
      const halfWid = Math.max(0.08, Math.sqrt(this._p.x * this._p.x + this._p.y * this._p.y));
      const ang = Math.atan2(this._a.y, this._a.x);
      const x = this._v.x;
      const y = this._v.y;

      if (p.kind === "eye") {
        const s = 0.9 + halfWid * 4;
        this.pushOn(front, x, y, FRONT_Z, 0, s, s, 2.2 * k * level, 0.35 * k * level, 0.1 * k * level);
        continue;
      }

      // Hot wake: streams from the part back toward the wound it was blasted out of, so every
      // flying piece carries its own trail even once the slow motion has all but stopped it.
      const wdx = p.originX - x;
      const wdy = p.originY - y;
      const travelled = Math.sqrt(wdx * wdx + wdy * wdy);
      if (travelled > 0.6 && wakeFade > 0.02) {
        const dirX = wdx / travelled;
        const dirY = wdy / travelled;
        const len = Math.min(WAKE_MAX, travelled * 0.8);
        const wid = (p.kind === "leg" ? halfWid * 2.2 + 0.28 : Math.min(2.0, halfWid * 1.3)) * (0.65 + 0.35 * heat);
        const wk = wakeFade * k;
        const tAng = Math.atan2(dirY, dirX);
        this.pushOn(rim, x + dirX * len * 0.5, y + dirY * len * 0.5, BACK_Z + 0.1, tAng, len, wid, 1.5 * wk, 0.5 * wk, 0.14 * wk);
        const core = len * 0.42;
        this.pushOn(rim, x + dirX * core * 0.5, y + dirY * core * 0.5, BACK_Z + 0.05, tAng, core, wid * 0.55, 2.4 * wk, 1.15 * wk, 0.36 * wk);
      }

      if (p.kind === "leg") {
        const length = halfLen * 2 + 0.6;
        const width = halfWid * 2 * 1.9 + 0.3;
        this.pushOn(rim, x, y, BACK_Z, ang, length, width, cr * k, cg * k, cb * k);
      } else {
        // Plateau sized so its soft edge starts just outside the silhouette.
        const length = (halfLen * 2) / 0.8 + 0.28;
        const width = (halfWid * 2) / 0.8 + 0.28;
        // The marking burns a touch hotter than the shell, but never white (no blown-out blob).
        const gain = p.kind === "mark" ? 0.6 : 1.0;
        const r = p.kind === "mark" ? CORE_GLOW.r * 2.4 : cr;
        const g = p.kind === "mark" ? CORE_GLOW.g * 1.25 : cg;
        const b = p.kind === "mark" ? CORE_GLOW.b * 0.7 : cb;
        this.pushOn(disc, x, y, BACK_Z, ang, length, width, r * k * gain * level, g * k * gain * level, b * k * gain * level);
      }
    }
  }

  private drawParticles(): void {
    const front = this.fxFront;
    if (!front) return;

    // Hot chips glow while they cool.
    for (let i = 0; i < this.fragments.length; i++) {
      const f = this.fragments[i];
      if (!f.active) continue;
      const t = f.age / f.life;
      const k = (1 - t) * (f.hot ? 1.5 : 1.0);
      const speed = Math.sqrt(f.vx * f.vx + f.vy * f.vy);
      const p = f.mesh.position;
      if (f.hot) {
        this.pushOn(front, p.x, p.y, FRONT_Z, Math.atan2(f.vy, f.vx), 0.8 + speed * 0.05, 0.55, 2.4 * k, 1.7 * k, 0.8 * k);
      } else {
        this.pushOn(front, p.x, p.y, FRONT_Z, Math.atan2(f.vy, f.vx), 0.7 + speed * 0.045, 0.5, 1.7 * k, 0.55 * k, 0.15 * k);
      }
    }

    // Spark cloud: white-gold heads cooling through orange to red.
    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      if (!sp.active) continue;
      const t = sp.age / sp.life;
      const fade = (1 - t) * (1 - t * 0.4);
      let r: number;
      let g: number;
      let b: number;
      if (t < 0.2) {
        const u = t / 0.2;
        r = 2.7 - 0.1 * u;
        g = 1.9 - 0.6 * u;
        b = 0.9 - 0.5 * u;
      } else {
        const u = (t - 0.2) / 0.8;
        r = 2.6 - 1.2 * u;
        g = 1.3 - 1.05 * u;
        b = 0.4 - 0.32 * u;
      }
      if (sp.tone > 0.8) {
        // A few cooler white-violet silk flecks from the torn spinneret.
        r = 1.9 - t;
        g = 1.7 - t;
        b = 2.4 - t * 0.8;
      }
      const speed = Math.sqrt(sp.vx * sp.vx + sp.vy * sp.vy);
      const len = sp.size + speed * 0.045;
      this.pushOn(front, sp.x, sp.y, FRONT_Z + 0.05, Math.atan2(sp.vy, sp.vx), len, sp.size, r * fade, g * fade, b * fade);
    }

    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      if (!e.active) continue;
      const t = e.age / e.life;
      const flicker = 0.72 + 0.28 * Math.sin(e.age * 23.0 + e.seed * 7.0);
      const k = (1 - t) * Math.min(1, e.age / 0.05 + 0.3) * flicker;
      const r = (1.6 + e.hot * 0.9) * k;
      const g = (0.45 + e.hot * 1.05) * k;
      const b = (0.12 + e.hot * 0.4) * k;
      const speed = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
      this.pushOn(front, e.x, e.y, FRONT_Z + 0.1, Math.atan2(e.vy, e.vx), e.size + speed * 0.03, e.size, r, g, b);
    }
  }

  /** 0..1 swell around each after-shock (a short Gaussian pulse on the shatter clock). */
  private aftershock(a: number): number {
    let v = 0;
    for (let i = 0; i < AFTERSHOCKS.length; i++) {
      const d = (a - AFTERSHOCKS[i]) / 0.07;
      v = Math.max(v, Math.exp(-d * d));
    }
    return v;
  }

  /** Sprite off the gameplay plane, parallax-corrected to line up with the plane on screen. */
  private pushOn(
    batch: GlowSpriteBatch,
    x: number,
    y: number,
    z: number,
    angle: number,
    length: number,
    width: number,
    r: number,
    g: number,
    b: number
  ): void {
    const f = (this.camDist + z) / this.camDist;
    batch.push(this.camX + (x - this.camX) * f, this.camY + (y - this.camY) * f, z, angle, length * f, width * f, r, g, b);
  }

  private clearDebris(): void {
    for (let i = 0; i < this.parts.length; i++) {
      // Shared geometry and materials stay with the (hidden) original Weaver.
      this.parts[i].node.dispose(false, false);
    }
    this.parts = [];
    for (let i = 0; i < this.fragments.length; i++) {
      this.fragments[i].active = false;
      this.fragments[i].mesh.setEnabled(false);
    }
    for (let i = 0; i < this.sparks.length; i++) {
      this.sparks[i].active = false;
      this.sparks[i].delay = -1;
    }
    for (let i = 0; i < this.embers.length; i++) this.embers[i].active = false;
    this.blastAge = -1;
    if (this.fxBack) this.fxBack.clear();
    if (this.fxRim) this.fxRim.clear();
    if (this.fxDisc) this.fxDisc.clear();
    if (this.fxFront) this.fxFront.clear();
    if (this.fxRings) this.fxRings.clear();
  }

  public dispose(): void {
    this.unsubscribes.forEach((unsub) => unsub());
    this.unsubscribes = [];
    this.clearDebris();
    for (let i = 0; i < this.fragments.length; i++) this.fragments[i].mesh.dispose();
    this.fragments = [];
    if (this.hotShardMat) {
      this.hotShardMat.dispose();
      this.hotShardMat = null;
    }
    if (this.chitinShardMat) {
      this.chitinShardMat.dispose();
      this.chitinShardMat = null;
    }
    const batches = [this.fxBack, this.fxRim, this.fxDisc, this.fxFront];
    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      if (batch) batch.dispose();
    }
    this.fxBack = null;
    this.fxRim = null;
    this.fxDisc = null;
    this.fxFront = null;
    if (this.fxRings) {
      this.fxRings.dispose();
      this.fxRings = null;
    }
    this.sparks = [];
    this.embers = [];
  }
}

/**
 * Per-kind flight tuning. High drag makes the break "pop" open fast and then drift in the
 * slow-motion cinematic: displacement approaches speed / drag, so a part travels ~3-5 m in
 * the first 0.1 s of sim time and settles ~8-13 m out.
 */
const PART_TUNING: Record<PartKind, { speedMin: number; speedMax: number; drag: number; spin: number; pop: number; glow: number }> = {
  leg: { speedMin: 34, speedMax: 54, drag: 5.0, spin: 8, pop: 1.5, glow: 1.0 },
  eye: { speedMin: 30, speedMax: 48, drag: 4.6, spin: 4, pop: 1.1, glow: 1.0 },
  mark: { speedMin: 26, speedMax: 38, drag: 4.6, spin: 5, pop: 1.3, glow: 0.9 },
  body: { speedMin: 12, speedMax: 20, drag: 4.2, spin: 2.2, pop: 0.85, glow: 0.85 }
};

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function classify(name: string): PartKind {
  if (/eye/i.test(name)) return "eye";
  if (/coxa|tibia|femur|fang|chelicer|mandible|pedipalp|leg/i.test(name)) return "leg";
  if (/hourglass|plate|marking|spinneret|stinger/i.test(name)) return "mark";
  return "body";
}

function hasVisibleMesh(node: BABYLON.Node): boolean {
  const meshes = node.getChildMeshes(false);
  for (let i = 0; i < meshes.length; i++) {
    if (meshes[i].isVisible && meshes[i].isEnabled(false)) return true;
  }
  return false;
}

/**
 * Local-space glow footprint of a part root: bounding centre, long half-axis and the larger
 * of the two short half-axes (both transformed to world space each frame, so scale applies).
 */
function measureFootprint(node: BABYLON.TransformNode): {
  center: BABYLON.Vector3;
  axis: BABYLON.Vector3;
  perp: BABYLON.Vector3;
} {
  if (node instanceof BABYLON.AbstractMesh) {
    const bb = node.getBoundingInfo().boundingBox;
    const c = bb.center.clone();
    const e = bb.extendSize;
    if (e.y >= e.x && e.y >= e.z) {
      return {
        center: c,
        axis: new BABYLON.Vector3(0, e.y, 0),
        perp: e.x >= e.z ? new BABYLON.Vector3(e.x, 0, 0) : new BABYLON.Vector3(0, 0, e.z)
      };
    }
    if (e.x >= e.z) {
      return {
        center: c,
        axis: new BABYLON.Vector3(e.x, 0, 0),
        perp: e.y >= e.z ? new BABYLON.Vector3(0, e.y, 0) : new BABYLON.Vector3(0, 0, e.z)
      };
    }
    return {
      center: c,
      axis: new BABYLON.Vector3(0, 0, e.z),
      perp: e.x >= e.y ? new BABYLON.Vector3(e.x, 0, 0) : new BABYLON.Vector3(0, e.y, 0)
    };
  }
  return {
    center: BABYLON.Vector3.Zero(),
    axis: new BABYLON.Vector3(0, 0.5, 0),
    perp: new BABYLON.Vector3(0.4, 0, 0)
  };
}
