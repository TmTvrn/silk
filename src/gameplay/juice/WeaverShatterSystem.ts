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

/**
 * Weaver death shatter: the boss's OWN parts break apart.
 *
 * On WEAVER_DIED the Weaver's visual hierarchy is walked and every readable part (each leg
 * snapped at the knee into coxa and tibia+foot, the abdomen, thorax and head, the hourglass
 * marking, each eye, any carapace plates) is cloned into world space with its exact pose. The
 * original body is hidden and the clones are flung outward with spin, drag and gravity, each
 * backlit by a red-orange glow so its silhouette reads with a burning edge against a still
 * readable shaft. A few small glowing chitin fragments and embers ride along; the flash is
 * small and brief so it frames the break-up instead of replacing it.
 *
 * Bounded: clones live until the next reset (~40 meshes sharing the Weaver's geometry and
 * materials), 18 fragments, 64 embers, two sprite batches and two rings.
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
  /** Glow footprint in the root's local space: centre, long half-axis, and half width. */
  localCenter: BABYLON.Vector3;
  localAxis: BABYLON.Vector3;
  halfWidth: number;
  glow: number;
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

const PART_GRAVITY = -20.0;
/** Break-up playback rate (fraction of real time) while the death cinematic slows the sim. */
const SLOWMO_SHATTER_RATE = 0.55;
const FRAGMENT_COUNT = 14;
const FRAGMENT_HOT_COUNT = 2;
const FRAGMENT_DRAG = 3.4;
const FRAGMENT_GRAVITY = -26.0;
const EMBER_COUNT = 44;
const FLASH_LIFE = 0.16;
const BACKLIGHT_LIFE = 1.1;
const RAY_COUNT = 10;
const RAY_LIFE = 0.75;
const RING_LIFE = 0.7;
const COOL_TIME = 2.6;
/** Glows sit behind the parts (camera looks down +Z), so the parts' silhouettes read on top. */
const BACK_Z = 3.2;
const FRONT_Z = -1.6;
/** Berserk danger accent #ff3b1f and white-gold core. */
const CHITIN_GLOW = { r: 1.0, g: 0.231, b: 0.122 };
const CORE_GLOW = { r: 1.0, g: 0.78, b: 0.45 };

/** Parts that break off on their own (detached from whatever they hang from). */
const DETACH_PATTERN = /coxa|tibia|femur|hourglass|eye|plate|fang|chelicer|mandible|pedipalp|spinneret|stinger/i;
/** Decorations that must never fly as debris (auras, telegraph cues, glow cards). */
const SKIP_PATTERN = /aura|halo|telegraph|aim|reticle|glow|beam|indicator|shadow|cue|tracer|flash/i;

export class WeaverShatterSystem implements ISystem {
  readonly phase = SystemPhase.RenderSync;

  private parts: FlyingPart[] = [];
  private fragments: Fragment[] = [];
  private hotShardMat: BABYLON.PBRMaterial | null = null;
  private chitinShardMat: BABYLON.PBRMaterial | null = null;
  private unsubscribes: (() => void)[] = [];

  private fxBack: GlowSpriteBatch | null = null;
  private fxFront: GlowSpriteBatch | null = null;
  private fxRings: GlowRings | null = null;
  private hasShattered = false;
  private embers: Ember[] = [];
  private blastX = 0;
  private blastY = 0;
  private blastAge = -1;
  private cloneSerial = 0;
  private readonly rayAngles = new Float32Array(RAY_COUNT);
  private readonly rayLengths = new Float32Array(RAY_COUNT);
  private readonly band = createPlayBand();
  private readonly _q = new BABYLON.Quaternion();
  private readonly _q2 = new BABYLON.Quaternion();
  private readonly _v = new BABYLON.Vector3();
  private readonly _a = new BABYLON.Vector3();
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
    this.hotShardMat.emissiveIntensity = 1.6;
    this.hotShardMat.metallic = 0.2;
    this.hotShardMat.roughness = 0.5;
    this.hotShardMat.backFaceCulling = false;

