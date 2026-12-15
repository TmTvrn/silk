import { SystemContext } from "../../core/engine/SystemContext";
import { WEAVER_AI_TUNING } from "../../core/engine/ArenaConfig";
import {
  ActorCosmeticComponent,
  HealthComponent,
  KinematicVelocityComponent,
  TransformComponent,
  WeaverAIComponent
} from "../../core/ecs/Components";
import { WEAVER_TELEGRAPH } from "../../gameplay/weaver/WeaverTelegraphTuning";
import { WeaverPoseState } from "../mesh/WeaverVisualFactory";

/** Visual-only pose tuning. */
const WEAVER_POSE_TUNING = {
  /** Wind-up spring (underdamped so the release overshoots into a forward snap). */
  SPRING_K: 320.0,
  SPRING_DAMPING: 15.0,
  /** Velocity kick applied the instant an attack fires (progress drops back to 0). */
  RELEASE_KICK: -26.0,
  /** Progress above which the body starts to tremble ("about to fire"). */
  TREMBLE_START: 0.7,
  AIM_SMOOTHING: 10.0,
  THRUST_BLEND: 12.0,
  BERSERK_BLEND: 3.0,
  DEFEAT_BLEND: 2.6,
  /** Lime hue the attack states use while charging (fallback if the contract is unwritten). */
  TELEGRAPH_HEX: "#dffe00",
  BERSERK_TELEGRAPH_HEX: "#ff3b1f",
  SHOCKWAVE_TELEGRAPH_HEX: "#eab308"
} as const;

/**
 * Converts the Weaver attack contract (`telegraphProgress` / `telegraphKind`) into a
 * readable body pose: anticipation while winding up, a snap-through follow-through when
 * the attack fires, plus thrust, berserk-agitation and death-curl blends. Pure visual
 * state: it never writes gameplay components.
 */
export class WeaverPoseDriver {
  private prevProgress = 0.0;
  private fallbackTimer = 0.0;
  private latchedKind: WeaverPoseState["kind"] = "NONE";

  constructor(private readonly context: SystemContext) {}

  public reset(pose: WeaverPoseState): void {
    pose.windup = 0;
    pose.windupVel = 0;
    pose.progress = 0;
    pose.kind = "NONE";
    pose.tremble = 0;
    pose.berserk = 0;
    pose.thrust = 0;
    pose.defeated = 0;
    this.prevProgress = 0;
    this.fallbackTimer = 0;
    this.latchedKind = "NONE";
  }

