import { GameEvent } from "../../../core/events/GameEvents";
import { IWeaverState, WeaverStateType } from "../IWeaverState";
import {
  WEAVER_AI_TUNING,
  VISUAL_JUICE_CONFIG,
  POST_PROCESSING_PRESETS,
  ARENA_CONFIG
} from "../../../core/engine/ArenaConfig";
import { SystemContext } from "../../../core/engine/SystemContext";
import {
  TransformComponent,
  WeaverTraversalComponent,
  WeaverAIComponent,
  ActorCosmeticComponent,
  KinematicVelocityComponent,
  TetherComponent
} from "../../../core/ecs/Components";
import { HASH_PREFIX, getDistance2D, getWeaverAbdomenTip } from "../../../core/utils/EngineUtils";
import { WEAVER_TELEGRAPH } from "../WeaverTelegraphTuning";
import {
  CALM_WEAVER_HUE,
  cancelPendingWeaverTelegraph,
  fireWeaverTelegraph,
  getWeaverTelegraphBoard,
  isWeaverBerserk,
  planVolley,
  setWeaverTelegraph,
  windupHue
} from "../WeaverTelegraph";

/** Spinneret-to-larva distance under which the strike-recoil volley is skipped (m). */
const POINT_BLANK_RANGE = 4.5;

export class WeaverStrikingState implements IWeaverState {
  public readonly type: WeaverStateType = "STRIKING";
  public readonly name = "WEAVER STRIKE";
  public readonly hue = HASH_PREFIX + VISUAL_JUICE_CONFIG.WEAVER_COLORS.DASH_PREP;
  private strikeCount = 0;
  private maxStrikes = 2;
  private currentPhase: "PREP" | "THRUST" | "RECOVER" = "PREP";
  private phaseTimer = 0.0;
  private targetPos = { x: 0, y: 0 };
  private thrustVelocity = { x: 0, y: 0 };
  /** Recoil volley wind-up: charge at recover start, release after STRIKE_CHARGE_TIME. */
  private recoilShotTimer = -1;
  private berserk = false;

  public enter(ctx: SystemContext): void {
    this.recoilShotTimer = -1;
    this.strikeCount = 0;
    this.maxStrikes = 1;
    this.startPrep(ctx);
  }

  public exit(ctx: SystemContext): void {
    this.recoilShotTimer = -1;
    const ai = ctx.stores.get<WeaverAIComponent>("weaverAI").get(ctx.refs.weaver);
    if (ai) cancelPendingWeaverTelegraph(ai);
  }

  private startPrep(ctx: SystemContext): void {
    this.currentPhase = "PREP";
    this.phaseTimer = WEAVER_AI_TUNING.DASH.PREP_TIME;
    this.berserk = isWeaverBerserk(ctx);

    const ai = ctx.stores.get<WeaverAIComponent>("weaverAI").get(ctx.refs.weaver);
    if (ai) {
      ai.desiredVelocityX = 0;
      ai.desiredVelocityY = 0;
      ai.isThrusting = false;
      ai.hue = windupHue(this.berserk);
      setWeaverTelegraph(ai, "STRIKE", 0);
    }

    const transforms = ctx.stores.get<TransformComponent>("transform");
    const playerTrans = transforms.get(ctx.refs.player);

    if (playerTrans) {
      this.targetPos.x = playerTrans.x;
      this.targetPos.y = playerTrans.y;
    } else {
      this.targetPos.x = 0;
      this.targetPos.y = POST_PROCESSING_PRESETS.CAMERA.DEFAULT_TARGET.y;
    }
    const board = getWeaverTelegraphBoard(ctx);
    board.berserk = this.berserk;
    board.strikeTargetX = this.targetPos.x;
    board.strikeTargetY = this.targetPos.y;
  }

