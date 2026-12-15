import { getWeaverStingerTip } from "../../core/utils/EngineUtils";
import { ISystem } from "../../contracts/ISystem";
import { SystemPhase } from "../../contracts/SystemPhase";
import { TransformComponent, TetherComponent } from "../../core/ecs/Components";
import { SystemContext } from "../../core/engine/SystemContext";
import { VISUAL_JUICE_CONFIG, ARENA_CONFIG, GAMEPLAY_TUNING } from "../../core/engine/ArenaConfig";
import { GlowRibbon } from "./GlowRibbon";
import { GlowSpriteBatch } from "./GlowSpriteBatch";
import * as BABYLON from "@babylonjs/core";

/** Tension stage thresholds (mirrors the HUD tension bar stages). */
const STAGE2_TENSION = 0.427;
const STAGE3_TENSION = 0.8;

/** Stage palette (linear RGB). Silk-white slack, amber taut, hot magenta-red overload. */
const SILK_COLOR = { r: 0.93, g: 0.91, b: 1.0 };
const AMBER_COLOR = { r: 1.0, g: 0.6, b: 0.1 };
const OVERLOAD_COLOR = { r: 1.0, g: 0.1, b: 0.34 };

/** Strand core radius per stage (metres). Thickness grows with tension. */
const CORE_RADIUS_SLACK = 0.065;
const CORE_RADIUS_TAUT = 0.1;
const CORE_RADIUS_OVERLOAD = 0.155;

/** Soft glow sheath half-width and brightness per stage. */
const GLOW_HALF_WIDTH_SLACK = 0.32;
const GLOW_HALF_WIDTH_TAUT = 0.55;
const GLOW_HALF_WIDTH_OVERLOAD = 0.9;
const GLOW_INTENSITY_SLACK = 0.32;
const GLOW_INTENSITY_TAUT = 0.7;
const GLOW_INTENSITY_OVERLOAD = 1.25;

/** Rope sits slightly in front of the actors so it is never swallowed by their meshes. */
const STRAND_Z_BIAS = -0.45;

const SNAP_POINTS = 13;

export class TetherVisualizerSystem implements ISystem {
  readonly phase = SystemPhase.RenderSync;

  private readonly SEGMENTS = VISUAL_JUICE_CONFIG.TETHER_ROPE.SEGMENTS;
  private readonly MAX_SAG = VISUAL_JUICE_CONFIG.TETHER_ROPE.MAX_SAG;

  private tetherMesh: BABYLON.Mesh | null = null;
  private tetherMeshAnchor: BABYLON.Mesh | null = null;
  private tetherMeshPlayer: BABYLON.Mesh | null = null;
  private tetherMat: BABYLON.StandardMaterial | null = null;
  private glowRibbon: GlowRibbon | null = null;
  private knotSprites: GlowSpriteBatch | null = null;

  private readonly currentColor = new BABYLON.Color3(SILK_COLOR.r, SILK_COLOR.g, SILK_COLOR.b);
  private readonly targetColor = new BABYLON.Color3(SILK_COLOR.r, SILK_COLOR.g, SILK_COLOR.b);
  private currentRadius = CORE_RADIUS_SLACK;
  private currentGlowHalfWidth = GLOW_HALF_WIDTH_SLACK;
  private currentGlowIntensity = GLOW_INTENSITY_SLACK;
  private stage = 1;

  private points: BABYLON.Vector3[] = [];
  private pointsAnchor: BABYLON.Vector3[] = [];
  private pointsPlayer: BABYLON.Vector3[] = [];

  private scratchAnchor = new BABYLON.Vector3();
  private scratchPlayer = new BABYLON.Vector3();
  private scratchCtrl = new BABYLON.Vector3();
  private readonly localHeadTop = new BABYLON.Vector3();
  private readonly scratchQuat = new BABYLON.Quaternion();

  private isSnapped = false;
  private snapTimer = 0.0;
  private clock = 0.0;
  private readonly maxSnapDuration = VISUAL_JUICE_CONFIG.TETHER_ROPE.MAX_SNAP_DURATION_SECONDS;

  constructor(private context: SystemContext) {
    for (let i = 0; i <= this.SEGMENTS; i++) {
      this.points.push(new BABYLON.Vector3(0, 0, 0));
    }
    for (let i = 0; i < SNAP_POINTS; i++) {
      this.pointsAnchor.push(new BABYLON.Vector3(0, 0, 0));
      this.pointsPlayer.push(new BABYLON.Vector3(0, 0, 0));
    }
  }

