import { getWeaverAbdomenTip, HASH_PREFIX } from "../../../core/utils/EngineUtils";
import { IWeaverState, WeaverStateType } from "../IWeaverState";
import {
  WEAVER_AI_TUNING,
  VISUAL_JUICE_CONFIG,
  ARENA_CONFIG
} from "../../../core/engine/ArenaConfig";
import { SystemContext } from "../../../core/engine/SystemContext";
import {
  TransformComponent,
  WeaverAIComponent,
  ActorCosmeticComponent,
  KinematicVelocityComponent
} from "../../../core/ecs/Components";
import { WEAVER_TELEGRAPH, volleyChargeTime } from "../WeaverTelegraphTuning";
import {
  cancelPendingWeaverTelegraph,
  fireWeaverTelegraph,
  isWeaverBerserk,
  planVolley,
  setWeaverTelegraph,
  windupHue
} from "../WeaverTelegraph";

/**
 * Ceiling patrol with periodic web volleys.
 *
 * The Weaver stays dark and calm while it patrols. A volley is announced by a wind-up
 * (telegraphKind "VOLLEY"): the hue flares acid lime (red-orange in berserk), the bolt charges
 * at the spinneret and ProjectileSystem draws the aim lane(s) + reticle on the larva. Berserk
 * volleys wind up a little faster and release a 3-5 bolt fan (side bolts are trap-only silk).
 */
export class WeaverPatrollingState implements IWeaverState {
  public readonly type: WeaverStateType = "PATROLLING";
  public readonly name = "PATROLLING CEILING";
  public readonly hue = HASH_PREFIX + VISUAL_JUICE_CONFIG.WEAVER_COLORS.SWEEPING;

  /** Time since the last volley (or state entry). */
  private shootTimer = 0.0;
  /** Idle gap before the next wind-up starts. */
  private idleDelay = 1.4;
  private windingUp = false;
  private chargeTime: number = WEAVER_TELEGRAPH.PATROL_CHARGE_TIME;
  private windupBerserk = false;

  private rollIdleDelay(berserk: boolean): number {
    return berserk
      ? WEAVER_TELEGRAPH.BERSERK_IDLE_MIN + Math.random() * WEAVER_TELEGRAPH.BERSERK_IDLE_SPAN
      : WEAVER_TELEGRAPH.PATROL_IDLE_MIN + Math.random() * WEAVER_TELEGRAPH.PATROL_IDLE_SPAN;
  }

  public enter(ctx: SystemContext): void {
    const berserk = isWeaverBerserk(ctx);
    this.shootTimer = 0.0;
    this.windingUp = false;
    this.idleDelay = this.rollIdleDelay(berserk);

    const ai = ctx.stores.get<WeaverAIComponent>("weaverAI").get(ctx.refs.weaver);
    if (ai) {
      ai.isThrusting = false;
      ai.hue = this.hue;
      const patrolSpeed = berserk
        ? WEAVER_AI_TUNING.PATROL.SPEED_BERSERK
        : WEAVER_AI_TUNING.PATROL.SPEED_NORMAL;
      ai.desiredVelocityX = patrolSpeed;
      ai.desiredVelocityY = 0;
    }
  }

  public exit(ctx: SystemContext): void {
    const ai = ctx.stores.get<WeaverAIComponent>("weaverAI").get(ctx.refs.weaver);
    if (ai) cancelPendingWeaverTelegraph(ai);
    this.windingUp = false;
  }

