import { ISystem } from "../../contracts/ISystem";
import { SystemPhase } from "../../contracts/SystemPhase";
import { SystemContext } from "../../core/engine/SystemContext";
import {
  KinematicVelocityComponent,
  WeaverTraversalComponent,
  TransformComponent,
  KinematicTargetComponent,
  WeaverAIComponent,
  HealthComponent,
  WeaverSweepComponent,
  ActorCosmeticComponent
} from "../../core/ecs/Components";
import { ARENA_CONFIG } from "../../core/engine/ArenaConfig";
import { GameEvent } from "../../core/events/GameEvents";
import { WeaverSweepHelper } from "./WeaverSweepHelper";
import { SpatialQueryService } from "../../physics/systems/SpatialQueryService";
import { ISpatialQueryService } from "../../contracts/ISpatialQuery";
import * as BABYLON from "@babylonjs/core";

/**
 * Keep the Weaver's whole silhouette (body + splayed legs) inside the shaft: the centre may
 * not come closer to a wall face than its radius plus this clearance. Previously the wall
 * HOLD pose parked the centre 0.8 m past the ray-cast stop, sinking legs into the wall.
 */
const WEAVER_WALL_CLEARANCE = 0.5;
const WEAVER_MAX_CENTER_X =
  ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X - ARENA_CONFIG.ENTITY.WEAVER_RADIUS - WEAVER_WALL_CLEARANCE;

export class WeaverTraversalSystem implements ISystem {
  readonly phase = SystemPhase.Kinematics;
  private queryService: ISpatialQueryService;

  constructor(private context: SystemContext) {
    this.queryService = new SpatialQueryService(this.context);
  }