    // Carapace chips: dark lacquered chitin whose cracked faces still burn danger red-orange.
    this.chitinShardMat = new BABYLON.PBRMaterial("shatterChitinShardMat", scene);
    this.chitinShardMat.albedoColor = new BABYLON.Color3(0.08, 0.04, 0.1);
    this.chitinShardMat.emissiveColor = new BABYLON.Color3(CHITIN_GLOW.r, CHITIN_GLOW.g, CHITIN_GLOW.b);
    this.chitinShardMat.emissiveIntensity = 0.8;
    this.chitinShardMat.metallic = 0.7;
    this.chitinShardMat.roughness = 0.3;
    this.chitinShardMat.backFaceCulling = false;

    this.fxBack = new GlowSpriteBatch("shatterBackGlow", scene, 96, "dot", false);
    this.fxFront = new GlowSpriteBatch("shatterFrontGlow", scene, 120, "dot", true);
    this.fxRings = new GlowRings("shatterRing", scene, 1);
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
        halfWidth: footprint.halfWidth,
        glow: tuning.glow,
        alive: true
      });
    }

    const cx = Math.max(-wallLimit + 4.0, Math.min(wallLimit - 4.0, ox));
    const cy = oy;
    this.spawnFragments(cx, cy, oz);
    this.spawnBlast(cx, cy);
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
    if (this.hotShardMat) this.hotShardMat.emissiveIntensity = 1.6;
    if (this.chitinShardMat) this.chitinShardMat.emissiveIntensity = 0.8;
  }

  private spawnBlast(cx: number, cy: number): void {
    this.blastX = cx;
    this.blastY = cy;
    this.blastAge = 0;
    for (let i = 0; i < RAY_COUNT; i++) {
      this.rayAngles[i] = (i / RAY_COUNT) * Math.PI * 2 + (vrand() - 0.5) * 0.4;
      this.rayLengths[i] = 8 + vrand() * 8;
    }
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      const a = vrand() * Math.PI * 2;
      const speed = 6 + vrand() * 28;
      const r0 = 0.5 + vrand() * 3.5;
      e.active = true;
      e.x = cx + Math.cos(a) * r0;
      e.y = cy + Math.sin(a) * r0;
      e.vx = Math.cos(a) * speed;
      e.vy = Math.sin(a) * speed * 0.8;
      e.age = 0;
      e.life = 1.4 + vrand() * 2.2;
      e.size = 0.12 + vrand() * 0.22;
      e.hot = vrand();
    }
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
      if (this.hotShardMat) this.hotShardMat.emissiveIntensity = 0.5 + 1.1 * cool;
      if (this.chitinShardMat) this.chitinShardMat.emissiveIntensity = 0.25 + 0.55 * cool;
    }

    const scene = this.context.visualQuery.getScene();
    computePlayBand(scene, this.band);
    const killY = this.band.bottom - 12;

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
      e.vy = e.vy * damp + (1.0 - e.hot * 2.0) * dt;
      // Gentle curl so the embers drift like sparks in rising air.
      e.vx += Math.sin(e.age * 3.0 + e.seed) * 2.0 * dt;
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
    const front = this.fxFront;
    const rings = this.fxRings;
    if (!back || !front || !rings) return;
    back.begin();
    front.begin();
    rings.begin();
    const scene = this.context.visualQuery.getScene();
    const camera = scene ? scene.activeCamera : null;
    this.camX = camera ? camera.position.x : 0;
    this.camY = camera ? camera.position.y : 0;
    // Backlight sprites sit behind the parts; scale them out from the view axis by the
    // perspective ratio so each glow lines up on screen with the part it outlines.
    this.camDist = camera ? Math.max(1, -camera.position.z) : 38;

    const cool = this.blastAge >= 0 ? Math.max(0.22, 1 - this.blastAge / COOL_TIME) : 0.22;

    if (this.blastAge >= 0) {
      const a = this.blastAge;
      // Small, brief white-gold core.
      if (a < FLASH_LIFE) {
        const t = a / FLASH_LIFE;
        const k = (1 - t) * (1 - t);
        const size = 4.2 - 2.6 * t;
        front.push(this.blastX, this.blastY, FRONT_Z, 0, size, size, 1.9 * k, 1.5 * k, 0.85 * k);
      }
      // Red-orange backlight behind the breaking body: the parts silhouette against it.
      if (a < BACKLIGHT_LIFE) {
        const t = a / BACKLIGHT_LIFE;
        const k = Math.pow(1 - t, 1.6);
        const size = 13 + 7 * t;
        this.pushBack(this.blastX, this.blastY, BACK_Z + 0.3, 0, size, size, 0.95 * k, 0.22 * k, 0.08 * k);
        const inner = 6 + 3 * t;
        this.pushBack(this.blastX, this.blastY, BACK_Z + 0.2, 0, inner, inner, 1.3 * k, 0.6 * k, 0.22 * k);
      }
      // God-rays from behind the parts.
      if (a < RAY_LIFE) {
        const t = a / RAY_LIFE;
        const k = (1 - t) * (1 - t);
        for (let i = 0; i < RAY_COUNT; i++) {
          const ang = this.rayAngles[i];
          const len = this.rayLengths[i] * (0.5 + 0.5 * Math.min(1, t * 4));
          const rx = this.blastX + Math.cos(ang) * len * 0.5;
          const ry = this.blastY + Math.sin(ang) * len * 0.5;
          const rk = k * (i % 2 === 0 ? 1.1 : 0.7);
          this.pushBack(rx, ry, BACK_Z, ang, len, 0.42 + 0.3 * (1 - t), 1.5 * rk, 0.6 * rk, 0.2 * rk);
        }
      }
      if (a < RING_LIFE) {
        // One thin shock ring that expands past the parts and fades fast: it frames the
        // break-up rather than competing with it.
        const t = a / RING_LIFE;
        const ease = 1 - (1 - t) * (1 - t) * (1 - t);
        const fade = (1 - t) * (1 - t) * (1 - t);
        const r1 = 4 + 9 * ease;
        rings.pushRing(this.blastX, this.blastY, -0.5, r1, 0.2 * (1 - 0.5 * t), 1.1 * fade, 0.42 * fade, 0.14 * fade);
      }
      if (a > 8 && this.parts.length === 0) this.blastAge = -1;
    }

    // Burning edges: a glow behind every flying part, shaped to the part.
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (!p.alive) continue;
      const wm = p.node.computeWorldMatrix(true);
      BABYLON.Vector3.TransformCoordinatesToRef(p.localCenter, wm, this._v);
      BABYLON.Vector3.TransformNormalToRef(p.localAxis, wm, this._a);
      const k = p.glow * cool;
      if (k <= 0.01) continue;
      const halfLen = Math.sqrt(this._a.x * this._a.x + this._a.y * this._a.y);
      const ang = Math.atan2(this._a.y, this._a.x);
      if (p.kind === "eye") {
        const s = 1.1 + p.halfWidth * 3;
        front.push(this._v.x, this._v.y, FRONT_Z, 0, s, s, 1.6 * k, 0.12 * k, 0.06 * k);
        continue;
      }
      const width = p.halfWidth * 2 + (p.kind === "leg" ? 0.9 : 1.6);
      const length = Math.max(width, halfLen * 2 + (p.kind === "leg" ? 0.9 : 1.6));
      const c = p.kind === "mark" ? CORE_GLOW : CHITIN_GLOW;
      const gain = p.kind === "body" ? 0.9 : 1.35;
      this.pushBack(this._v.x, this._v.y, BACK_Z, ang, length, width, c.r * k * gain, c.g * k * gain, c.b * k * gain);
    }

    // Small chips glow while they cool.
    for (let i = 0; i < this.fragments.length; i++) {
      const f = this.fragments[i];
      if (!f.active) continue;
      const t = f.age / f.life;
      const k = (1 - t) * (f.hot ? 1.3 : 0.9);
      const c = f.hot ? CORE_GLOW : CHITIN_GLOW;
      const speed = Math.sqrt(f.vx * f.vx + f.vy * f.vy);
      const p = f.mesh.position;
      front.push(p.x, p.y, FRONT_Z, Math.atan2(f.vy, f.vx), 0.7 + speed * 0.04, 0.55, c.r * k, c.g * k, c.b * k);
    }

    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      if (!e.active) continue;
      const t = e.age / e.life;
      const flicker = 0.75 + 0.25 * Math.sin(e.age * 23.0 + e.seed * 7.0);
      const k = (1 - t) * flicker;
      const r = (1.5 + e.hot * 0.8) * k;
      const g = (0.4 + e.hot * 1.0) * k;
      const b = (0.15 + e.hot * 0.45) * k;
      const speed = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
      front.push(e.x, e.y, FRONT_Z + 0.1, Math.atan2(e.vy, e.vx), e.size + speed * 0.03, e.size, r, g, b);
    }

    back.end();
    front.end();
    rings.end();
  }

  /** Backlight sprite behind the parts, parallax-corrected to line up with them on screen. */
  private pushBack(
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
    if (!this.fxBack) return;
    const f = (this.camDist + z) / this.camDist;
    this.fxBack.push(
      this.camX + (x - this.camX) * f,
      this.camY + (y - this.camY) * f,
      z,
      angle,
      length * f,
      width * f,
      r,
      g,
      b
    );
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
    for (let i = 0; i < this.embers.length; i++) this.embers[i].active = false;
    this.blastAge = -1;
    if (this.fxBack) this.fxBack.clear();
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
    if (this.fxBack) {
      this.fxBack.dispose();
      this.fxBack = null;
    }
    if (this.fxFront) {
      this.fxFront.dispose();
      this.fxFront = null;
    }
    if (this.fxRings) {
      this.fxRings.dispose();
      this.fxRings = null;
    }
    this.embers = [];
  }
}