  private startThrust(ctx: SystemContext): void {
    this.currentPhase = "THRUST";
    this.phaseTimer = WEAVER_AI_TUNING.DASH.THRUST_TIME;

    const aiComp = ctx.stores.get<WeaverAIComponent>("weaverAI").get(ctx.refs.weaver);
    if (aiComp) {
      aiComp.hue = HASH_PREFIX + VISUAL_JUICE_CONFIG.WEAVER_COLORS.DASH_THRUST;
      aiComp.isThrusting = true;
      // The dash fires on this tick.
      fireWeaverTelegraph(aiComp, "STRIKE");
    }

    const transforms = ctx.stores.get<TransformComponent>("transform");
    const weaverTrans = transforms.get(ctx.refs.weaver);

    if (weaverTrans && aiComp) {
      const dx = this.targetPos.x - weaverTrans.x;
      const dy = this.targetPos.y - weaverTrans.y;
      const dist = getDistance2D(weaverTrans.x, weaverTrans.y, this.targetPos.x, this.targetPos.y);
      const speed =
        this.maxStrikes === 3
          ? WEAVER_AI_TUNING.DASH.SPEED_BERSERK
          : WEAVER_AI_TUNING.DASH.SPEED_NORMAL;

      this.thrustVelocity.x = (dx / dist) * speed;
      this.thrustVelocity.y = (dy / dist) * speed;

      aiComp.desiredVelocityX = this.thrustVelocity.x;
      aiComp.desiredVelocityY = this.thrustVelocity.y;
    }
  }

  private startRecover(ctx: SystemContext): void {
    this.currentPhase = "RECOVER";
    this.phaseTimer = WEAVER_AI_TUNING.DASH.RECOVER_TIME;

    const aiComp = ctx.stores.get<WeaverAIComponent>("weaverAI").get(ctx.refs.weaver);
    if (aiComp) {
      aiComp.hue = CALM_WEAVER_HUE;
      aiComp.desiredVelocityX = 0;
      aiComp.desiredVelocityY = 0;
      aiComp.isThrusting = false;
      aiComp.shakeRequested = true;
      aiComp.shakeAmplitude = 0.8;
      aiComp.shakeDuration = 0.4;
    }

    const pTether = ctx.stores.get<TetherComponent>("tether").get(ctx.refs.player);
    if (pTether) {
      const minLimit = ARENA_CONFIG.TETHER.INITIAL_LENGTH;
      pTether.desiredLength = Math.max(minLimit, pTether.desiredLength * 0.75);
    }

    // Recoil volley: wind up at the spinneret first (charge + aim lane), release shortly after.
    // Skipped while the QA hold-fire fixture is on (it could never fire), and at point-blank
    // range, where a released bolt would land with no time to read the telegraph.
    if (aiComp && !ctx.runtime.qaHoldFire && !this.isLarvaPointBlank(ctx)) {
      this.berserk = isWeaverBerserk(ctx);
      planVolley(ctx, this.berserk);
      aiComp.hue = windupHue(this.berserk);
      setWeaverTelegraph(aiComp, "VOLLEY", 0);
      this.requestRecoilShot(ctx, false);
      this.recoilShotTimer = WEAVER_TELEGRAPH.STRIKE_CHARGE_TIME;
    } else {
      this.recoilShotTimer = -1;
    }
  }

  private isLarvaPointBlank(ctx: SystemContext): boolean {
    const transforms = ctx.stores.get<TransformComponent>("transform");
    const wTrans = transforms.get(ctx.refs.weaver);
    const pTrans = transforms.get(ctx.refs.player);
    if (!wTrans || !pTrans) return false;
    const tip = getWeaverAbdomenTip(
      wTrans.x,
      wTrans.y,
      wTrans.z,
      wTrans.qx,
      wTrans.qy,
      wTrans.qz,
      wTrans.qw,
      ARENA_CONFIG.ENTITY.WEAVER_RADIUS,
      1.0
    );
    return getDistance2D(tip.x, tip.y, pTrans.x, pTrans.y) < POINT_BLANK_RANGE;
  }

  /** Release the charged recoil volley (fires this tick). */
  private releaseRecoilShot(ctx: SystemContext, aiComp: WeaverAIComponent): void {
    this.recoilShotTimer = -1;
    this.requestRecoilShot(ctx, true);
    fireWeaverTelegraph(aiComp, "VOLLEY");
    aiComp.hue = CALM_WEAVER_HUE;
  }

  private requestRecoilShot(ctx: SystemContext, isRelease: boolean): void {
    const aiComp = ctx.stores.get<WeaverAIComponent>("weaverAI").get(ctx.refs.weaver);
    const playerTrans = ctx.stores.get<TransformComponent>("transform").get(ctx.refs.player);
    const wTrans = ctx.stores.get<TransformComponent>("transform").get(ctx.refs.weaver);
    if (playerTrans && wTrans && aiComp) {
      const radius = ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
      const tipWorld = getWeaverAbdomenTip(
        wTrans.x,
        wTrans.y,
        wTrans.z,
        wTrans.qx,
        wTrans.qy,
        wTrans.qz,
        wTrans.qw,
        radius,
        1.0
      );

      aiComp.shootRequested = true;
      aiComp.shootOriginX = tipWorld.x;
      aiComp.shootOriginY = tipWorld.y;
      aiComp.shootTargetX = isRelease ? playerTrans.x : 0;
      aiComp.shootTargetY = isRelease ? playerTrans.y : 0;
      aiComp.shootIsRelease = isRelease;
    }
  }