  public update(dt: number): void {
    const vel = this.context.stores
      .get<KinematicVelocityComponent>("velocity")
      .get(this.context.refs.weaver);
    const trav = this.context.stores
      .get<WeaverTraversalComponent>("weaverTraversal")
      .get(this.context.refs.weaver);
    const trans = this.context.stores
      .get<TransformComponent>("transform")
      .get(this.context.refs.weaver);
    const target = this.context.stores
      .get<KinematicTargetComponent>("target")
      .get(this.context.refs.weaver);
    const ai = this.context.stores.get<WeaverAIComponent>("weaverAI").get(this.context.refs.weaver);
    const health = this.context.stores.get<HealthComponent>("health").get(this.context.refs.weaver);
    const sweepStore = this.context.stores.get<WeaverSweepComponent>("weaverSweep");

    if (!vel || !trav || !trans || !target) return;

    const isStriking = ai && ai.state === "STRIKING";
    const isPatrolling = ai && ai.state === "PATROLLING";
    let sState = sweepStore.get(this.context.refs.weaver);

    const scene = this.context.visualQuery.getScene();
    const physicsEngine = scene?.getPhysicsEngine();
    const concreteEngine = physicsEngine ? (physicsEngine as BABYLON.PhysicsEngine) : null;

    if (isPatrolling) {
      if (!sState) {
        const dir = vel.x >= 0 ? 1 : -1;
        sState = {
          phase: "SWEEP",
          timer: 0.0,
          direction: dir
        };
        sweepStore.add(this.context.refs.weaver, sState);
      }

      WeaverSweepHelper.updateSweepPhase(dt, sState, health, vel, trans);

      if (sState.phase === "SWEEP" || sState.phase === "LAUNCH") {
        let nextX = trans.x + vel.x * dt;
        let hitWallNormal = 0;

        if (concreteEngine && Math.abs(vel.x) > 0.001) {
          const checkLength = Math.max(0.1, Math.abs(vel.x) * dt);
          const startX = trans.x + sState.direction * ARENA_CONFIG.ENTITY.WEAVER_RADIUS;

          const hitResult = this.queryService.castHorizontalRay(
            startX,
            trans.y,
            sState.direction,
            checkLength
          );

          if (hitResult.hasHit) {
            hitWallNormal = Math.sign(hitResult.hitNormalX);
            nextX = hitResult.hitPointX - sState.direction * ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
          }
        } else {
          const fallbackLimit =
            ARENA_CONFIG.HORIZONTAL.PLAY_AREA_HALF_WIDTH - ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
          if (nextX >= fallbackLimit) {
            nextX = fallbackLimit;
            hitWallNormal = -1;
          } else if (nextX <= -fallbackLimit) {
            nextX = -fallbackLimit;
            hitWallNormal = 1;
          }
        }

        // Shaft-interior clamp: reverse at the clearance line, before the legs reach the wall.
        if (
          hitWallNormal === 0 &&
          Math.abs(nextX) >= WEAVER_MAX_CENTER_X &&
          Math.sign(nextX) === Math.sign(vel.x || sState.direction)
        ) {
          hitWallNormal = nextX > 0 ? -1 : 1;
        }
        if (hitWallNormal !== 0) {
          nextX = Math.max(-WEAVER_MAX_CENTER_X, Math.min(WEAVER_MAX_CENTER_X, nextX));
        }

        if (hitWallNormal !== 0) {
          this.context.broker.publish(GameEvent.WEAVER_WALL_HIT, {
            x: nextX,
            y: trans.y,
            wallNormalX: hitWallNormal
          });

          WeaverSweepHelper.handleWallImpact(sState, vel, trans, hitWallNormal);
        }

        target.x = nextX;
        target.y = ARENA_CONFIG.VERTICAL.WEAVER_CEILING_Y;
        target.active = true;
      } else if (sState.phase === "HOLD") {
        target.y = ARENA_CONFIG.VERTICAL.WEAVER_CEILING_Y;
        target.active = true;
      }
    } else {
      target.x = trans.x + vel.x * dt;
      target.y = trans.y + vel.y * dt;
      target.active = true;
      sweepStore.remove(this.context.refs.weaver);
    }

    let isGrounded = false;
    let isWallClinging = false;
    let wallNormalX = 0;

    let clampedToWall = 0;
    if (!ai || ai.state !== "DEFEATED") {
      if (target.x > WEAVER_MAX_CENTER_X) {
        target.x = WEAVER_MAX_CENTER_X;
        if (vel.x > 0) vel.x = 0;
        clampedToWall = -1;
      } else if (target.x < -WEAVER_MAX_CENTER_X) {
        target.x = -WEAVER_MAX_CENTER_X;
        if (vel.x < 0) vel.x = 0;
        clampedToWall = 1;
      }
    }

    if (concreteEngine) {
      if (Math.abs(vel.x) > 0.01) {
        const dirX = Math.sign(vel.x);
        const checkLength = Math.max(0.1, Math.abs(vel.x) * dt);
        const startX = trans.x + dirX * ARENA_CONFIG.ENTITY.WEAVER_RADIUS;

        const hitResult = this.queryService.castHorizontalRay(startX, target.y, dirX, checkLength);

        if (hitResult.hasHit) {
          target.x = hitResult.hitPointX - dirX * ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
          if (vel.x * dirX > 0) vel.x = 0;
        }
      }

      const checkLengthDown = Math.max(0.1, Math.max(0, -vel.y) * dt);
      const startY = trans.y - ARENA_CONFIG.ENTITY.WEAVER_RADIUS;

      const floorHitResult = this.queryService.castVerticalRay(
        target.x,
        startY,
        -1,
        checkLengthDown
      );

      if (floorHitResult.hasHit && !isStriking) {
        isGrounded = true;
        target.y = floorHitResult.hitPointY + ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
        if (vel.y < 0) vel.y = 0;
      }

      const wallClingResult = this.queryService.checkAabbWallCling(
        target.x,
        target.y,
        ARENA_CONFIG.ENTITY.WEAVER_RADIUS
      );
      isWallClinging = wallClingResult.isWallClinging;
      wallNormalX = wallClingResult.wallNormalX;
    } else {
      const wallLimitFallback =
        ARENA_CONFIG.HORIZONTAL.PLAY_AREA_HALF_WIDTH - ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
      if (target.x > wallLimitFallback && (!sState || sState.phase !== "HOLD")) {
        target.x = wallLimitFallback;
        if (vel.x > 0) vel.x = 0;
      } else if (target.x < -wallLimitFallback && (!sState || sState.phase !== "HOLD")) {
        target.x = -wallLimitFallback;
        if (vel.x < 0) vel.x = 0;
      }

      const ceilingLimit = ARENA_CONFIG.VERTICAL.CEILING_Y;
      const floorLimit = isStriking
        ? ARENA_CONFIG.VERTICAL.FLOOR_Y - 70.0
        : ARENA_CONFIG.VERTICAL.FLOOR_Y;
      if (target.y > ceilingLimit) {
        target.y = ceilingLimit;
        if (vel.y > 0) vel.y = 0;
      } else if (target.y < floorLimit) {
        target.y = floorLimit;
        if (vel.y < 0) vel.y = 0;
        isGrounded = !isStriking;
      } else {
        const wallThreshold = wallLimitFallback - 0.2;
        if (Math.abs(target.x) >= wallThreshold) {
          isWallClinging = true;
          wallNormalX = target.x > 0 ? -1 : 1;
        }
      }
    }

    if (clampedToWall !== 0 && !isWallClinging) {
      // Reaching the clearance line counts as meeting the wall (ends strike thrusts cleanly).
      isWallClinging = true;
      wallNormalX = clampedToWall;
    }

    trav.isGrounded = isGrounded;
    trav.isWallClinging = isWallClinging;
    trav.wallNormalX = wallNormalX;

    if (trans) {
      if (isPatrolling && sState && sState.phase === "HOLD") {
        // direction holds the wall normal: +1 = left wall, -1 = right wall.
        target.x = -sState.direction * WEAVER_MAX_CENTER_X;
      }
    }

    const cosmeticStore = this.context.stores.get<ActorCosmeticComponent>("cosmetic");
    const cosmetic = cosmeticStore ? cosmeticStore.get(this.context.refs.weaver) : undefined;
    if (cosmetic && ai) {
      if (ai.state !== "DEFEATED") {
        if (trav.isWallClinging) {
          const breath = ai.state === "PATROLLING" ? Math.sin(ai.timeInState * 10.0) * 0.015 : 0.0;
          cosmetic.targetScaleX = 0.75 + breath;
          cosmetic.targetScaleY = 1.15 - breath * 0.5;
          cosmetic.targetScaleZ = 1.15 - breath * 0.5;
          cosmetic.wobbleAngle = 0.0;
          cosmetic.rotationAngle = 0.0;
        } else if (trav.isGrounded) {
          cosmetic.targetScaleY = 0.75;
          cosmetic.targetScaleX = 1.15;
          cosmetic.targetScaleZ = 1.15;
          cosmetic.wobbleAngle = 0.0;
          cosmetic.rotationAngle = 0.0;
        }
      }
    }
  }
}
