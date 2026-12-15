import { getWeaverStingerTip, SubscriptionTracker } from "../../core/utils/EngineUtils";
import { ISystem } from "../../contracts/ISystem";
import { SystemPhase } from "../../contracts/SystemPhase";
import {
  TransformComponent,
  TetherComponent,
  TetherStrainComponent
} from "../../core/ecs/Components";
import { SystemContext } from "../../core/engine/SystemContext";
import { VISUAL_JUICE_CONFIG, ARENA_CONFIG, GAMEPLAY_TUNING } from "../../core/engine/ArenaConfig";
import { GameEvent } from "../../core/events/GameEvents";
import { GlowRibbon } from "./GlowRibbon";
import { GlowSpriteBatch } from "./GlowSpriteBatch";
import { TetherStrandRibbons } from "../../visual/mesh/TetherStrandRibbons";
import { getLarvaHeadCenterY } from "../../visual/mesh/PlayerSilkVisualFactory";
import * as BABYLON from "@babylonjs/core";

/** Larva-local Y where the strand enters the larva (its scaled head centre). */
const LARVA_TETHER_ATTACH_Y = getLarvaHeadCenterY(
  ARENA_CONFIG.ENTITY.PLAYER_HEIGHT,
  ARENA_CONFIG.ENTITY.PLAYER_RADIUS
);

/** Tension stage thresholds (mirrors the HUD tension bar stages). */
const STAGE2_TENSION = 0.427;
const STAGE3_TENSION = 0.8;

/** Stage palette (linear RGB). Silk-white slack, amber taut, hot magenta-red overload. */
const SILK_COLOR = { r: 0.93, g: 0.91, b: 1.0 };
const AMBER_COLOR = { r: 1.0, g: 0.6, b: 0.1 };
const OVERLOAD_COLOR = { r: 1.0, g: 0.1, b: 0.34 };
const MAGENTA_COLOR = { r: 1.0, g: 0.12, b: 0.66 };
const DEW_COLOR = { r: 0.86, g: 0.96, b: 1.0 };
const SPARK_COLOR = { r: 1.7, g: 0.8, b: 1.25 };

/**
 * Silk under strain, not a beam: a thin bright core, three twisted fibres that separate and
 * fray as tension rises, beaded dew catching light, and pulsing glows only at the stressed
 * points. Thickness grows through the braid opening up, never through a fat cylinder.
 */
const CORE_POINTS = 41;
const CORE_RADIUS_SLACK = 0.04;
const CORE_RADIUS_TAUT = 0.045;
const CORE_RADIUS_OVERLOAD = 0.05;

const FIBRE_COUNT = 3;
const FIBRE_POINTS = 112;
const FIBRE_HALF_WIDTH = 0.042;
const FIBRE_SEP_SLACK = 0.028;
const FIBRE_SEP_TAUT = 0.07;
const FIBRE_SEP_OVERLOAD = 0.15;
const FRAY_TAUT = 0.07;
const FRAY_OVERLOAD = 0.2;
/** Metres of strand per full twist of the braid. */
const TWIST_WAVELENGTH = 2.2;
/** Fibres converge onto the core over this fraction of the span at each end. */
const FIBRE_END_PIN = 0.06;

/** Where the strand is stressed (fray + glow), 0 = spinneret, 1 = larva. */
const STRESS_POINTS: readonly number[] = [0.13, 0.56, 0.87];
const STRESS_WIDTH = 0.055;
/** Where each successive tether-strain strike snaps a fibre. */
const BREAK_POINTS: readonly number[] = [0.56, 0.22, 0.8];

const DEW_COUNT = 9;
const DEW_OFFSETS: readonly number[] = [0.012, -0.018, 0.02, -0.01, 0.016, -0.022, 0.008, -0.014, 0.018];
const DEW_SIZES: readonly number[] = [0.32, 0.25, 0.38, 0.27, 0.34, 0.24, 0.36, 0.26, 0.3];

/** Narrow soft sheath: carries the stage colour into the bloom without reading as a beam. */
const GLOW_HALF_WIDTH_SLACK = 0.11;
const GLOW_HALF_WIDTH_TAUT = 0.17;
const GLOW_HALF_WIDTH_OVERLOAD = 0.24;
const GLOW_INTENSITY_SLACK = 0.22;
const GLOW_INTENSITY_TAUT = 0.42;
const GLOW_INTENSITY_OVERLOAD = 0.62;

/** Rope sits slightly in front of the actors so it is never swallowed by their meshes. */
const STRAND_Z_BIAS = -0.45;

const SNAP_POINTS = 13;
const FIBRE_SNAP_TIME = 0.75;
const SNAP_SPARK_TIME = 0.5;
const SNAP_SPARKS = 10;
const BREAK_BURST_TIME = 0.6;
const BREAK_SPARKS = 16;
const MAX_FIBRE_SNAPS = 2;