  public update(pose: WeaverPoseState, dt: number): void {
    if (dt <= 0) return;
    const tuning = WEAVER_POSE_TUNING;
    const wId = this.context.refs.weaver;
    const ai = this.context.stores.get<WeaverAIComponent>("weaverAI").get(wId);
    const cosmetic = this.context.stores.get<ActorCosmeticComponent>("cosmetic").get(wId);
    const health = this.context.stores.get<HealthComponent>("health").get(wId);
    const transforms = this.context.stores.get<TransformComponent>("transform");
    const wTrans = transforms.get(wId);
    const pTrans = transforms.get(this.context.refs.player);

    pose.clock += dt;

    // ── Wind-up progress: shared contract first, hue-based fallback otherwise ──
    let progress = 0.0;
    let kind: WeaverPoseState["kind"] = "NONE";
    if (ai && ai.telegraphProgress !== undefined) {
      progress = Math.max(0, Math.min(1, ai.telegraphProgress));
      kind = ai.telegraphKind ?? "NONE";
      if (progress > 0 && kind === "NONE") kind = ai.state === "STRIKING" ? "STRIKE" : "VOLLEY";
    } else if (ai && cosmetic) {
      const hue = cosmetic.emissiveHue;
      let duration = 0;
      if (hue === tuning.TELEGRAPH_HEX || hue === tuning.BERSERK_TELEGRAPH_HEX) {
        const striking = ai.state === "STRIKING";
        duration = striking ? WEAVER_AI_TUNING.DASH.PREP_TIME : WEAVER_TELEGRAPH.PATROL_CHARGE_TIME;
        kind = striking ? "STRIKE" : "VOLLEY";
      } else if (ai.state === "SHOCKWAVE" && hue === tuning.SHOCKWAVE_TELEGRAPH_HEX) {
        duration = 0.85;
        kind = "SHOCKWAVE";
      }
      if (duration > 0) {
        this.fallbackTimer += dt;
        progress = Math.min(1, this.fallbackTimer / duration);
      } else {
        this.fallbackTimer = 0;
      }
    }
    if (ai && ai.state === "DEFEATED") {
      progress = 0;
      kind = "NONE";
    }

    const released = this.prevProgress > 0.55 && progress < this.prevProgress - 0.25;
    if (kind !== "NONE" && progress > 0) this.latchedKind = kind;
    this.prevProgress = progress;
    pose.progress = progress;

    // Ease-out so the pose is already readable early in the wind-up, then holds.
    const inv = 1 - progress;
    const target = progress > 0 ? 1 - inv * inv * inv : 0;
    if (released) {
      pose.windupVel = Math.min(pose.windupVel, tuning.RELEASE_KICK * Math.max(0.6, pose.windup));
    }
    // Semi-implicit spring integration in small steps (stable under hit-stop / slow-mo dt).
    let remaining = Math.min(dt, 0.1);
    while (remaining > 1e-5) {
      const h = Math.min(remaining, 1 / 120);
      const accel = (target - pose.windup) * tuning.SPRING_K - pose.windupVel * tuning.SPRING_DAMPING;
      pose.windupVel += accel * h;
      pose.windup += pose.windupVel * h;
      remaining -= h;
    }
    pose.windup = Math.max(-0.9, Math.min(1.15, pose.windup));
    if (progress <= 0 && Math.abs(pose.windup) < 0.01 && Math.abs(pose.windupVel) < 0.05) {
      this.latchedKind = "NONE";
    }
    pose.kind = this.latchedKind;
    pose.tremble =
      progress > tuning.TREMBLE_START ? (progress - tuning.TREMBLE_START) / (1 - tuning.TREMBLE_START) : 0;

    // ── Aim toward the larva (latched while snapping through) ──
    if (wTrans && pTrans && pose.windup >= -0.05) {
      let ax = pTrans.x - wTrans.x;
      let ay = pTrans.y - wTrans.y;
      const len = Math.sqrt(ax * ax + ay * ay);
      if (len > 1e-3) {
        ax /= len;
        ay /= len;
        const k = 1 - Math.exp(-dt * tuning.AIM_SMOOTHING);
        pose.aimX += (ax - pose.aimX) * k;
        pose.aimY += (ay - pose.aimY) * k;
        const n = Math.sqrt(pose.aimX * pose.aimX + pose.aimY * pose.aimY) || 1;
        pose.aimX /= n;
        pose.aimY /= n;
      }
    }

    // ── Dash thrust: legs trail behind the lunge ──
    const thrusting = !!ai && ai.state === "STRIKING" && !!ai.isThrusting;
    const vel = this.context.stores.get<KinematicVelocityComponent>("velocity").get(wId);
    if (thrusting && vel) {
      const vl = Math.sqrt(vel.x * vel.x + vel.y * vel.y);
      if (vl > 0.5) {
        pose.thrustDirX = vel.x / vl;
        pose.thrustDirY = vel.y / vl;
      }
    }
    pose.thrust += ((thrusting ? 1 : 0) - pose.thrust) * (1 - Math.exp(-dt * tuning.THRUST_BLEND));

    // ── Berserk agitation + death curl ──
    const berserk =
      !!health && health.max > 0 && health.current < health.max * WEAVER_AI_TUNING.BERSERK_HP_THRESHOLD;
    pose.berserk += ((berserk ? 1 : 0) - pose.berserk) * (1 - Math.exp(-dt * tuning.BERSERK_BLEND));
    const defeated = !!ai && ai.state === "DEFEATED";
    pose.defeated += ((defeated ? 1 : 0) - pose.defeated) * (1 - Math.exp(-dt * tuning.DEFEAT_BLEND));
  }
}
