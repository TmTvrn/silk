import { triggerMeshFadeIn } from "../../core/utils/EngineUtils";
import { ISystem } from "../../contracts/ISystem";
import { SubscriptionTracker } from "../../core/utils/EngineUtils";
import { SystemPhase, InitPhase } from "../../contracts/SystemPhase";
import { SystemContext } from "../../core/engine/SystemContext";
import {
  TransformComponent,
  TraversalStateComponent,
  WallBugComponent,
  SpikeBugComponent,
  StickySurfaceComponent,
  ProjectileComponent,
  HealthComponent,
  ParticleRequestComponent
} from "../../core/ecs/Components";
import { HAZARD_DISPERSE_STRATEGY, MaterializeImplosionStrategy } from "../juice/ParticleStrategies";
import { ARENA_CONFIG } from "../../core/engine/ArenaConfig";
import { computeHazardPressure, computePlayBand, createPlayBand } from "../juice/PlayfieldBounds";
import { GameEvent } from "../../core/events/GameEvents";
import { FaunaVisualFactory } from "../../visual/mesh/FaunaVisualFactory";
import * as BABYLON from "@babylonjs/core";

interface PooledSpikeBug {
  entityId: number;
  rootNode: BABYLON.TransformNode;
  active: boolean;
  /** > 0 while the bug burrows back into the wall at the edge of the play band. */
  leaving: number;
}

const BODY_HEIGHT = 5.5;
const BODY_WIDTH = 1.1;
const WALK_SPEED = 4.25;
const LEAVE_TIME = 0.35;
/**
 * Minimum vertical gap between a spike bug and a wall bug on the same wall, as a multiple of
 * their combined half-heights. The two families have distinct silhouettes; stacking them on one
 * wall section would hide that, so they never share one.
 */
const FAMILY_GAP = 1.5;

export class SpikeBugSystem implements ISystem {
  readonly phase = SystemPhase.Gameplay;
  readonly initPhase = InitPhase.Gameplay;

  private spawnTimer = 0.0;
  private spawnLeft = true;
  private readonly band = createPlayBand();

  private bugPool: PooledSpikeBug[] = [];
  private readonly POOL_SIZE = 4;
  private _tracker = new SubscriptionTracker();

  constructor(private context: SystemContext) {}

  /**
   * Steady wall pressure that ramps modestly with the fight instead of drying up: one bug at a
   * time while the player learns the shaft, two once the Weaver has been hit, three under
   * high pressure (altitude + berserk). Cadence tightens from 5.6 s to 3.7 s.
   */
  private getSpawnInterval(pressure: number): number {
    return 5.6 - 1.9 * pressure;
  }

  private getMaxActive(pressure: number): number {
    let cap = 1;
    if (this.context.runtime.weaverDamageCount >= 1) cap++;
    if (pressure >= 0.75) cap++;
    return Math.min(this.POOL_SIZE, cap);
  }

  public init(): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;