/**
 * Per-kind flight tuning. High drag makes the break "pop" open fast and then drift in the
 * slow-motion cinematic: displacement approaches speed / drag, so a part travels ~3-5 m in
 * the first 0.1 s of sim time and settles ~8-13 m out.
 */
const PART_TUNING: Record<PartKind, { speedMin: number; speedMax: number; drag: number; spin: number; pop: number; glow: number }> = {
  leg: { speedMin: 42, speedMax: 68, drag: 5.0, spin: 9, pop: 1.5, glow: 1.0 },
  eye: { speedMin: 34, speedMax: 56, drag: 4.6, spin: 4, pop: 1.1, glow: 1.0 },
  mark: { speedMin: 30, speedMax: 42, drag: 4.6, spin: 6, pop: 1.3, glow: 0.9 },
  body: { speedMin: 14, speedMax: 24, drag: 4.2, spin: 2.6, pop: 0.85, glow: 0.8 }
};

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

/** Local-space glow footprint of a part root: bounding centre, long half-axis and half width. */
function measureFootprint(node: BABYLON.TransformNode): {
  center: BABYLON.Vector3;
  axis: BABYLON.Vector3;
  halfWidth: number;
} {
  if (node instanceof BABYLON.AbstractMesh) {
    const bb = node.getBoundingInfo().boundingBox;
    const c = bb.center.clone();
    const e = bb.extendSize;
    let axis: BABYLON.Vector3;
    let halfWidth: number;
    if (e.y >= e.x && e.y >= e.z) {
      axis = new BABYLON.Vector3(0, e.y, 0);
      halfWidth = Math.max(e.x, e.z);
    } else if (e.x >= e.z) {
      axis = new BABYLON.Vector3(e.x, 0, 0);
      halfWidth = Math.max(e.y, e.z);
    } else {
      axis = new BABYLON.Vector3(0, 0, e.z);
      halfWidth = Math.max(e.x, e.y);
    }
    return { center: c, axis, halfWidth };
  }
  return { center: BABYLON.Vector3.Zero(), axis: new BABYLON.Vector3(0, 0.5, 0), halfWidth: 0.4 };
}
