import { ISystem } from "../../contracts/ISystem";
import { SubscriptionTracker } from "../../core/utils/EngineUtils";
import { SystemPhase, InitPhase } from "../../contracts/SystemPhase";
import { GameEvent } from "../../core/events/GameEvents";
import { POST_PROCESSING_PRESETS, CAMERA_TUNING, ARENA_CONFIG } from "../../core/engine/ArenaConfig";
import { SystemContext } from "../../core/engine/SystemContext";
import {
  TransformComponent,
  TraversalStateComponent,
  WeaverAIComponent,
  KinematicVelocityComponent
} from "../../core/ecs/Components";

import * as BABYLON from "@babylonjs/core";
import { HUD_BAR_FRACTION, visibleHalfHeight } from "../../gameplay/juice/PlayfieldBounds";
import { isHealthBugSource, weaverHitPoint } from "../../gameplay/juice/WeaverHitPoint";

/** Impact kick: a critically-damped-ish spring offset that snaps the frame on heavy hits. */
const KICK_STIFFNESS = 260.0;
const KICK_DAMPING = 17.0;
const KICK_MAX_OFFSET = 0.9;
/** FOV punch (fraction of the current FOV) and its recovery rate per second. */
const FOV_PUNCH_RECOVERY = 7.5;
const FOV_PUNCH_MAX = 0.08;
/** How far the zoom punch leans toward its focus point (1 = focus stays fixed on screen). */
const FOV_FOCUS_LEAN = 0.85;
/** Clearance (world units) kept between framed actors and the HUD bars. */
const WEAVER_TOP_EXTENT = 4.8;
const FRAME_MARGIN = 1.2;
/** During the death cinematic the Weaver is held this far above the frame centre. */
const DEATH_FOCUS_OFFSET = 5.0;
/**
 * Larva death: the frame pushes in on the broken larva (held in place on screen), holds while
 * the pieces tumble apart, then eases back out before the defeat card. Real-time seconds.
 */
const PLAYER_DEATH_ZOOM = 0.11;
const PLAYER_DEATH_ZOOM_IN = 9.0;
const PLAYER_DEATH_HOLD = 0.9;
const PLAYER_DEATH_RELEASE = 1.6;
const ZOOM_TOTAL_MAX = 0.17;
/**
 * Framing guard: the whole shaft (both wall lines plus the larva's radius, and a small margin
 * for the cabinet bezel and a web-trap cocoon) stays inside the visible frustum at any
 * playfield aspect. Zoom punches, kicks and leans are limited (the FOV widens if it must).
 */
const SHAFT_FRAME_HALF_WIDTH =
  ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X + ARENA_CONFIG.ENTITY.PLAYER_RADIUS + 0.45;
/** During the larva's death push-in only the broken larva itself must stay framed. */
const LARVA_FRAME_MARGIN = 1.8;
const FOV_FIT_MAX = 1.35;
/** Stage-3 release: a short recoil jolt along the launch. */
const LAUNCH_KICK = 2.8;

export class CameraSystem implements ISystem {
  readonly phase = SystemPhase.RenderSync;
  readonly initPhase = InitPhase.World;
  private cameraNode: BABYLON.FreeCamera | null = null;
  private shakeIntensity = 0.0;
  private shakeDuration = 0.0;
  private shakeTimer = 0.0;
  private shakeDirX = 0;
  private shakeDirY = 0;
  private noiseTime = 0.0;
  private _tracker = new SubscriptionTracker();
  private cameraTarget = new BABYLON.Vector3();

  private cameraScrollY = 0.0;
  private continuousStrainRatio = 0.0;

  private _shakeOffsetX = 0.0;
  private _shakeOffsetY = 0.0;
  private _shakeOffsetZ = 0.0;

  private kickX = 0.0;
  private kickY = 0.0;
  private kickVX = 0.0;
  private kickVY = 0.0;
  private fovPunch = 0.0;
  private appliedFovScale = 1.0;
  /** World point the zoom punch leans toward (the hit), so the action never zooms off-frame. */
  private focusX = 0.0;
  private focusY = 0.0;
  private deathFocus = false;
  private playerDeathZoom = 0.0;
  private playerDeathTimer = -1.0;

  constructor(private context: SystemContext) {}