/** Deterministic per-index hash in [0, 1) (no Math.random in the render path). */
function hash01(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function smooth01(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

interface FibreSnapFx {
  active: boolean;
  fibre: number;
  s: number;
  t: number;
  seed: number;
}

export class TetherVisualizerSystem implements ISystem {
  readonly phase = SystemPhase.RenderSync;

  private readonly MAX_SAG = VISUAL_JUICE_CONFIG.TETHER_ROPE.MAX_SAG;

  private tetherMesh: BABYLON.Mesh | null = null;
  private tetherMeshAnchor: BABYLON.Mesh | null = null;
  private tetherMeshPlayer: BABYLON.Mesh | null = null;
  private tetherMat: BABYLON.PBRMaterial | null = null;
  private glowRibbon: GlowRibbon | null = null;
  private fibres: TetherStrandRibbons | null = null;
  private dots: GlowSpriteBatch | null = null;
  private shards: GlowSpriteBatch | null = null;
  private readonly _tracker = new SubscriptionTracker();

  private readonly currentColor = new BABYLON.Color3(SILK_COLOR.r, SILK_COLOR.g, SILK_COLOR.b);
  private readonly targetColor = new BABYLON.Color3(SILK_COLOR.r, SILK_COLOR.g, SILK_COLOR.b);
  private readonly fibreColor = new BABYLON.Color3(SILK_COLOR.r, SILK_COLOR.g, SILK_COLOR.b);
  private readonly targetFibreColor = new BABYLON.Color3(SILK_COLOR.r, SILK_COLOR.g, SILK_COLOR.b);
  private currentRadius = CORE_RADIUS_SLACK;
  private currentGlowHalfWidth = GLOW_HALF_WIDTH_SLACK;
  private currentGlowIntensity = GLOW_INTENSITY_SLACK;
  private currentSep = FIBRE_SEP_SLACK;
  private currentFray = 0.0;
  /** 0 = no stress glow (slack), ~0.6 taut, 1 overload. */
  private currentStress = 0.0;
  private stage = 1;

  private readonly points: BABYLON.Vector3[] = [];
  private readonly pointsAnchor: BABYLON.Vector3[] = [];
  private readonly pointsPlayer: BABYLON.Vector3[] = [];

  private readonly scratchAnchor = new BABYLON.Vector3();
  private readonly scratchPlayer = new BABYLON.Vector3();
  private readonly scratchCtrl = new BABYLON.Vector3();
  private readonly scratchP = new BABYLON.Vector3();
  private readonly localHeadTop = new BABYLON.Vector3();
  private readonly scratchQuat = new BABYLON.Quaternion();

  /** Per-frame curve shaping (wave along Z, lateral overload buzz). */
  private waveAmp = 0;
  private waveStretch: number = VISUAL_JUICE_CONFIG.TETHER_ROPE.WAVINESS_STRETCH;
  private reelPhase = 0;
  private buzz = 0;
  private perpX = 0;
  private perpY = 0;
  private twistTurns = 2;
  private tanX = 0;
  private tanY = -1;

  /** Tether-strain damage: which fibres are still whole, where the snapped ones broke. */
  private readonly fibreIntact: boolean[] = [true, true, true];
  private readonly fibreBreakS: number[] = [0.5, 0.5, 0.5];
  private readonly snaps: FibreSnapFx[] = [];
  private lastStrikes = 0;

  private isSnapped = false;
  private snapTimer = 0.0;
  private breakT = -1;
  private clock = 0.0;
  private readonly maxSnapDuration = VISUAL_JUICE_CONFIG.TETHER_ROPE.MAX_SNAP_DURATION_SECONDS;

  constructor(private context: SystemContext) {
    for (let i = 0; i < CORE_POINTS; i++) {
      this.points.push(new BABYLON.Vector3(0, 0, 0));
    }
    for (let i = 0; i < SNAP_POINTS; i++) {
      this.pointsAnchor.push(new BABYLON.Vector3(0, 0, 0));
      this.pointsPlayer.push(new BABYLON.Vector3(0, 0, 0));
    }
    for (let i = 0; i < MAX_FIBRE_SNAPS; i++) {
      this.snaps.push({ active: false, fibre: 0, s: 0.5, t: 0, seed: 0 });
    }
  }

  public init(): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;

    // Unlit and unclamped: the core is a light source in a dark shaft (HDR feeds the bloom).
    this.tetherMat = new BABYLON.PBRMaterial("tetherMat", scene);
    this.tetherMat.unlit = true;
    this.tetherMat.albedoColor = new BABYLON.Color3(0, 0, 0);
    this.tetherMat.metallic = 0;
    this.tetherMat.roughness = 1;
    this.tetherMat.emissiveColor = new BABYLON.Color3(SILK_COLOR.r, SILK_COLOR.g, SILK_COLOR.b);
    this.tetherMat.fogEnabled = false;

    const tubeOptions = (path: BABYLON.Vector3[]) => ({
      path,
      radius: CORE_RADIUS_SLACK,
      tessellation: 6,
      cap: BABYLON.Mesh.NO_CAP,
      updatable: true
    });

    this.tetherMesh = BABYLON.MeshBuilder.CreateTube("tetherTube", tubeOptions(this.points), scene);
    this.tetherMesh.material = this.tetherMat;
    this.tetherMesh.isPickable = false;
    this.tetherMesh.alwaysSelectAsActiveMesh = true;

    this.tetherMeshAnchor = BABYLON.MeshBuilder.CreateTube(
      "tetherTubeAnchor",
      tubeOptions(this.pointsAnchor),
      scene
    );
    this.tetherMeshAnchor.material = this.tetherMat;
    this.tetherMeshAnchor.isPickable = false;
    this.tetherMeshAnchor.alwaysSelectAsActiveMesh = true;
    this.tetherMeshAnchor.setEnabled(false);

    this.tetherMeshPlayer = BABYLON.MeshBuilder.CreateTube(
      "tetherTubePlayer",
      tubeOptions(this.pointsPlayer),
      scene
    );
    this.tetherMeshPlayer.material = this.tetherMat;
    this.tetherMeshPlayer.isPickable = false;
    this.tetherMeshPlayer.alwaysSelectAsActiveMesh = true;
    this.tetherMeshPlayer.setEnabled(false);

    this.glowRibbon = new GlowRibbon("tetherGlow", scene, CORE_POINTS, 6.0);
    this.fibres = new TetherStrandRibbons(
      "tetherFibres",
      scene,
      FIBRE_COUNT + MAX_FIBRE_SNAPS * 2,
      FIBRE_POINTS
    );
    this.dots = new GlowSpriteBatch("tetherDots", scene, 40, "dot", false);
    this.shards = new GlowSpriteBatch("tetherShards", scene, 72, "shard", false);

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.resetDamage();
        this.isSnapped = false;
        this.snapTimer = 0.0;
        this.breakT = -1;
      })
    );
  }

  private resetDamage(): void {
    for (let i = 0; i < FIBRE_COUNT; i++) this.fibreIntact[i] = true;
    for (let i = 0; i < this.snaps.length; i++) this.snaps[i].active = false;
    this.lastStrikes = 0;
  }

  /** A tether-strain strike landed: the next whole fibre visibly snaps at a stress point. */
  private onStrike(strikeIndex: number, attached: boolean): void {
    if (!attached) return;
    let fibre = -1;
    for (let i = 0; i < FIBRE_COUNT; i++) {
      if (this.fibreIntact[i]) {
        fibre = i;
        break;
      }
    }
    if (fibre < 0) return;
    this.fibreIntact[fibre] = false;
    const s = BREAK_POINTS[strikeIndex % BREAK_POINTS.length];
    this.fibreBreakS[fibre] = s;
    let slot = this.snaps[0];
    for (let i = 0; i < this.snaps.length; i++) {
      if (!this.snaps[i].active) {
        slot = this.snaps[i];
        break;
      }
      if (this.snaps[i].t > slot.t) slot = this.snaps[i];
    }
    slot.active = true;
    slot.fibre = fibre;
    slot.s = s;
    slot.t = 0;
    slot.seed = strikeIndex * 17 + 3;
  }

  public update(dt: number): void {
    this.clock += dt;

    const tethers = this.context.stores.get<TetherComponent>("tether");
    const tether = tethers.get(this.context.refs.player);
    if (!tether) return;

    const strain = this.context.stores
      .get<TetherStrainComponent>("tetherStrain")
      .get(this.context.refs.player);
    const strikes = strain ? strain.damageCount ?? 0 : 0;
    if (strikes < this.lastStrikes) this.resetDamage();
    if (strikes > this.lastStrikes) {
      for (let k = this.lastStrikes; k < strikes; k++) this.onStrike(k, tether.isAttached);
      this.lastStrikes = strikes;
    }

    if (!tether.isAttached) {
      if (!this.isSnapped) {
        this.isSnapped = true;
        this.snapTimer = 0.0;
        this.breakT = 0.0;
      }
      this.snapTimer = Math.min(this.maxSnapDuration, this.snapTimer + dt);
    } else {
      this.isSnapped = false;
      this.snapTimer = 0.0;
    }
    if (this.breakT >= 0) {
      this.breakT += dt;
      if (this.breakT > BREAK_BURST_TIME) this.breakT = -1;
    }
    for (let i = 0; i < this.snaps.length; i++) {
      const fx = this.snaps[i];
      if (!fx.active) continue;
      fx.t += dt / FIBRE_SNAP_TIME;
      if (fx.t >= 1) fx.active = false;
    }

    const tension = Math.max(0, Math.min(1.0, tether.tension));
    let radius: number;
    let glowHalf: number;
    let glowIntensity: number;
    let sep: number;
    let fray: number;
    let stress: number;

    if (tension >= STAGE3_TENSION) {
      this.stage = 3;
      const p = Math.min(1, (tension - STAGE3_TENSION) / (1.0 - STAGE3_TENSION));
      const pulse = 0.5 + 0.5 * Math.sin(this.clock * 15.0);
      // Hot magenta-red core, pushed toward white so it reads as a lit thread.
      const k = 0.12 + 0.1 * pulse;
      const hot = 1.6 + 0.35 * pulse;
      this.targetColor.set(
        (OVERLOAD_COLOR.r + (1 - OVERLOAD_COLOR.r) * k) * hot,
        (OVERLOAD_COLOR.g + (1 - OVERLOAD_COLOR.g) * k) * hot,
        (OVERLOAD_COLOR.b + (1 - OVERLOAD_COLOR.b) * k) * hot
      );
      this.mixInto(this.targetFibreColor, SILK_COLOR, OVERLOAD_COLOR, 0.84, 1.55);
      radius = CORE_RADIUS_OVERLOAD + p * 0.006;
      glowHalf = GLOW_HALF_WIDTH_OVERLOAD + p * 0.05 + pulse * 0.03;
      glowIntensity = GLOW_INTENSITY_OVERLOAD + p * 0.2 + pulse * 0.12;
      sep = FIBRE_SEP_OVERLOAD + p * 0.05 + pulse * 0.012;
      fray = FRAY_OVERLOAD + p * 0.08;
      stress = 1.0;
    } else if (tension >= STAGE2_TENSION) {
      this.stage = 2;
      const p = (tension - STAGE2_TENSION) / (STAGE3_TENSION - STAGE2_TENSION);
      // Amber deepens toward orange as the strand approaches overload.
      const g = AMBER_COLOR.g - p * 0.14;
      this.targetColor.set(
        (AMBER_COLOR.r + (1 - AMBER_COLOR.r) * 0.3) * 1.2,
        (g + (1 - g) * 0.3) * 1.2,
        (AMBER_COLOR.b + (1 - AMBER_COLOR.b) * 0.3) * 1.2
      );
      this.mixInto(this.targetFibreColor, SILK_COLOR, AMBER_COLOR, 0.8, 1.25);
      radius = CORE_RADIUS_TAUT + p * 0.004;
      glowHalf = GLOW_HALF_WIDTH_TAUT + p * 0.05;
      glowIntensity = GLOW_INTENSITY_TAUT + p * 0.15;
      sep = FIBRE_SEP_TAUT + p * 0.04;
      fray = FRAY_TAUT * (0.3 + 0.7 * p);
      stress = 0.45 + 0.25 * p;
    } else {
      this.stage = 1;
      const p = tension / STAGE2_TENSION;
      this.targetColor.set(SILK_COLOR.r * 1.05, SILK_COLOR.g * 1.05, SILK_COLOR.b * 1.05);
      this.targetFibreColor.set(SILK_COLOR.r * 0.92, SILK_COLOR.g * 0.92, SILK_COLOR.b * 0.92);
      radius = CORE_RADIUS_SLACK + p * 0.004;
      glowHalf = GLOW_HALF_WIDTH_SLACK + p * 0.03;
      glowIntensity = GLOW_INTENSITY_SLACK + p * 0.08;
      sep = FIBRE_SEP_SLACK + p * 0.015;
      fray = 0.0;
      stress = 0.0;
    }
    // Every strike leaves the surviving fibres more frayed.
    fray += 0.05 * Math.min(3, strikes) * (this.stage >= 2 ? 1.0 : 0.4);

    // Fast but not instant: stage changes land within ~0.1 s and never flicker.
    const k = 1.0 - Math.exp(-dt * 16.0);
    BABYLON.Color3.LerpToRef(this.currentColor, this.targetColor, k, this.currentColor);
    BABYLON.Color3.LerpToRef(this.fibreColor, this.targetFibreColor, k, this.fibreColor);
    this.currentRadius += (radius - this.currentRadius) * k;
    this.currentGlowHalfWidth += (glowHalf - this.currentGlowHalfWidth) * k;
    this.currentGlowIntensity += (glowIntensity - this.currentGlowIntensity) * k;
    this.currentSep += (sep - this.currentSep) * k;
    this.currentFray += (fray - this.currentFray) * k;
    this.currentStress += (stress - this.currentStress) * k;

    if (this.tetherMat) {
      this.tetherMat.emissiveColor.copyFrom(this.currentColor);
    }
  }

  private mixInto(
    out: BABYLON.Color3,
    a: { r: number; g: number; b: number },
    b: { r: number; g: number; b: number },
    t: number,
    gain: number
  ): void {
    out.set(
      (a.r + (b.r - a.r) * t) * gain,
      (a.g + (b.g - a.g) * t) * gain,
      (a.b + (b.b - a.b) * t) * gain
    );
  }

  /** Player attachment point from the larva's freshly computed world transform. */
  private resolvePlayerAttach(pTrans: TransformComponent, alpha: number): void {
    const pNode = this.context.visualQuery.getTransformNode(this.context.refs.player);
    if (pNode) {
      // The cached world matrix is only refreshed by scene.render(); recompute it here so the
      // strand always ends on the larva as it is drawn this frame (never on a stale pose).
      const parent = pNode.parent;
      if (parent instanceof BABYLON.TransformNode) parent.computeWorldMatrix(true);
      const world = pNode.computeWorldMatrix(true);
      this.localHeadTop.set(0, LARVA_TETHER_ATTACH_Y, 0);
      BABYLON.Vector3.TransformCoordinatesToRef(this.localHeadTop, world, this.scratchPlayer);
    } else {
      const px = pTrans.prevX + (pTrans.x - pTrans.prevX) * alpha;
      const py = pTrans.prevY + (pTrans.y - pTrans.prevY) * alpha;
      this.scratchPlayer.set(px, py + LARVA_TETHER_ATTACH_Y, 0);
    }
  }

  /** Weaver spinneret (stinger tip) from the Weaver's interpolated node pose. */
  private resolveAnchor(tether: TetherComponent): void {
    const wNode = this.context.visualQuery.getTransformNode(this.context.refs.weaver);
    if (wNode && wNode.isEnabled()) {
      const rot = wNode.rotationQuaternion;
      if (rot) {
        this.scratchQuat.copyFrom(rot);
      } else {
        BABYLON.Quaternion.FromEulerAnglesToRef(
          wNode.rotation.x,
          wNode.rotation.y,
          wNode.rotation.z,
          this.scratchQuat
        );
      }
      const tip = getWeaverStingerTip(
        wNode.position.x,
        wNode.position.y,
        wNode.position.z,
        this.scratchQuat.x,
        this.scratchQuat.y,
        this.scratchQuat.z,
        this.scratchQuat.w,
        ARENA_CONFIG.ENTITY.WEAVER_RADIUS,
        1.0
      );
      this.scratchAnchor.copyFrom(tip);
    } else {
      this.scratchAnchor.set(tether.anchorX, tether.anchorY, tether.anchorZ);
    }
  }

  private hideAll(): void {
    if (this.tetherMesh && this.tetherMesh.isEnabled(false)) this.tetherMesh.setEnabled(false);
    if (this.tetherMeshAnchor && this.tetherMeshAnchor.isEnabled(false)) this.tetherMeshAnchor.setEnabled(false);
    if (this.tetherMeshPlayer && this.tetherMeshPlayer.isEnabled(false)) this.tetherMeshPlayer.setEnabled(false);
    if (this.glowRibbon) this.glowRibbon.clear();
    if (this.fibres) this.fibres.clear();
    if (this.dots) this.dots.clear();
    if (this.shards) this.shards.clear();
  }

  public render(alpha: number): void {
    if (
      !this.tetherMesh ||
      !this.tetherMat ||
      !this.tetherMeshAnchor ||
      !this.tetherMeshPlayer ||
      !this.glowRibbon ||
      !this.fibres ||
      !this.dots ||
      !this.shards
    )
      return;

    // Title world: the title screen hangs its own larva; the in-world strand waits for the match.
    if (!this.context.runtime.gameStarted) {
      this.hideAll();
      return;
    }

    const transforms = this.context.stores.get<TransformComponent>("transform");
    const tethers = this.context.stores.get<TetherComponent>("tether");

    const pTrans = transforms.get(this.context.refs.player);
    const tether = tethers.get(this.context.refs.player);
    if (!pTrans || !tether) {
      this.hideAll();
      return;
    }

    this.resolvePlayerAttach(pTrans, alpha);
    this.resolveAnchor(tether);
    this.scratchPlayer.z += STRAND_Z_BIAS;
    this.scratchAnchor.z += STRAND_Z_BIAS;

    if (tether.isAttached) {
      this.renderAttached(tether);
    } else {
      this.renderSnapped(tether);
    }
  }

  // ── Curve evaluation ───────────────────────────────────────────────────────

  /** Quadratic Bezier spinneret -> sag control -> larva, plus the Z wave and overload buzz. */
  private evalCenter(s: number, out: BABYLON.Vector3): void {
    const a = this.scratchAnchor;
    const c = this.scratchCtrl;
    const p = this.scratchPlayer;
    const s1 = 1 - s;
    out.x = s1 * s1 * a.x + 2 * s1 * s * c.x + s * s * p.x;
    out.y = s1 * s1 * a.y + 2 * s1 * s * c.y + s * s * p.y;
    out.z = s1 * s1 * a.z + 2 * s1 * s * c.z + s * s * p.z;
    // Endpoints stay pinned: wave and buzz vanish at the spinneret and the larva.
    const pin = Math.sin(s * Math.PI);
    out.z += Math.sin(s * Math.PI * this.waveStretch + this.clock * 5.0 + this.reelPhase) * this.waveAmp * pin;
    if (this.buzz > 0) {
      const b = Math.sin(s * Math.PI * 7.0 + this.clock * 95.0) * this.buzz * pin;
      out.x += this.perpX * b;
      out.y += this.perpY * b;
    }
  }

  /** Unit tangent (XY) of the Bezier at s, into tanX/tanY. */
  private evalTangent(s: number): void {
    const a = this.scratchAnchor;
    const c = this.scratchCtrl;
    const p = this.scratchPlayer;
    let tx = 2 * (1 - s) * (c.x - a.x) + 2 * s * (p.x - c.x);
    let ty = 2 * (1 - s) * (c.y - a.y) + 2 * s * (p.y - c.y);
    const l = Math.sqrt(tx * tx + ty * ty);
    if (l > 1e-5) {
      tx /= l;
      ty /= l;
    } else {
      tx = 0;
      ty = -1;
    }
    this.tanX = tx;
    this.tanY = ty;
  }

  private stressEnv(s: number): number {
    let e = 0;
    for (let i = 0; i < STRESS_POINTS.length; i++) {
      const d = (s - STRESS_POINTS[i]) / STRESS_WIDTH;
      e += Math.exp(-d * d);
    }
    return Math.min(1, e);
  }

  // ── Attached: core + braid + dew + stress glows ───────────────────────────

  private renderAttached(tether: TetherComponent): void {
    const mesh = this.tetherMesh!;
    mesh.setEnabled(true);
    this.tetherMeshAnchor!.setEnabled(false);
    this.tetherMeshPlayer!.setEnabled(false);

    const tension = Math.max(0, Math.min(1.0, tether.tension));
    const cfg = VISUAL_JUICE_CONFIG.TETHER_ROPE;
    const reelConfig = GAMEPLAY_TUNING.REEL;
    const isSweetSpot =
      tension >= reelConfig.SWEET_SPOT_MIN && tension <= reelConfig.SWEET_SPOT_MAX;
    const t = this.clock;

    let vibAmp = 0;
    if (tension > cfg.TENSION_VIB_THRESHOLD) {
      vibAmp = (tension - cfg.TENSION_VIB_THRESHOLD) * cfg.TENSION_VIB_AMP;
      if (tension >= 0.95) vibAmp *= cfg.TENSION_VIB_HIGH_TENSION_MULT;
    }
    const vibFreq = tension >= 0.95 ? 60.0 : 25.0;
    const vibOffset = Math.sin(t * vibFreq) * vibAmp;

    const midX = (this.scratchAnchor.x + this.scratchPlayer.x) * 0.5;
    const midY = (this.scratchAnchor.y + this.scratchPlayer.y) * 0.5;

    let sag = this.MAX_SAG * (1.0 - tension) + vibOffset;
    if (tension < 0.4) {
      sag *= cfg.SAG_LOW_TENSION_MULT;
    } else if (isSweetSpot) {
      sag *= cfg.SAG_SWEET_SPOT_MULT;
    }
    if (tether.reelVelocity < 0) {
      sag *= Math.max(cfg.SAG_REEL_IN_MIN, 1.0 - Math.abs(tether.reelVelocity) / reelConfig.IN_SPEED);
    } else if (tether.reelVelocity > 0) {
      sag *= 1.0 + (tether.reelVelocity / reelConfig.OUT_SPEED) * cfg.SAG_REEL_OUT_MULT;
    }
    // Never sag more than the span allows, so the strand can't loop below the larva.
    const spanX = this.scratchPlayer.x - this.scratchAnchor.x;
    const spanY = this.scratchPlayer.y - this.scratchAnchor.y;
    const span = Math.sqrt(spanX * spanX + spanY * spanY);
    sag = Math.min(sag, span * 0.45);

    this.scratchCtrl.set(midX, midY - sag, this.scratchAnchor.z);

    this.reelPhase = tether.reelVelocity !== 0 ? t * 20.0 * Math.sign(tether.reelVelocity) : 0;
    let waveAmp = cfg.WAVINESS_AMP;
    if (tension < 0.4) waveAmp *= cfg.WAVE_LOW_TENSION_MULT;
    else if (isSweetSpot) waveAmp *= cfg.WAVE_SWEET_SPOT_MULT;
    else if (tension >= 0.95) waveAmp *= cfg.WAVE_HIGH_TENSION_MULT;
    this.waveAmp = waveAmp;
    this.waveStretch = cfg.WAVINESS_STRETCH;

    // Overload shiver: a lateral standing wave, deterministic (no Math.random).
    this.buzz = this.stage === 3 ? 0.04 + (tension - STAGE3_TENSION) * 0.2 : 0;
    this.perpX = span > 1e-4 ? -spanY / span : 0;
    this.perpY = span > 1e-4 ? spanX / span : 0;
    this.twistTurns = Math.max(1.5, Math.min(14, span / TWIST_WAVELENGTH));

    // ── Thin bright core (continuous spinneret -> larva) ──
    const n = CORE_POINTS - 1;
    for (let i = 0; i <= n; i++) this.evalCenter(i / n, this.points[i]);
    BABYLON.MeshBuilder.CreateTube("tetherTube", {
      path: this.points,
      radius: this.currentRadius,
      tessellation: 6,
      cap: BABYLON.Mesh.NO_CAP,
      instance: mesh
    });

    // ── Narrow sheath: brightest and widest at the stressed points ──
    const ribbon = this.glowRibbon!;
    const c = this.currentColor;
    const gi = this.currentGlowIntensity;
    const stressPulse = 0.5 + 0.5 * Math.sin(t * (this.stage === 3 ? 15.0 : 9.0));
    const stressBoost = this.currentStress * (0.6 + 1.0 * stressPulse);
    ribbon.begin();
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const fade = 0.55 + 0.45 * Math.sin(s * Math.PI);
      const st = this.stressEnv(s) * stressBoost;
      const pt = this.points[i];
      const bright = gi * fade * (1.0 + st);
      ribbon.addPoint(
        pt.x,
        pt.y,
        pt.z + 0.05,
        this.currentGlowHalfWidth * (0.7 + 0.3 * fade) * (1.0 + 0.5 * st),
        c.r * bright,
        c.g * bright,
        c.b * bright
      );
    }
    ribbon.end();

    // ── Twisted fibres (intact ones whole, a freshly struck one recoiling in two halves) ──
    const fibres = this.fibres!;
    fibres.begin();
    for (let f = 0; f < FIBRE_COUNT; f++) {
      if (this.fibreIntact[f]) this.emitFibre(f, 0, 1, null, 0);
    }
    for (let i = 0; i < this.snaps.length; i++) {
      const fx = this.snaps[i];
      if (!fx.active) continue;
      const gap = 0.006 + 0.05 * (1 - (1 - fx.t) * (1 - fx.t));
      this.emitFibre(fx.fibre, 0, Math.max(0, fx.s - gap), fx, 1);
      this.emitFibre(fx.fibre, Math.min(1, fx.s + gap), 1, fx, -1);
    }
    fibres.end();

    const dots = this.dots!;
    const shards = this.shards!;
    dots.begin();
    shards.begin();
    this.emitDew();
    this.emitStress(stressPulse);
    this.emitStubsAndSparks();

    // Small bright knots where the strand meets the spinneret and the larva.
    const knotSize = 0.3 + this.currentGlowHalfWidth * 0.8;
    const knotI = 0.5 + gi * 0.5;
    dots.push(
      this.scratchAnchor.x,
      this.scratchAnchor.y,
      this.scratchAnchor.z - 0.05,
      0,
      knotSize,
      knotSize,
      c.r * knotI,
      c.g * knotI,
      c.b * knotI
    );
    dots.push(
      this.scratchPlayer.x,
      this.scratchPlayer.y,
      this.scratchPlayer.z - 0.05,
      0,
      knotSize * 0.8,
      knotSize * 0.8,
      c.r * knotI,
      c.g * knotI,
      c.b * knotI
    );
    dots.end();
    shards.end();
  }

  /**
   * One fibre of the braid over [sFrom, sTo]. With `fx`, the fibre is mid-snap: the loose
   * end near the break curls away (`side` +1 = spinneret half, -1 = larva half), retracts
   * and fades.
   */
  private emitFibre(
    f: number,
    sFrom: number,
    sTo: number,
    fx: FibreSnapFx | null,
    side: number
  ): void {
    const fibres = this.fibres!;
    const range = sTo - sFrom;
    if (range <= 0.004) return;
    if (!fibres.beginStrip()) return;
    const count = Math.max(2, Math.min(FIBRE_POINTS, Math.round(range * (FIBRE_POINTS - 1)) + 1));
    const fc = this.fibreColor;
    const phase0 = (f * Math.PI * 2) / FIBRE_COUNT;
    const turns = this.twistTurns * Math.PI * 2;
    const spin = this.clock * (0.9 + 0.8 * this.currentStress);
    const p = this.scratchP;
    let ease = 0;
    let fade = 1;
    if (fx) {
      ease = 1 - (1 - fx.t) * (1 - fx.t);
      fade = Math.pow(1 - fx.t, 1.3);
    }
    for (let j = 0; j < count; j++) {
      const s = sFrom + range * (j / (count - 1));
      this.evalCenter(s, p);
      this.evalTangent(s);
      const px = -this.tanY;
      const py = this.tanX;
      const theta = phase0 + s * turns + spin;
      const env = smooth01(s / FIBRE_END_PIN) * smooth01((1 - s) / FIBRE_END_PIN);
      const stress = this.stressEnv(s);
      const jitter = 0.7 + 0.3 * Math.sin(this.clock * 23.0 + f * 2.1 + s * 47.0);
      const sep = env * (this.currentSep + this.currentFray * stress * jitter);
      const lat = sep * Math.sin(theta);
      const ct = Math.cos(theta);
      let x = p.x + px * lat;
      let y = p.y + py * lat;
      const z = p.z + sep * ct * 0.5;
      let a = 1.0;
      if (fx) {
        const d = Math.abs(s - fx.s);
        const w = Math.max(0, 1 - d / 0.2);
        const w2 = w * w;
        const curl = (0.55 + 0.45 * Math.sin(fx.t * Math.PI * 3.0)) * (1 - fx.t * 0.5) * 0.85 * w2;
        x += px * side * curl - this.tanX * side * 0.55 * ease * w2;
        y += py * side * curl - this.tanY * side * 0.55 * ease * w2;
        a = fade;
      }
      // Front-facing turns of the twist catch more light: reads as a braid, not a tube.
      const glint = (0.68 + 0.32 * ct) * (1.0 + 0.45 * stress * this.currentStress);
      fibres.addPoint(
        x,
        y,
        z,
        FIBRE_HALF_WIDTH * (0.85 + 0.15 * ct),
        fc.r * glint,
        fc.g * glint,
        fc.b * glint,
        a
      );
    }
  }

  /** Dew beads riding the strand; a glint sweeps along them like light catching water. */
  private emitDew(): void {
    const dots = this.dots!;
    const p = this.scratchP;
    const fc = this.fibreColor;
    const sweep = ((this.clock * 0.24) % 1.4) - 0.2;
    for (let i = 0; i < DEW_COUNT; i++) {
      const s = (i + 0.5) / DEW_COUNT + DEW_OFFSETS[i];
      this.evalCenter(s, p);
      if (this.stage === 3) {
        // Overload shakes the beads.
        const shake = Math.sin(this.clock * 71.0 + i * 2.3) * 0.045;
        p.x += this.perpX * shake;
        p.y += this.perpY * shake;
      }
      const d = (s - sweep) * 7.0;
      const glint = Math.exp(-d * d);
      const twinkle = 0.5 + 0.5 * Math.sin(this.clock * 3.1 + i * 1.7);
      const size = DEW_SIZES[i] * (1.0 + 0.35 * glint);
      const I = 0.5 + 0.3 * twinkle + 1.4 * glint;
      dots.push(
        p.x,
        p.y,
        p.z - 0.08,
        0,
        size,
        size,
        (DEW_COLOR.r * 0.75 + fc.r * 0.25) * I,
        (DEW_COLOR.g * 0.75 + fc.g * 0.25) * I,
        (DEW_COLOR.b * 0.75 + fc.b * 0.25) * I
      );
    }
  }

  /** Pulsing amber -> hot-magenta glows and broken filament hairs at the stressed points. */
  private emitStress(pulse: number): void {
    const stress = this.currentStress;
    if (stress < 0.02) return;
    const dots = this.dots!;
    const shards = this.shards!;
    const p = this.scratchP;
    const fc = this.fibreColor;
    const overload = this.stage === 3;
    for (let k = 0; k < STRESS_POINTS.length; k++) {
      const sk = STRESS_POINTS[k];
      this.evalCenter(sk, p);
      const ph = 0.5 + 0.5 * Math.sin(this.clock * (overload ? 15.0 : 9.0) + k * 1.9);
      let r: number;
      let g: number;
      let b: number;
      let size: number;
      if (overload) {
        const m = 0.25 + 0.75 * ph;
        const I = (1.25 + 0.85 * ph) * stress;
        r = (AMBER_COLOR.r + (MAGENTA_COLOR.r - AMBER_COLOR.r) * m) * I;
        g = (AMBER_COLOR.g + (MAGENTA_COLOR.g - AMBER_COLOR.g) * m) * I;
        b = (AMBER_COLOR.b + (MAGENTA_COLOR.b - AMBER_COLOR.b) * m) * I;
        size = 1.05 + 0.6 * ph;
      } else {
        const I = (0.75 + 0.5 * ph) * stress;
        r = AMBER_COLOR.r * I;
        g = AMBER_COLOR.g * I;
        b = AMBER_COLOR.b * I;
        size = 0.7 + 0.3 * ph;
      }
      dots.push(p.x, p.y, p.z - 0.02, 0, size, size, r, g, b);

      // Broken filament hairs sticking out of the fraying braid.
      const hairs = (overload ? 4 : 2) + Math.min(2, this.lastStrikes);
      for (let h = 0; h < hairs; h++) {
        const sh = sk + (h - (hairs - 1) * 0.5) * 0.014;
        this.evalCenter(sh, p);
        this.evalTangent(sh);
        const hs = h % 2 === 0 ? 1 : -1;
        const rnd = hash01(k * 13 + h);
        const ang = Math.atan2(this.tanY, this.tanX) + hs * (0.5 + 0.45 * rnd);
        const len =
          (0.2 + 0.2 * rnd) * (0.8 + 0.2 * Math.sin(this.clock * 31.0 + h * 1.3)) * (0.5 + 0.5 * stress);
        const off = this.currentSep + this.currentFray * 0.6 + 0.04;
        const bx = p.x - this.tanY * hs * off;
        const by = p.y + this.tanX * hs * off;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const hi = 1.05 + 0.25 * pulse;
        shards.push(bx + ca * len * 0.5, by + sa * len * 0.5, p.z - 0.04, ang, len, 0.06, fc.r * hi, fc.g * hi, fc.b * hi);
      }
    }
  }

  /** Frayed stubs where struck fibres broke, plus the spark burst of a fresh snap. */
  private emitStubsAndSparks(): void {
    const dots = this.dots!;
    const shards = this.shards!;
    const p = this.scratchP;
    const fc = this.fibreColor;
    for (let f = 0; f < FIBRE_COUNT; f++) {
      if (this.fibreIntact[f]) continue;
      let snapping = false;
      for (let i = 0; i < this.snaps.length; i++) {
        if (this.snaps[i].active && this.snaps[i].fibre === f) snapping = true;
      }
      if (snapping) continue;
      const sb = this.fibreBreakS[f];
      for (let side = -1; side <= 1; side += 2) {
        const s = sb + side * 0.012;
        this.evalCenter(s, p);
        this.evalTangent(s);
        const flutter = Math.sin(this.clock * 9.0 + f * 2.0 + side) * 0.15;
        const ang = Math.atan2(this.tanY, this.tanX) + side * (Math.PI * 0.5 - 0.55) + flutter;
        const len = 0.32;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        shards.push(p.x + ca * len * 0.5, p.y + sa * len * 0.5, p.z - 0.04, ang, len, 0.06, fc.r * 0.8, fc.g * 0.8, fc.b * 0.8);
      }
    }

    for (let i = 0; i < this.snaps.length; i++) {
      const fx = this.snaps[i];
      if (!fx.active) continue;
      const tt = fx.t * FIBRE_SNAP_TIME;
      this.evalCenter(fx.s, p);
      this.evalTangent(fx.s);
      const strandAng = Math.atan2(this.tanY, this.tanX);
      if (tt < 0.28) {
        const k = 1 - tt / 0.28;
        const size = 0.3 + 1.6 * k;
        dots.push(p.x, p.y, p.z - 0.1, 0, size, size, SPARK_COLOR.r * k, SPARK_COLOR.g * k, SPARK_COLOR.b * k);
      }
      if (tt < SNAP_SPARK_TIME) {
        this.pushSparks(p.x, p.y, p.z, strandAng, tt / SNAP_SPARK_TIME, SNAP_SPARKS, fx.seed, 1.4);
      }
    }
  }

  /** Radial spray of silk splinters from a snap point (mostly across the strand). */
  private pushSparks(
    x: number,
    y: number,
    z: number,
    strandAng: number,
    u: number,
    count: number,
    seed: number,
    reach: number
  ): void {
    const shards = this.shards!;
    const k = 1 - u;
    const travel = 1 - k * k;
    for (let i = 0; i < count; i++) {
      const h1 = hash01(seed * 31 + i);
      const h2 = hash01(seed * 57 + i * 3 + 1);
      const ang = strandAng + (i % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5) + (h1 - 0.5) * 1.7;
      const dist = (0.35 + reach * h2) * travel;
      const len = 0.42 * k + 0.08;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const I = 0.4 + 0.6 * k;
      shards.push(
        x + ca * dist,
        y + sa * dist,
        z - 0.1,
        ang,
        len,
        0.07,
        SPARK_COLOR.r * I,
        SPARK_COLOR.g * I,
        SPARK_COLOR.b * I
      );
    }
  }

  // ── Detached: the line has broken; two frayed halves whip back and fall ──

  private renderSnapped(tether: TetherComponent): void {
    this.tetherMesh!.setEnabled(false);
    this.glowRibbon!.clear();
    this.fibres!.clear();
    const dots = this.dots!;
    const shards = this.shards!;
    dots.begin();
    shards.begin();

    const midX = (this.scratchAnchor.x + this.scratchPlayer.x) * 0.5;
    const midY = (this.scratchAnchor.y + this.scratchPlayer.y) * 0.5;
    const sag = this.MAX_SAG * (1.0 - Math.max(0, Math.min(1, tether.tension)));
    this.scratchCtrl.set(midX, midY - sag, this.scratchAnchor.z);
    this.waveAmp = 0;
    this.buzz = 0;

    // The break: a hot flash and a burst of silk splinters at the snap point.
    if (this.breakT >= 0) {
      const u = this.breakT / BREAK_BURST_TIME;
      this.evalCenter(0.5, this.scratchP);
      this.evalTangent(0.5);
      const bp = this.scratchP;
      if (u < 0.45) {
        const k = 1 - u / 0.45;
        const size = 0.4 + 2.4 * k;
        dots.push(bp.x, bp.y, bp.z - 0.1, 0, size, size, SPARK_COLOR.r * k, SPARK_COLOR.g * k, SPARK_COLOR.b * k);
      }
      this.pushSparks(bp.x, bp.y, bp.z, Math.atan2(this.tanY, this.tanX), Math.min(1, u), BREAK_SPARKS, 911, 2.2);
    }

    const T = this.snapTimer / this.maxSnapDuration;
    const radius = CORE_RADIUS_SLACK * Math.min(1, (1 - T) / 0.3);
    if (this.snapTimer >= this.maxSnapDuration || radius <= 0.008) {
      this.tetherMeshAnchor!.setEnabled(false);
      this.tetherMeshPlayer!.setEnabled(false);
      dots.end();
      shards.end();
      return;
    }
    this.tetherMeshAnchor!.setEnabled(true);
    this.tetherMeshPlayer!.setEnabled(true);

    const last = SNAP_POINTS - 1;
    const maxAnchorT = (1 - T) * 0.5;
    const whipOffset = Math.sin(T * Math.PI * 5) * (1 - T) * 1.8;
    for (let i = 0; i <= last; i++) {
      const subT = (i / last) * maxAnchorT;
      this.evalCenter(subT, this.pointsAnchor[i]);
      const w = i / last;
      this.pointsAnchor[i].x += whipOffset * w;
      this.pointsAnchor[i].y += Math.abs(whipOffset) * 0.4 * w;
    }

    const minPlayerT = 0.5 + T * 0.5;
    const playerWhip = Math.sin(T * Math.PI * 5 + Math.PI) * (1 - T) * 1.8;
    const gravityDrop = T * T * -9.81 * 0.8;
    for (let i = 0; i <= last; i++) {
      const subT = minPlayerT + (i / last) * (1.0 - minPlayerT);
      this.evalCenter(subT, this.pointsPlayer[i]);
      const w = 1.0 - i / last;
      this.pointsPlayer[i].x += playerWhip * w;
      this.pointsPlayer[i].y += (playerWhip * 0.4 + gravityDrop) * w;
    }

    BABYLON.MeshBuilder.CreateTube("tetherTubeAnchor", {
      path: this.pointsAnchor,
      radius,
      tessellation: 6,
      cap: BABYLON.Mesh.NO_CAP,
      instance: this.tetherMeshAnchor!
    });
    BABYLON.MeshBuilder.CreateTube("tetherTubePlayer", {
      path: this.pointsPlayer,
      radius,
      tessellation: 6,
      cap: BABYLON.Mesh.NO_CAP,
      instance: this.tetherMeshPlayer!
    });

    // Frayed fibre ends on both broken tips.
    const fade = Math.min(1, (1 - T) / 0.3);
    const fc = this.fibreColor;
    this.pushFrayedEnd(this.pointsAnchor[last], this.pointsAnchor[last - 1], fade, fc, 1);
    this.pushFrayedEnd(this.pointsPlayer[0], this.pointsPlayer[1], fade, fc, 5);

    dots.end();
    shards.end();
  }

  /** Three splayed filament hairs at a broken tip, pointing out past the end. */
  private pushFrayedEnd(
    tip: BABYLON.Vector3,
    prev: BABYLON.Vector3,
    fade: number,
    fc: BABYLON.Color3,
    seed: number
  ): void {
    const shards = this.shards!;
    const base = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    for (let h = 0; h < 3; h++) {
      const ang = base + (h - 1) * 0.55 + Math.sin(this.clock * 13.0 + seed + h) * 0.12;
      const len = 0.26 + 0.12 * hash01(seed * 7 + h);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const I = 0.95 * fade;
      shards.push(tip.x + ca * len * 0.5, tip.y + sa * len * 0.5, tip.z - 0.04, ang, len, 0.06, fc.r * I, fc.g * I, fc.b * I);
    }
  }

  public dispose(): void {
    this._tracker.clear();
    if (this.tetherMesh) this.tetherMesh.dispose();
    if (this.tetherMeshAnchor) this.tetherMeshAnchor.dispose();
    if (this.tetherMeshPlayer) this.tetherMeshPlayer.dispose();
    if (this.tetherMat) this.tetherMat.dispose();
    if (this.glowRibbon) this.glowRibbon.dispose();
    if (this.fibres) this.fibres.dispose();
    if (this.dots) this.dots.dispose();
    if (this.shards) this.shards.dispose();
    this.tetherMesh = null;
    this.tetherMeshAnchor = null;
    this.tetherMeshPlayer = null;
    this.tetherMat = null;
    this.glowRibbon = null;
    this.fibres = null;
    this.dots = null;
    this.shards = null;
  }
}