  private requestShot(ctx: SystemContext, ai: WeaverAIComponent, isRelease: boolean): void {
    const transforms = ctx.stores.get<TransformComponent>("transform");
    const wTrans = transforms.get(ctx.refs.weaver);
    const pTrans = transforms.get(ctx.refs.player);
    if (!wTrans || (isRelease && !pTrans)) return;
    const tipWorld = getWeaverAbdomenTip(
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
    ai.shootRequested = true;
    ai.shootOriginX = tipWorld.x;
    ai.shootOriginY = tipWorld.y;
    ai.shootTargetX = isRelease && pTrans ? pTrans.x : 0;
    ai.shootTargetY = isRelease && pTrans ? pTrans.y : 0;
    ai.shootIsRelease = isRelease;
  }

  public update(ctx: SystemContext, dt: number): WeaverStateType | null {
    const aiComp = ctx.stores.get<WeaverAIComponent>("weaverAI").get(ctx.refs.weaver);
    if (!aiComp) return null;

    const wVel = ctx.stores.get<KinematicVelocityComponent>("velocity").get(ctx.refs.weaver);
    const cosmeticStore = ctx.stores.get<ActorCosmeticComponent>("cosmetic");
    const cosmetic = cosmeticStore ? cosmeticStore.get(ctx.refs.weaver) : undefined;
    if (cosmetic && wVel) {
      const speed = Math.abs(wVel.x);
      const speedScale = Math.min(1.45, Math.max(0.45, speed / 4.5));
      cosmetic.emissiveHue = aiComp.hue;
      const pulse =
        Math.sin(aiComp.timeInState * WEAVER_AI_TUNING.ANIMATION.PULSE_FREQ) *
        WEAVER_AI_TUNING.ANIMATION.PULSE_BASE;
      cosmetic.targetScaleX = 1.0 + pulse;
      cosmetic.targetScaleY = 1.0 - pulse;
      cosmetic.targetScaleZ = 1.0;
      cosmetic.springStiffness = 120;
      cosmetic.springDamping = 22;

      const rollAngle = -wVel.x * WEAVER_AI_TUNING.ANIMATION.ROLL_ANGLE_SCALE;
      const mathAngle =
        Math.sin(aiComp.timeInState * WEAVER_AI_TUNING.ANIMATION.YAW_PITCH_ROLL_FREQ) *
        WEAVER_AI_TUNING.ANIMATION.YAW_PITCH_ROLL_AMP;
      cosmetic.wobbleAngle = mathAngle;
      cosmetic.rotationAngle = rollAngle;
      cosmetic.rotationSpeed = WEAVER_AI_TUNING.ANIMATION.LERP_RATE;

      cosmetic.gaitAmplitude = 0.13 * speedScale;
      cosmetic.gaitFrequency = 0.0; // Use dynamic traction
      cosmetic.gaitTuck = 0.0;
    }

    // QA fixture (`?qa=1` only): volleys are held, so never start (or keep) a wind-up that
    // could not fire. The Weaver stays calm.
    if (ctx.runtime.qaHoldFire) {
      if (this.windingUp) {
        this.windingUp = false;
        cancelPendingWeaverTelegraph(aiComp);
        aiComp.hue = this.hue;
      }
      this.shootTimer = 0.0;
      return null;
    }

    this.shootTimer += dt;

    if (!this.windingUp && this.shootTimer >= this.idleDelay) {
      // Wind-up start: flare, charge the bolt at the spinneret, lock the aim.
      const berserk = isWeaverBerserk(ctx);
      this.windingUp = true;
      this.windupBerserk = berserk;
      this.chargeTime = volleyChargeTime(false, berserk);
      planVolley(ctx, berserk);
      aiComp.hue = windupHue(berserk);
      aiComp.shakeRequested = true;
      aiComp.shakeAmplitude = 0.12;
      aiComp.shakeDuration = 0.15;
      this.requestShot(ctx, aiComp, false);
    }

    if (this.windingUp) {
      const elapsed = this.shootTimer - this.idleDelay;
      if (elapsed >= this.chargeTime) {
        // Release: progress hits 1 on this tick (reset by the brain next tick).
        this.requestShot(ctx, aiComp, true);
        fireWeaverTelegraph(aiComp, "VOLLEY");
        this.windingUp = false;
        this.shootTimer = 0.0;
        this.idleDelay = this.rollIdleDelay(this.windupBerserk);
        aiComp.hue = this.hue;
      } else {
        setWeaverTelegraph(aiComp, "VOLLEY", elapsed / this.chargeTime);
        // A wind-up flares for its whole length (the berserk palette can kick in mid-charge).
        aiComp.hue = windupHue(this.windupBerserk);
      }
    }
    return null;
  }
}