    for (let i = 0; i < this.POOL_SIZE; i++) {
      const bugId = this.context.world.create();
      const bugRoot = FaunaVisualFactory.buildSpikeBug(bugId, scene, "LEFT");
      bugRoot.setEnabled(false);
      bugRoot.position.set(0, -999, 0);

      this.context.visualRegistration.registerTransformNode(bugId, bugRoot);

      this.bugPool.push({
        entityId: bugId,
        rootNode: bugRoot,
        active: false,
        leaving: 0
      });
    }
    // The first spike bug walks on early so the opening already reads as a hostile shaft.
    this.spawnTimer = this.getSpawnInterval(0) - 1.0;

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.clearAllBugs();
        this.spawnTimer = this.getSpawnInterval(0) - 1.0;
        this.spawnLeft = true;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DIED, () => {
        this.disperseAll();
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_OVER, () => {
        this.clearAllBugs();
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_WIN, () => {
        this.clearAllBugs();
      })
    );
  }

  public update(dt: number): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;

    const healthStore = this.context.stores.get<HealthComponent>("health");
    const wHealth = healthStore.get(this.context.refs.weaver);

    computePlayBand(scene, this.band);
    if (this.context.runtime.gameStarted && wHealth && wHealth.current > 0) {
      const pressure = computeHazardPressure(this.context);
      this.spawnTimer += dt;
      let activeCount = 0;
      for (let i = 0; i < this.bugPool.length; i++) if (this.bugPool[i].active) activeCount++;
      const currentSpawnInterval = this.getSpawnInterval(pressure);

      if (this.spawnTimer >= currentSpawnInterval && activeCount < this.getMaxActive(pressure)) {
        // Blocked spawns (player clinging low on both walls) retry shortly.
        this.spawnTimer = this.spawnBugFromPool() ? 0.0 : currentSpawnInterval - 0.4;
      }
    }

    const currentScrollSpeed = this.context.runtime.currentScrollSpeed;
    const transformStore = this.context.stores.get<TransformComponent>("transform");
    const sBugStore = this.context.stores.get<SpikeBugComponent>("spikeBug");
    const stickyStore = this.context.stores.get<StickySurfaceComponent>("stickySurface");

    for (let i = 0; i < this.bugPool.length; i++) {
      const pBug = this.bugPool[i];
      if (!pBug.active) continue;

      const bug = sBugStore.get(pBug.entityId);
      const trans = transformStore.get(pBug.entityId);
      const sticky = stickyStore.get(pBug.entityId);

          if (!bug || !trans || !sticky) continue;

          if (bug.state === "WALKING_UP") {
            bug.y += bug.speed * dt;
            sticky.speed = -bug.speed;
          } else {
            bug.y -= currentScrollSpeed * dt;
            sticky.speed = 0;
          }

          const halfH = bug.height * 0.5;
          if (pBug.leaving > 0) {
            pBug.leaving -= dt;
            const k = Math.max(0, pBug.leaving / LEAVE_TIME);
            pBug.rootNode.getChildMeshes(false).forEach((m) => {
              m.visibility = k;
            });
            if (pBug.leaving <= 0) {
              this.recycleBug(pBug);
              continue;
            }
          } else if (
            (bug.state === "WALKING_UP" && bug.y + halfH > this.band.top - 0.2) ||
            (bug.state !== "WALKING_UP" && bug.y - halfH < this.band.bottom + 0.2) ||
            Math.abs(bug.y - this.band.cameraY) > 40 ||
            // Climbing into a wall bug crawling down the same wall: yield (burrow out) before
            // the two families stack on one wall section.
            this.isNearWallBug(Math.sign(bug.x), bug.y, halfH)
          ) {
            // Burrow into the wall before reaching a HUD bar instead of hiding under it.
            this.beginLeaving(pBug, bug);
          }

          trans.x = bug.x;
          trans.y = bug.y;
          pBug.rootNode.position.set(bug.x, bug.y, 0);

          const legFrequency = 12.0;
          bug.gaitPhase = (bug.gaitPhase + legFrequency * dt) % (Math.PI * 2.0);

          pBug.rootNode.getChildren().forEach((child) => {
            if (child.name.startsWith("leg_joint")) {
              const legIdx = parseInt(child.name.substring(child.name.lastIndexOf("_") + 1)) || 0;
              const swing = Math.sin(bug.gaitPhase + legIdx * 1.5) * 0.25;
              (child as BABYLON.TransformNode).rotation.z = swing;
            }

            if (child.name === "spikes") {
              if (bug.spikesDisarmed) {
                child.setEnabled(false);
              } else {
                child.setEnabled(true);
              }
            }
          });
        }
      }

      private beginLeaving(pBug: PooledSpikeBug, bug: SpikeBugComponent): void {
        pBug.leaving = LEAVE_TIME;
        const sticky = this.context.stores.get<StickySurfaceComponent>("stickySurface").get(pBug.entityId);
        if (sticky) sticky.isActive = false;
        bug.spikesDisarmed = true;
        const reqStore = this.context.stores.get<ParticleRequestComponent>("particleRequest");
        if (reqStore) {
          const reqId = this.context.world.create();
          reqStore.add(reqId, {
            strategy: new MaterializeImplosionStrategy(new BABYLON.Color3(0.95, 0.12, 0.12)),
            x: bug.x,
            y: bug.y,
            z: 0
          });
        }
      }

      /**
       * Fairness: never start a bug on the wall the player is clinging to (it would walk
       * straight up into a charging player), nor right under a player hugging that wall.
       */
      private isSideBlocked(sideSign: number, spawnY: number): boolean {
        const pT = this.context.stores.get<TransformComponent>("transform").get(this.context.refs.player);
        const trav = this.context.stores.get<TraversalStateComponent>("traversal").get(this.context.refs.player);
        if (!pT || Math.sign(pT.x) !== sideSign) return false;
        const wallX = ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X;
        if (trav && trav.state === "WALL_STICKING" && Math.abs(pT.x) > wallX - 2.5) return true;
        return Math.abs(pT.x) > wallX - 1.2 && pT.y < spawnY + BODY_HEIGHT * 0.5 + 6.0;
      }

      /** A wall bug on this wall within FAMILY_GAP x the combined half-heights of `y`. */
      private isNearWallBug(sideSign: number, y: number, halfH: number): boolean {
        for (const [, wb] of this.context.stores.get<WallBugComponent>("wallBug").entries()) {
          if (Math.sign(wb.x) !== sideSign) continue;
          if (Math.abs(wb.y - y) < FAMILY_GAP * (halfH + wb.height * 0.5)) return true;
        }
        return false;
      }

      /** Any wall bug on this wall that the climbing bug would run into. */
      private hasWallBugOnSide(sideSign: number): boolean {
        for (const [, wb] of this.context.stores.get<WallBugComponent>("wallBug").entries()) {
          if (Math.sign(wb.x) === sideSign) return true;
        }
        return false;
      }

      private spawnBugFromPool(): boolean {
        const scene = this.context.visualQuery.getScene();
        if (!scene) return false;

        const pBug = this.bugPool.find((p) => !p.active);
        if (!pBug) return false;

        computePlayBand(scene, this.band);
        // Materialise fully inside the play band, just above the bottom HUD bar.
        const startY = this.band.bottom + BODY_HEIGHT * 0.5 + 0.35;

        const isTwoWallsAllowed = this.context.runtime.weaverDamageCount >= 1;
        let sideSign = isTwoWallsAllowed
          ? (this.spawnLeft ? -1 : 1)
          : -1;
        if (isTwoWallsAllowed) {
          // Prefer the wall with fewer wall bugs so the two hazard types don't pile up.
          let wallLeft = 0;
          let wallRight = 0;
          for (const [, wb] of this.context.stores.get<WallBugComponent>("wallBug").entries()) {
            if (wb.x < 0) wallLeft++;
            else wallRight++;
          }
          if (wallLeft !== wallRight) sideSign = wallLeft < wallRight ? -1 : 1;
        }
        if (this.isSideBlocked(sideSign, startY)) {
          if (!isTwoWallsAllowed || this.isSideBlocked(-sideSign, startY)) return false;
          sideSign = -sideSign;
        }
        // Keep the two hazard families on separate wall sections: never materialise near a
        // wall bug, and prefer a wall with no wall bug to climb into at all.
        const halfH = BODY_HEIGHT * 0.5;
        const crowded = (side: number) => this.isSideBlocked(side, startY) || this.isNearWallBug(side, startY, halfH);
        if (crowded(sideSign) || (isTwoWallsAllowed && this.hasWallBugOnSide(sideSign) && !this.hasWallBugOnSide(-sideSign))) {
          if (!isTwoWallsAllowed || crowded(-sideSign)) {
            if (crowded(sideSign)) return false;
          } else {
            sideSign = -sideSign;
          }
        }

        const startX = sideSign * ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X;

        // Spikes face into the shaft.
        const spikedSide: "LEFT" | "RIGHT" = sideSign < 0 ? "RIGHT" : "LEFT";

        if (isTwoWallsAllowed) {
          this.spawnLeft = sideSign > 0;
        }

        this.context.visualRegistration.unregisterTransformNode(pBug.entityId);
        pBug.rootNode.dispose();

        pBug.rootNode = FaunaVisualFactory.buildSpikeBug(pBug.entityId, scene, spikedSide);
        this.context.visualRegistration.registerTransformNode(pBug.entityId, pBug.rootNode);

        pBug.rootNode.position.set(startX, startY, 0);
        pBug.rootNode.setEnabled(true);
        triggerMeshFadeIn(pBug.rootNode, 0.4);

        const bodyHeight = BODY_HEIGHT;
        const bodyWidth = BODY_WIDTH;

        this.context.stores.get<TransformComponent>("transform").add(pBug.entityId, {
          x: startX,
          y: startY,
          z: 0,
          qx: 0,
          qy: 0,
          qz: 0,
          qw: 1,
          prevX: startX,
          prevY: startY,
          prevZ: 0,
          prevQx: 0,
          prevQy: 0,
          prevQz: 0,
          prevQw: 1,
          scaleX: 1.0,
          scaleY: 1.0,
          scaleZ: 1.0,
          prevScaleX: 1.0,
          prevScaleY: 1.0,
          prevScaleZ: 1.0
        });

        this.context.stores.get<SpikeBugComponent>("spikeBug").add(pBug.entityId, {
          state: "WALKING_UP",
          x: startX,
          y: startY,
          width: bodyWidth,
          height: bodyHeight,
          speed: WALK_SPEED,
          gaitPhase: 0.0,
          spikedSide,
          spikesDisarmed: false
        });

        this.context.stores.get<StickySurfaceComponent>("stickySurface").add(pBug.entityId, {
          isActive: true,
          width: bodyWidth,
          height: bodyHeight,
          speed: -WALK_SPEED
        });

        pBug.active = true;
        pBug.leaving = 0;

        const reqStore = this.context.stores.get<ParticleRequestComponent>("particleRequest");
        if (reqStore) {
          const reqId = this.context.world.create();
          reqStore.add(reqId, {
            strategy: new MaterializeImplosionStrategy(new BABYLON.Color3(0.95, 0.12, 0.12)),
            x: startX,
            y: startY,
            z: 0
          });
        }
        return true;
      }

      /**
       * Killing blow: every live bug pops (a brief ember puff) and is gone at once, so the death
       * shatter plays in a clear shaft instead of among leftover hazards.
       */
      private disperseAll(): void {
        const bugStore = this.context.stores.get<SpikeBugComponent>("spikeBug");
        const reqStore = this.context.stores.get<ParticleRequestComponent>("particleRequest");
        for (let i = 0; i < this.bugPool.length; i++) {
          const pBug = this.bugPool[i];
          if (!pBug.active) continue;
          const bug = bugStore.get(pBug.entityId);
          if (!bug) continue;
          if (reqStore) {
            reqStore.add(this.context.world.create(), {
              strategy: HAZARD_DISPERSE_STRATEGY,
              x: bug.x,
              y: bug.y,
              z: 0
            });
          }
          this.recycleBug(pBug);
        }
      }

      private recycleBug(pBug: PooledSpikeBug): void {
        pBug.active = false;
        pBug.leaving = 0;
        pBug.rootNode.getChildMeshes(false).forEach((m) => {
          m.visibility = 1;
        });
        pBug.rootNode.setEnabled(false);
        pBug.rootNode.position.set(0, -999, 0);

        this.context.stores.get<SpikeBugComponent>("spikeBug").remove(pBug.entityId);
        this.context.stores.get<StickySurfaceComponent>("stickySurface").remove(pBug.entityId);

        const projStore = this.context.stores.get<ProjectileComponent>("projectile");
        if (projStore) {
          for (const [projId, proj] of projStore.entries()) {
            if (proj.isStuckToBug && proj.stickyEntityId === pBug.entityId) {
              proj.isActive = false;
              proj.isStuck = false;
              proj.isStuckToBug = false;
              proj.stickyEntityId = undefined;
              const mesh = this.context.visualQuery.getTransformNode(projId);
              if (mesh instanceof BABYLON.AbstractMesh) {
                mesh.isVisible = false;
                mesh.setEnabled(false);
                mesh.position.set(0, -999, 0);
                mesh.rotationQuaternion = BABYLON.Quaternion.Identity();
              }
            }
          }
        }

        const transformStore = this.context.stores.get<TransformComponent>("transform");
        const trans = transformStore.get(pBug.entityId);
        if (trans) {
          trans.x = 0;
          trans.y = -999;
          trans.prevX = 0;
          trans.prevY = -999;
        }
      }

      private clearAllBugs(): void {
        for (let i = 0; i < this.bugPool.length; i++) {
          this.recycleBug(this.bugPool[i]);
        }
        this.spawnTimer = this.getSpawnInterval(0) - 1.0;
        this.spawnLeft = true;
      }

      public dispose(): void {
        this._tracker.clear();
        for (let i = 0; i < this.bugPool.length; i++) {
          const pBug = this.bugPool[i];
          this.context.visualRegistration.unregisterTransformNode(pBug.entityId);
        }
        this.bugPool = [];
      }
    }