  public update(ctx: SystemContext, dt: number): WeaverStateType | null {
    this.phaseTimer -= dt;
    const aiComp = ctx.stores.get<WeaverAIComponent>("weaverAI").get(ctx.refs.weaver);
    if (!aiComp) return null;

    const wVel = ctx.stores.get<KinematicVelocityComponent>("velocity").get(ctx.refs.weaver);
    const cosmeticStore = ctx.stores.get<ActorCosmeticComponent>("cosmetic");
    const cosmetic = cosmeticStore ? cosmeticStore.get(ctx.refs.weaver) : undefined;
    if (cosmetic && wVel) {
      cosmetic.emissiveHue = aiComp.hue;
      const speed = Math.sqrt(wVel.x * wVel.x + wVel.y * wVel.y);
      const rawAngle = Math.atan2(wVel.y, -wVel.x) + Math.PI / 2;
      const normalizedAngle = Math.atan2(Math.sin(rawAngle), Math.cos(rawAngle));
      const maxRotation = Math.PI * 0.55;

      cosmetic.springStiffness = 120;
      cosmetic.springDamping = 22;
      cosmetic.rotationSpeed = WEAVER_AI_TUNING.ANIMATION.LERP_RATE;

          if (this.currentPhase === "PREP") {
            cosmetic.targetScaleY = WEAVER_AI_TUNING.DASH.SQUASH_STRETCH.PREP_Y;
            cosmetic.targetScaleX = WEAVER_AI_TUNING.DASH.SQUASH_STRETCH.PREP_X;
            cosmetic.targetScaleZ = WEAVER_AI_TUNING.DASH.SQUASH_STRETCH.PREP_Z;
            const wobbleFreq = 12.0;
            const wobbleAmp =
              0.08 * Math.max(0.0, 1.0 - aiComp.timeInState / WEAVER_AI_TUNING.DASH.PREP_TIME);
            cosmetic.wobbleAngle =
              Math.sin(aiComp.timeInState * wobbleFreq) * Math.max(0.02, wobbleAmp);
            cosmetic.rotationAngle = 0.0;
            cosmetic.gaitAmplitude = 0.08;
            cosmetic.gaitTuck = 0.65;
          } else if (this.currentPhase === "THRUST") {
            const stretch = Math.min(
              WEAVER_AI_TUNING.DASH.SQUASH_STRETCH.STRETCH_MAX,
              (speed / WEAVER_AI_TUNING.DASH.SQUASH_STRETCH.STRETCH_SPEED_BASIS) *
                WEAVER_AI_TUNING.DASH.SQUASH_STRETCH.STRETCH_MAX
            );
            cosmetic.targetScaleY = 1.0 + stretch;
            cosmetic.targetScaleX = 1.0 - stretch * 0.5;
            cosmetic.targetScaleZ = 1.0 - stretch * 0.5;
            cosmetic.wobbleAngle = 0.0;
            cosmetic.rotationAngle = Math.max(-maxRotation, Math.min(maxRotation, normalizedAngle));
            cosmetic.gaitAmplitude = 0.18;
            cosmetic.gaitTuck = -0.5;
          } else if (this.currentPhase === "RECOVER") {
            cosmetic.targetScaleY = 0.88;
            cosmetic.targetScaleX = 1.06;
            cosmetic.targetScaleZ = 1.06;
            const breatheFreq = 3.0;
            const breatheAmp = 0.03;
            cosmetic.wobbleAngle = Math.sin(aiComp.timeInState * breatheFreq) * breatheAmp;
            cosmetic.rotationAngle = 0.0;
            cosmetic.gaitAmplitude = 0.09;
            cosmetic.gaitFrequency = 3.0;
            cosmetic.gaitTuck = 0.3;
          }
        }

        if (this.currentPhase === "PREP") {
          // Wind-up: STRIKE telegraph ramps over the prep crouch (dash fires at thrust start).
          setWeaverTelegraph(
            aiComp,
            "STRIKE",
            1.0 - Math.max(0, this.phaseTimer) / WEAVER_AI_TUNING.DASH.PREP_TIME
          );
          const strobeHz = WEAVER_AI_TUNING.DASH.STROBE_FREQ;
          const step = Math.floor(this.phaseTimer * strobeHz);
          aiComp.hue =
            step % 2 === 0
              ? HASH_PREFIX + VISUAL_JUICE_CONFIG.WEAVER_COLORS.DASH_THRUST
              : windupHue(this.berserk);

          if (Math.random() < WEAVER_AI_TUNING.DASH.CAMERA_SHAKE_PREP_FREQ) {
            aiComp.shakeRequested = true;
            aiComp.shakeAmplitude = WEAVER_AI_TUNING.DASH.CAMERA_SHAKE_PREP_AMP;
            aiComp.shakeDuration = WEAVER_AI_TUNING.DASH.CAMERA_SHAKE_PREP_DUR;
          }

          if (this.phaseTimer <= 0.18) {
            const progress = (0.18 - this.phaseTimer) / 0.18;
            const transforms = ctx.stores.get<TransformComponent>("transform");
            const wTrans = transforms.get(ctx.refs.weaver);
            if (wTrans) {
              const dx = this.targetPos.x - wTrans.x;
              const dy = this.targetPos.y - wTrans.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              if (dist < 0.001) {
                aiComp.desiredVelocityX = 0;
                aiComp.desiredVelocityY = 0;
              } else {
                const pullBackForce = 12.0;
                aiComp.desiredVelocityX = -(dx / dist) * pullBackForce * progress;
                aiComp.desiredVelocityY = -(dy / dist) * pullBackForce * progress;
              }
            }
          } else {
            aiComp.desiredVelocityX = 0;
            aiComp.desiredVelocityY = 0;
          }

          if (this.phaseTimer <= 0) {
            this.startThrust(ctx);
          }
        } else if (this.currentPhase === "THRUST") {
          const traversalStore = ctx.stores.get<WeaverTraversalComponent>("weaverTraversal");
          const trav = traversalStore.get(ctx.refs.weaver);
          const isGraceOver =
            this.phaseTimer <
            WEAVER_AI_TUNING.DASH.THRUST_TIME - WEAVER_AI_TUNING.DASH.COLLISION_GRACE_TIME;
          const hitWallOrGround = isGraceOver && trav ? trav.isWallClinging || trav.isGrounded : false;

          if (this.phaseTimer <= 0 || hitWallOrGround) {
            if (hitWallOrGround) {
              const transforms = ctx.stores.get<TransformComponent>("transform");
              const wTrans = transforms.get(ctx.refs.weaver);
              if (wTrans) {
                ctx.broker.publish(GameEvent.WEAVER_WALL_HIT, {
                  x: wTrans.x,
                  y: wTrans.y,
                  wallNormalX: trav ? trav.wallNormalX : 0
                });
                if (wTrans.scaleVelX === undefined) wTrans.scaleVelX = 0;
                if (wTrans.scaleVelY === undefined) wTrans.scaleVelY = 0;
                if (wTrans.scaleVelZ === undefined) wTrans.scaleVelZ = 0;
                if (trav && trav.isWallClinging) {
                  wTrans.scaleVelX += -3.5;
                  wTrans.scaleVelY += 2.5;
                  wTrans.scaleVelZ += 2.5;
                } else if (trav && trav.isGrounded) {
                  wTrans.scaleVelY += -3.5;
                  wTrans.scaleVelX += 2.5;
                  wTrans.scaleVelZ += 2.5;
                }
              }
            }
            this.startRecover(ctx);
          }
        } else if (this.currentPhase === "RECOVER") {
          if (this.recoilShotTimer > 0) {
            this.recoilShotTimer -= dt;
            if (this.recoilShotTimer <= 0) {
              this.releaseRecoilShot(ctx, aiComp);
            } else {
              setWeaverTelegraph(
                aiComp,
                "VOLLEY",
                1.0 - this.recoilShotTimer / WEAVER_TELEGRAPH.STRIKE_CHARGE_TIME
              );
              aiComp.hue = windupHue(this.berserk);
            }
          }
          if (this.phaseTimer <= 0) {
            if (this.recoilShotTimer > 0) {
              // Never leave a charged bolt hanging if recovery ends first.
              this.releaseRecoilShot(ctx, aiComp);
            }
            this.strikeCount++;
            if (this.strikeCount >= this.maxStrikes) {
              return "ASCENDING";
            } else {
              this.startPrep(ctx);
            }
          }
        }
        return null;
      }
    }