  private tryAcquireCamera(): boolean {
    if (this.cameraNode) return true;
    const scene = this.context.visualQuery.getScene();
    if (scene && scene.activeCamera) {
      this.cameraNode = scene.activeCamera as BABYLON.FreeCamera;
      const preset = POST_PROCESSING_PRESETS.CAMERA;
      this.cameraNode.position.set(
        preset.DEFAULT_POS.x,
        preset.DEFAULT_POS.y,
        preset.DEFAULT_POS.z
      );
      this.cameraNode.setTarget(
        new BABYLON.Vector3(
          preset.DEFAULT_TARGET.x,
          preset.DEFAULT_TARGET.y,
          preset.DEFAULT_TARGET.z
        )
      );
      return true;
    }
    return false;
  }

  public init(): void {
    // Attempt dynamic acquisition early
    this.tryAcquireCamera();

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.CAMERA_SHAKE_TRIGGERED, (payload) => {
        this.shakeIntensity = Math.max(this.shakeIntensity, payload.amplitude);
        this.shakeTimer = Math.max(this.shakeTimer, payload.duration);
        this.shakeDuration = this.shakeTimer;
        this.shakeDirX = payload.dirX ?? 0;
        this.shakeDirY = payload.dirY ?? 0;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.cameraScrollY = 0.0;
        this.kickX = 0;
        this.kickY = 0;
        this.kickVX = 0;
        this.kickVY = 0;
        this.fovPunch = 0;
        this.deathFocus = false;
        this.playerDeathZoom = 0;
        this.playerDeathTimer = -1;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DAMAGED, (payload) => {
        if (payload.amount <= 0) return;
        // Kick the frame along the blow (larva -> Weaver), plus a short zoom punch.
        const transforms = this.context.stores.get<TransformComponent>("transform");
        const pT = transforms.get(this.context.refs.player);
        const wT = transforms.get(this.context.refs.weaver);
        let dx = 0;
        let dy = 1;
        if (pT && wT) {
          const ddx = wT.x - pT.x;
          const ddy = wT.y - pT.y;
          const len = Math.sqrt(ddx * ddx + ddy * ddy);
          if (len > 0.001) {
            dx = ddx / len;
            dy = ddy / len;
          }
        }
        const heavy = payload.amount >= 20;
        const bugHit = isHealthBugSource(payload.source) && weaverHitPoint.valid && weaverHitPoint.source === payload.source;
        if (bugHit && wT) {
          // A health bug struck the boss: kick along ITS blow, lean toward its contact.
          dx = -weaverHitPoint.nx;
          dy = -weaverHitPoint.ny;
          this.focusX = weaverHitPoint.x;
          this.focusY = weaverHitPoint.y;
        } else if (pT && wT) {
          // Lean the punch toward the contact (between larva and carapace).
          this.focusX = pT.x * 0.6 + wT.x * 0.4;
          this.focusY = pT.y * 0.6 + wT.y * 0.4;
        }
        this.applyKick(dx, dy, heavy ? 10.0 : 6.0);
        this.addFovPunch(heavy ? 0.05 : 0.028);
        this.shakeIntensity = Math.max(this.shakeIntensity, heavy ? 0.7 : 0.35);
        this.shakeTimer = Math.max(this.shakeTimer, heavy ? 0.28 : 0.16);
        this.shakeDuration = this.shakeTimer;
        this.shakeDirX = dx;
        this.shakeDirY = dy;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_DAMAGED, (payload) => {
        if (payload.amount <= 0) return;
        const pT = this.context.stores
          .get<TransformComponent>("transform")
          .get(this.context.refs.player);
        if (pT) {
          this.focusX = pT.x;
          this.focusY = pT.y;
        }
        this.applyKick(0, -1, 5.0);
        this.addFovPunch(0.025);
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DIED, () => {
        const wT = this.context.stores
          .get<TransformComponent>("transform")
          .get(this.context.refs.weaver);
        if (wT) {
          this.focusX = wT.x;
          this.focusY = wT.y;
        }
        // Kick the frame up so the shattering Weaver drops away from the top HUD bar.
        this.applyKick(0, 1, 7.0);
        this.addFovPunch(0.05);
        this.deathFocus = true;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_DIED, () => {
        const pT = this.context.stores
          .get<TransformComponent>("transform")
          .get(this.context.refs.player);
        if (pT) {
          this.focusX = pT.x;
          this.focusY = pT.y;
        }
        this.addFovPunch(0.05);
        this.playerDeathTimer = 0;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_STATE_CHANGE, (payload) => {
        if (payload.state !== "LAUNCHING" || (payload.flingStage ?? 0) < 3) return;
        const v = this.context.stores
          .get<KinematicVelocityComponent>("velocity")
          .get(this.context.refs.player);
        if (!v) return;
        const len = Math.sqrt(v.x * v.x + v.y * v.y);
        if (len < 0.5) return;
        this.applyKick(v.x / len, v.y / len, LAUNCH_KICK);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);
        this.shakeTimer = Math.max(this.shakeTimer, 0.12);
        this.shakeDuration = this.shakeTimer;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.TETHER_TENSION_CHANGE, (payload) => {
        const limit = 0.8;
        if (payload.tension >= limit) {
          this.continuousStrainRatio = (payload.tension - limit) / (1.0 - limit);
        } else {
          this.continuousStrainRatio = 0.0;
        }
      })
    );
  }

  private applyKick(dirX: number, dirY: number, impulse: number): void {
    this.kickVX += dirX * impulse;
    this.kickVY += dirY * impulse;
  }

  private addFovPunch(amount: number): void {
    this.fovPunch = Math.min(FOV_PUNCH_MAX, Math.max(this.fovPunch, 0) + amount);
  }

  private noise(t: number): number {
    return Math.sin(t * 17.1) * 0.43 + Math.sin(t * 31.7) * 0.27 + Math.sin(t * 7.3) * 0.3;
  }

  public update(dt: number): void {
    if (!this.tryAcquireCamera()) return;

    this.noiseTime += dt * 45.0;

    // Integrate the impact kick spring (semi-implicit Euler, sub-stepped for stability).
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.kickVX += (-KICK_STIFFNESS * this.kickX - KICK_DAMPING * this.kickVX) * h;
      this.kickVY += (-KICK_STIFFNESS * this.kickY - KICK_DAMPING * this.kickVY) * h;
      this.kickX += this.kickVX * h;
      this.kickY += this.kickVY * h;
    }
    this.kickX = Math.max(-KICK_MAX_OFFSET, Math.min(KICK_MAX_OFFSET, this.kickX));
    this.kickY = Math.max(-KICK_MAX_OFFSET, Math.min(KICK_MAX_OFFSET, this.kickY));
    this.fovPunch *= Math.exp(-FOV_PUNCH_RECOVERY * dt);
    if (this.fovPunch < 0.0005) this.fovPunch = 0;

    if (this.playerDeathTimer >= 0) {
      const realStep = dt / Math.max(0.05, this.context.runtime.activeTimeScale);
      this.playerDeathTimer += realStep;
      if (this.playerDeathTimer < PLAYER_DEATH_HOLD) {
        this.playerDeathZoom += (PLAYER_DEATH_ZOOM - this.playerDeathZoom) * (1 - Math.exp(-PLAYER_DEATH_ZOOM_IN * realStep));
      } else {
        this.playerDeathZoom *= Math.exp(-PLAYER_DEATH_RELEASE * realStep);
        if (this.playerDeathZoom < 0.0005) {
          this.playerDeathZoom = 0;
          this.playerDeathTimer = -1;
        }
      }
    }

    let strainOffsetX = 0.0;
    let strainOffsetY = 0.0;
    if (this.continuousStrainRatio > 0.0) {
      const frequencyMultiplier = 2.5;
      const scale = this.continuousStrainRatio * 0.22;
      strainOffsetX = this.noise(this.noiseTime * frequencyMultiplier) * scale;
      strainOffsetY = this.noise((this.noiseTime + 100.0) * frequencyMultiplier) * scale;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;

      const decay = this.shakeDuration > 0 ? Math.pow(this.shakeTimer / this.shakeDuration, 2) : 0;
      const currentIntensity = this.shakeIntensity * decay;

      const noiseValX = this.noise(this.noiseTime) * currentIntensity;
      const noiseValY = this.noise(this.noiseTime + 100.0) * currentIntensity;
      const noiseValZ = this.noise(this.noiseTime + 200.0) * currentIntensity * 0.6;

      const len = Math.sqrt(this.shakeDirX * this.shakeDirX + this.shakeDirY * this.shakeDirY);
      if (len > 0) {
        const dx = this.shakeDirX / len;
        const dy = this.shakeDirY / len;

        const parallel = (noiseValX * dx + noiseValY * dy) * 0.85;
        const perpendicular = (-noiseValX * dy + noiseValY * dx) * 0.15;

        this._shakeOffsetX = parallel * dx - perpendicular * dy + strainOffsetX;
        this._shakeOffsetY = parallel * dy + perpendicular * dx + strainOffsetY;
        this._shakeOffsetZ = noiseValZ;
      } else {
        this._shakeOffsetX = noiseValX + strainOffsetX;
        this._shakeOffsetY = noiseValY + strainOffsetY;
        this._shakeOffsetZ = noiseValZ;
      }

      if (this.shakeTimer <= 0) {
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
        this.shakeDirX = 0;
        this.shakeDirY = 0;
        this._shakeOffsetX = strainOffsetX;
        this._shakeOffsetY = strainOffsetY;
        this._shakeOffsetZ = 0;
      }
    } else {
      this._shakeOffsetX = strainOffsetX;
      this._shakeOffsetY = strainOffsetY;
      this._shakeOffsetZ = 0;
    }

    const transforms = this.context.stores.get<TransformComponent>("transform");
    const playerTrans = transforms.get(this.context.refs.player);
    const weaverTrans = transforms.get(this.context.refs.weaver);
    const trav = this.context.stores
      .get<TraversalStateComponent>("traversal")
      .get(this.context.refs.player);
    const wAI = this.context.stores
      .get<WeaverAIComponent>("weaverAI")
      .get(this.context.refs.weaver);

    // Camera smoothing runs on real time so slow-motion cinematics still frame promptly.
    const realDt = dt / Math.max(0.05, this.context.runtime.activeTimeScale);

    if (playerTrans && trav) {
      const baseY = POST_PROCESSING_PRESETS.CAMERA.DEFAULT_TARGET.y;
      const playerLocalY = playerTrans.y - baseY;

      const isBossEngaging =
        wAI && (wAI.state === "STRIKING" || wAI.state === "SHOCKWAVE" || wAI.state === "ASCENDING");
      const lowerLimit = CAMERA_TUNING.LOWER_COMFORT_Y;

      if (isBossEngaging && playerLocalY < lowerLimit) {
        const desiredScrollY = playerLocalY - lowerLimit;
        const maxScrollDelta = -Math.max(12.0, this.context.runtime.currentScrollSpeed) * dt;

        this.cameraScrollY = Math.max(
          CAMERA_TUNING.MIN_SCROLL_Y,
          Math.max(this.cameraScrollY + maxScrollDelta, desiredScrollY)
        );
      } else {
        let targetY = 0.0;
        if (weaverTrans) {
          const weaverLocalY = weaverTrans.y - baseY;
          if (weaverLocalY > 10.0) {
            targetY = Math.min(6.0, (weaverLocalY - 10.0) * 0.3);
          }
        }
        targetY = this.frameTarget(targetY, playerTrans.y, weaverTrans ? weaverTrans.y : null, baseY);

        const panRecoveryFactor = 1.0 - Math.exp(-realDt * (this.deathFocus ? 7.0 : 5.0));
        this.cameraScrollY = BABYLON.Scalar.Lerp(this.cameraScrollY, targetY, panRecoveryFactor);
      }
    }
  }

  /**
   * Keep the fight inside the play band between the HUD bars: the Weaver's top below the
   * top bar and the larva above the bottom bar (the larva wins if both cannot fit). During the
   * death cinematic the break-up is held in the upper-middle of the frame.
   */
  private frameTarget(targetY: number, playerY: number, weaverY: number | null, baseY: number): number {
    const camera = this.cameraNode;
    // Base FOV (without the transient punch) so the zoom never drags the framing around.
    const half = visibleHalfHeight(camera) / Math.max(0.5, this.appliedFovScale);
    const safeHalf = half * (1 - 2 * HUD_BAR_FRACTION);
    let t = targetY;
    if (weaverY !== null) {
      if (this.deathFocus) {
        t = weaverY - DEATH_FOCUS_OFFSET - baseY;
      }
      const minOffset = weaverY + WEAVER_TOP_EXTENT + FRAME_MARGIN - safeHalf - baseY;
      t = Math.max(t, minOffset);
    }
    const maxOffset = playerY - FRAME_MARGIN - 0.9 + safeHalf - baseY;
    t = Math.min(t, maxOffset);
    return Math.max(CAMERA_TUNING.MIN_SCROLL_Y, Math.min(this.deathFocus ? 12.0 : 6.0, t));
  }

  public render(alpha: number): void {
    if (!this.tryAcquireCamera()) return;
    const camera = this.cameraNode;
    if (!camera) return;

    const preset = POST_PROCESSING_PRESETS.CAMERA;
    const pNode = this.context.visualQuery.getTransformNode(this.context.refs.player);

    let targetScrollY = this.cameraScrollY;
    if (pNode) {
      const baseY = preset.DEFAULT_TARGET.y;
      const playerLocalY = pNode.position.y - baseY;
      const trav = this.context.stores
        .get<TraversalStateComponent>("traversal")
        .get(this.context.refs.player);
      const wAI = this.context.stores
        .get<WeaverAIComponent>("weaverAI")
        .get(this.context.refs.weaver);

      const isBossEngaging =
        wAI && (wAI.state === "STRIKING" || wAI.state === "SHOCKWAVE" || wAI.state === "ASCENDING");

      if (isBossEngaging && trav && playerLocalY < CAMERA_TUNING.LOWER_COMFORT_Y) {
        targetScrollY = this.cameraScrollY + (playerLocalY - CAMERA_TUNING.LOWER_COMFORT_Y) * alpha;
      }
    }

    // Zoom punch leans toward the hit so the contact stays put on screen instead of being
    // magnified out toward (or under) the HUD bars.
    const baseCamX = preset.DEFAULT_POS.x;
    const baseCamY = preset.DEFAULT_POS.y + targetScrollY;
    const zoom = Math.min(ZOOM_TOTAL_MAX, this.fovPunch + this.playerDeathZoom);
    const lean = zoom * FOV_FOCUS_LEAN;
    const leanX = (this.focusX - baseCamX) * lean;
    const leanY = (this.focusY - baseCamY) * lean;

    camera.position.set(
      baseCamX + this._shakeOffsetX + this.kickX + leanX,
      baseCamY + this._shakeOffsetY + this.kickY + leanY,
      preset.DEFAULT_POS.z + this._shakeOffsetZ
    );
    this.cameraTarget.set(
      preset.DEFAULT_TARGET.x + this._shakeOffsetX * 0.25 + this.kickX * 0.6 + leanX,
      preset.DEFAULT_TARGET.y + targetScrollY + this._shakeOffsetY * 0.25 + this.kickY * 0.6 + leanY,
      preset.DEFAULT_TARGET.z
    );
    camera.setTarget(this.cameraTarget);

    // Zoom punch relative to whatever FOV the renderer configured (preserves external changes),
    // limited so the shaft (or, during the larva's death push-in, the larva) stays in frame.
    const baseFov = camera.fov / this.appliedFovScale;
    let desiredScale = 1.0 - zoom;
    const viewX = this.cameraTarget.x;
    const need =
      this.playerDeathTimer >= 0
        ? Math.abs(this.focusX - viewX) + LARVA_FRAME_MARGIN
        : SHAFT_FRAME_HALF_WIDTH + Math.abs(viewX);
    const dist = Math.max(1, -camera.position.z);
    const widthFactor =
      camera.fovMode === BABYLON.Camera.FOVMODE_HORIZONTAL_FIXED
        ? 1
        : Math.max(0.05, camera.getEngine().getAspectRatio(camera));
    if (baseFov > 0.01) {
      const fitScale = (2 * Math.atan(need / (dist * widthFactor))) / baseFov;
      desiredScale = Math.min(FOV_FIT_MAX, Math.max(desiredScale, fitScale));
    }
    if (Math.abs(desiredScale - this.appliedFovScale) > 1e-5) {
      camera.fov = baseFov * desiredScale;
      this.appliedFovScale = desiredScale;
    }
  }

  public dispose(): void {
    this._tracker.clear();
  }
}