  public init(): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;

    // Unlit: the strand is a light source in a dark shaft, not a lit grey cable.
    this.tetherMat = new BABYLON.StandardMaterial("tetherMat", scene);
    this.tetherMat.disableLighting = true;
    this.tetherMat.diffuseColor = new BABYLON.Color3(0, 0, 0);
    this.tetherMat.specularColor = new BABYLON.Color3(0, 0, 0);
    this.tetherMat.emissiveColor = new BABYLON.Color3(SILK_COLOR.r, SILK_COLOR.g, SILK_COLOR.b);
    this.tetherMat.fogEnabled = false;

    const tubeOptions = (path: BABYLON.Vector3[]) => ({
      path,
      radius: CORE_RADIUS_SLACK,
      tessellation: 8,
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

    this.glowRibbon = new GlowRibbon("tetherGlow", scene, this.SEGMENTS + 1, 7.0);
    this.knotSprites = new GlowSpriteBatch("tetherKnots", scene, 8, "dot", true);
  }

  public update(dt: number): void {
    this.clock += dt;

    const tethers = this.context.stores.get<TetherComponent>("tether");
    const tether = tethers.get(this.context.refs.player);
    if (!tether) return;

    if (!tether.isAttached) {
      if (!this.isSnapped) {
        this.isSnapped = true;
        this.snapTimer = 0.0;
      }
      this.snapTimer = Math.min(this.maxSnapDuration, this.snapTimer + dt);
    } else {
      this.isSnapped = false;
      this.snapTimer = 0.0;
    }

    const tension = Math.max(0, Math.min(1.0, tether.tension));
    let radius: number;
    let glowHalf: number;
    let glowIntensity: number;

    if (tension >= STAGE3_TENSION) {
      this.stage = 3;
      const p = Math.min(1, (tension - STAGE3_TENSION) / (1.0 - STAGE3_TENSION));
      const pulse = 0.5 + 0.5 * Math.sin(this.clock * 22.0);
      this.targetColor.set(OVERLOAD_COLOR.r, OVERLOAD_COLOR.g + pulse * 0.08, OVERLOAD_COLOR.b);
      radius = CORE_RADIUS_OVERLOAD + p * 0.03 + pulse * 0.012;
      glowHalf = GLOW_HALF_WIDTH_OVERLOAD + p * 0.25 + pulse * 0.12;
      glowIntensity = GLOW_INTENSITY_OVERLOAD + p * 0.5 + pulse * 0.25;
    } else if (tension >= STAGE2_TENSION) {
      this.stage = 2;
      const p = (tension - STAGE2_TENSION) / (STAGE3_TENSION - STAGE2_TENSION);
      // Amber deepens toward orange as the strand approaches overload.
      this.targetColor.set(AMBER_COLOR.r, AMBER_COLOR.g - p * 0.16, AMBER_COLOR.b);
      radius = CORE_RADIUS_TAUT + p * 0.025;
      glowHalf = GLOW_HALF_WIDTH_TAUT + p * 0.15;
      glowIntensity = GLOW_INTENSITY_TAUT + p * 0.25;
    } else {
      this.stage = 1;
      const p = tension / STAGE2_TENSION;
      this.targetColor.set(SILK_COLOR.r, SILK_COLOR.g, SILK_COLOR.b);
      radius = CORE_RADIUS_SLACK + p * 0.015;
      glowHalf = GLOW_HALF_WIDTH_SLACK + p * 0.08;
      glowIntensity = GLOW_INTENSITY_SLACK + p * 0.12;
    }

    // Fast but not instant: stage changes snap within ~0.1 s and never flicker.
    const k = 1.0 - Math.exp(-dt * 18.0);
    BABYLON.Color3.LerpToRef(this.currentColor, this.targetColor, k, this.currentColor);
    this.currentRadius += (radius - this.currentRadius) * k;
    this.currentGlowHalfWidth += (glowHalf - this.currentGlowHalfWidth) * k;
    this.currentGlowIntensity += (glowIntensity - this.currentGlowIntensity) * k;

    if (this.tetherMat) {
      this.tetherMat.emissiveColor.copyFrom(this.currentColor);
    }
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
      this.localHeadTop.set(0, ARENA_CONFIG.ENTITY.PLAYER_HEIGHT * 0.42, 0);
      BABYLON.Vector3.TransformCoordinatesToRef(this.localHeadTop, world, this.scratchPlayer);
    } else {
      const px = pTrans.prevX + (pTrans.x - pTrans.prevX) * alpha;
      const py = pTrans.prevY + (pTrans.y - pTrans.prevY) * alpha;
      this.scratchPlayer.set(px, py + ARENA_CONFIG.ENTITY.PLAYER_HEIGHT * 0.42, 0);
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

  public render(alpha: number): void {
    if (
      !this.tetherMesh ||
      !this.tetherMat ||
      !this.tetherMeshAnchor ||
      !this.tetherMeshPlayer ||
      !this.glowRibbon ||
      !this.knotSprites
    )
      return;

    const transforms = this.context.stores.get<TransformComponent>("transform");
    const tethers = this.context.stores.get<TetherComponent>("tether");

    const pTrans = transforms.get(this.context.refs.player);
    const tether = tethers.get(this.context.refs.player);
    if (!pTrans || !tether) return;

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

  private renderAttached(tether: TetherComponent): void {
    const mesh = this.tetherMesh!;
    const ribbon = this.glowRibbon!;
    const knots = this.knotSprites!;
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

    const reelPhase = tether.reelVelocity !== 0 ? t * 20.0 * Math.sign(tether.reelVelocity) : 0;
    let waveAmp = cfg.WAVINESS_AMP;
    if (tension < 0.4) waveAmp *= cfg.WAVE_LOW_TENSION_MULT;
    else if (isSweetSpot) waveAmp *= cfg.WAVE_SWEET_SPOT_MULT;
    else if (tension >= 0.95) waveAmp *= cfg.WAVE_HIGH_TENSION_MULT;

    // Overload buzz: a lateral standing-wave shiver, deterministic (no Math.random).
    const buzz = this.stage === 3 ? 0.05 + (tension - STAGE3_TENSION) * 0.25 : 0;
    const perpX = span > 1e-4 ? -spanY / span : 0;
    const perpY = span > 1e-4 ? spanX / span : 0;

    const n = this.SEGMENTS;
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const s1 = 1 - s;
      const pt = this.points[i];
      pt.x = s1 * s1 * this.scratchAnchor.x + 2 * s1 * s * this.scratchCtrl.x + s * s * this.scratchPlayer.x;
      pt.y = s1 * s1 * this.scratchAnchor.y + 2 * s1 * s * this.scratchCtrl.y + s * s * this.scratchPlayer.y;
      pt.z = s1 * s1 * this.scratchAnchor.z + 2 * s1 * s * this.scratchCtrl.z + s * s * this.scratchPlayer.z;

      // Endpoints stay pinned: wave and buzz vanish at the spinneret and the larva.
      const pin = Math.sin(s * Math.PI);
      pt.z += Math.sin(s * Math.PI * cfg.WAVINESS_STRETCH + t * 5.0 + reelPhase) * waveAmp * pin;
      if (buzz > 0) {
        const b = Math.sin(s * Math.PI * 7.0 + t * 95.0) * buzz * pin;
        pt.x += perpX * b;
        pt.y += perpY * b;
      }
    }

    BABYLON.MeshBuilder.CreateTube("tetherTube", {
      path: this.points,
      radius: this.currentRadius,
      tessellation: 8,
      cap: BABYLON.Mesh.NO_CAP,
      instance: mesh
    });

    // Soft glow sheath following the same curve; brightest mid-span.
    const c = this.currentColor;
    const gi = this.currentGlowIntensity;
    ribbon.begin();
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const fade = 0.55 + 0.45 * Math.sin(s * Math.PI);
      const pt = this.points[i];
      ribbon.addPoint(
        pt.x,
        pt.y,
        pt.z + 0.05,
        this.currentGlowHalfWidth * (0.7 + 0.3 * fade),
        c.r * gi * fade,
        c.g * gi * fade,
        c.b * gi * fade
      );
    }
    ribbon.end();

    // Bright knots where the strand meets the spinneret and the larva: proof of attachment.
    knots.begin();
    const knotSize = 0.55 + this.currentGlowHalfWidth * 0.9;
    const knotI = 0.55 + gi * 0.55;
    knots.push(
      this.scratchAnchor.x,
      this.scratchAnchor.y,
      this.scratchAnchor.z - 0.05,
      0,
      knotSize * 1.1,
      knotSize * 1.1,
      c.r * knotI,
      c.g * knotI,
      c.b * knotI
    );
    knots.push(
      this.scratchPlayer.x,
      this.scratchPlayer.y,
      this.scratchPlayer.z - 0.05,
      0,
      knotSize,
      knotSize,
      c.r * knotI,
      c.g * knotI,
      c.b * knotI
    );
    knots.end();
  }

  private renderSnapped(tether: TetherComponent): void {
    const ribbon = this.glowRibbon!;
    const knots = this.knotSprites!;
    this.tetherMesh!.setEnabled(false);
    ribbon.clear();
    knots.clear();

    if (this.snapTimer >= this.maxSnapDuration) {
      this.tetherMeshAnchor!.setEnabled(false);
      this.tetherMeshPlayer!.setEnabled(false);
      return;
    }

    const T = this.snapTimer / this.maxSnapDuration;
    const radius = CORE_RADIUS_SLACK * (1 - T);
    if (radius <= 0.01) {
      this.tetherMeshAnchor!.setEnabled(false);
      this.tetherMeshPlayer!.setEnabled(false);
      return;
    }
    this.tetherMeshAnchor!.setEnabled(true);
    this.tetherMeshPlayer!.setEnabled(true);

    const midX = (this.scratchAnchor.x + this.scratchPlayer.x) * 0.5;
    const midY = (this.scratchAnchor.y + this.scratchPlayer.y) * 0.5;
    const sag = this.MAX_SAG * (1.0 - Math.max(0, Math.min(1, tether.tension)));
    this.scratchCtrl.set(midX, midY - sag, this.scratchAnchor.z);

    const last = SNAP_POINTS - 1;
    const maxAnchorT = (1 - T) * 0.5;
    const whipOffset = Math.sin(T * Math.PI * 5) * (1 - T) * 1.8;
    for (let i = 0; i <= last; i++) {
      const subT = (i / last) * maxAnchorT;
      this.evalCurve(subT, this.pointsAnchor[i]);
      const w = i / last;
      this.pointsAnchor[i].x += whipOffset * w;
      this.pointsAnchor[i].y += Math.abs(whipOffset) * 0.4 * w;
    }

    const minPlayerT = 0.5 + T * 0.5;
    const playerWhip = Math.sin(T * Math.PI * 5 + Math.PI) * (1 - T) * 1.8;
    const gravityDrop = T * T * -9.81 * 0.8;
    for (let i = 0; i <= last; i++) {
      const subT = minPlayerT + (i / last) * (1.0 - minPlayerT);
      this.evalCurve(subT, this.pointsPlayer[i]);
      const w = 1.0 - i / last;
      this.pointsPlayer[i].x += playerWhip * w;
      this.pointsPlayer[i].y += (playerWhip * 0.4 + gravityDrop) * w;
    }

    BABYLON.MeshBuilder.CreateTube("tetherTubeAnchor", {
      path: this.pointsAnchor,
      radius,
      tessellation: 8,
      cap: BABYLON.Mesh.NO_CAP,
      instance: this.tetherMeshAnchor!
    });
    BABYLON.MeshBuilder.CreateTube("tetherTubePlayer", {
      path: this.pointsPlayer,
      radius,
      tessellation: 8,
      cap: BABYLON.Mesh.NO_CAP,
      instance: this.tetherMeshPlayer!
    });
  }

  private evalCurve(s: number, out: BABYLON.Vector3): void {
    const s1 = 1 - s;
    out.x = s1 * s1 * this.scratchAnchor.x + 2 * s1 * s * this.scratchCtrl.x + s * s * this.scratchPlayer.x;
    out.y = s1 * s1 * this.scratchAnchor.y + 2 * s1 * s * this.scratchCtrl.y + s * s * this.scratchPlayer.y;
    out.z = s1 * s1 * this.scratchAnchor.z + 2 * s1 * s * this.scratchCtrl.z + s * s * this.scratchPlayer.z;
  }

  public dispose(): void {
    if (this.tetherMesh) this.tetherMesh.dispose();
    if (this.tetherMeshAnchor) this.tetherMeshAnchor.dispose();
    if (this.tetherMeshPlayer) this.tetherMeshPlayer.dispose();
    if (this.tetherMat) this.tetherMat.dispose();
    if (this.glowRibbon) this.glowRibbon.dispose();
    if (this.knotSprites) this.knotSprites.dispose();
    this.tetherMesh = null;
    this.tetherMeshAnchor = null;
    this.tetherMeshPlayer = null;
    this.tetherMat = null;
    this.glowRibbon = null;
    this.knotSprites = null;
  }
}
