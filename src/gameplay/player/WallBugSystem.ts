import { triggerMeshFadeIn } from "../../core/utils/EngineUtils";
import { ISystem } from "../../contracts/ISystem";
import { SubscriptionTracker } from "../../core/utils/EngineUtils";
import { SystemPhase, InitPhase } from "../../contracts/SystemPhase";
import { SystemContext } from "../../core/engine/SystemContext";
import {
  TransformComponent,
  TraversalStateComponent,
  SpikeBugComponent,
  WallBugComponent,
  StickySurfaceComponent,
  ProjectileComponent,
  HealthComponent,
  ParticleRequestComponent
} from "../../core/ecs/Components";
import { HAZARD_DISPERSE_STRATEGY, MaterializeImplosionStrategy } from "../juice/ParticleStrategies";
import {
  computeHazardPressure,
  computePlayBand,
  createPlayBand,
  isWeaverBerserk
} from "../juice/PlayfieldBounds";

import { ARENA_CONFIG } from "../../core/engine/ArenaConfig";
import { GameEvent } from "../../core/events/GameEvents";
import { FaunaVisualFactory } from "../../visual/mesh/FaunaVisualFactory";
import * as BABYLON from "@babylonjs/core";

interface PooledBug {
  entityId: number;
  rootNode: BABYLON.TransformNode;
  active: boolean;
  meshes: BABYLON.AbstractMesh[];
  /** > 0 while the bug burrows back into the wall at the bottom of the play band. */
  leaving: number;
}

/** Wall bugs ride the side walls (never mid-shaft), spikes facing into the shaft. */
const WALL_X = ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X;
const LEAVE_TIME = 0.35;
/** Gap kept between a fresh spawn and the HUD bar / other bugs on the same wall. */
const SPAWN_MARGIN = 0.4;
/**
 * Minimum vertical gap to a spike bug on the same wall, as a multiple of the two bugs' combined
 * half-heights, so the two hazard families never stack on one wall section.
 */
const FAMILY_GAP = 1.5;

export class WallBugSystem implements ISystem {
  readonly phase = SystemPhase.Gameplay;
  readonly initPhase = InitPhase.Gameplay;

  private spawnTimer = 0.0;
  private wasEnabled = false;
  private spawnedThisMatch = 0;
  private sideToggle = 1;
  private readonly band = createPlayBand();
  private bugMaterial: BABYLON.PBRMaterial | null = null;
  private eyeMaterial: BABYLON.StandardMaterial | null = null;
  private _tracker = new SubscriptionTracker();

  private bugPool: PooledBug[] = [];
  private readonly POOL_SIZE = 3;

  constructor(private context: SystemContext) {}

  public init(): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;

    this.bugMaterial = new BABYLON.PBRMaterial("wallBugCarapace", scene);
    this.bugMaterial.metallic = 0.88;
    this.bugMaterial.roughness = 0.24;
    this.bugMaterial.albedoColor = new BABYLON.Color3(0.08, 0.09, 0.12);
    this.bugMaterial.emissiveColor = new BABYLON.Color3(0.0, 0.0, 0.0);
    this.bugMaterial.emissiveIntensity = 0.0;

    this.eyeMaterial = new BABYLON.StandardMaterial("wallBugEyes", scene);
    this.eyeMaterial.emissiveColor = new BABYLON.Color3(0.95, 0.35, 0.0);
    this.eyeMaterial.disableLighting = true;

    for (let i = 0; i < this.POOL_SIZE; i++) {
      const bugId = this.context.world.create();
      const bugRoot = FaunaVisualFactory.buildWallBug(
        bugId,
        scene,
        this.bugMaterial,
        this.eyeMaterial
      );
      bugRoot.setEnabled(false);
      bugRoot.position.set(0, -999, 0);

      this.context.visualRegistration.registerTransformNode(bugId, bugRoot);

      this.bugPool.push({
        entityId: bugId,
        rootNode: bugRoot,
        active: false,
        meshes: bugRoot.getChildMeshes(false),
        leaving: 0
      });
    }

    this.spawnTimer = 0.0;

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.clearAllBugs();
        this.spawnTimer = 0.0;
        this.wasEnabled = false;
        this.spawnedThisMatch = 0;
        this.sideToggle = 1;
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

  /** Spawn cadence (s) and simultaneous cap scale with hazard pressure (hits, altitude, berserk). */
  private getSpawnInterval(pressure: number): number {
    return 4.8 - 1.9 * pressure;
  }

  private getMaxActive(pressure: number): number {
    let cap = 1;
    if (pressure >= 0.3) cap++;
    if (isWeaverBerserk(this.context)) cap++;
    return Math.min(this.POOL_SIZE, cap);
  }

  /** On-screen descent speed: slower than the scroll so a bug stays readable on its wall. */
  private getDescentSpeed(pressure: number): number {
    return 4.6 + 2.4 * pressure;
  }

  public update(dt: number): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;

    const healthStore = this.context.stores.get<HealthComponent>("health");
    const wHealth = healthStore.get(this.context.refs.weaver);
    computePlayBand(scene, this.band);
    const pressure = computeHazardPressure(this.context);

    const isSpawningEnabled = !!(
      this.context.runtime.wallBugsSpawningAllowed &&
      this.context.runtime.weaverDamageCount >= 1 &&
      wHealth &&
      wHealth.current > 0
    );

    if (isSpawningEnabled) {
      const interval = this.getSpawnInterval(pressure);
      if (!this.wasEnabled) {
        // First wall bug lands shortly after the first hit: pressure answers the player's blow.
        this.spawnTimer = Math.max(this.spawnTimer, interval - 0.9);
      }
      this.spawnTimer += dt;
      let activeCount = 0;
      for (let i = 0; i < this.bugPool.length; i++) if (this.bugPool[i].active) activeCount++;

      if (this.spawnTimer >= interval && activeCount < this.getMaxActive(pressure)) {
        if (this.spawnBugFromPool()) {
          this.spawnTimer = 0.0;
        } else {
          // Spawn blocked (player or another bug in the way): retry shortly.
          this.spawnTimer = interval - 0.4;
        }
      }
    }
    this.wasEnabled = isSpawningEnabled;

    const currentScrollSpeed = this.context.runtime.currentScrollSpeed;
    const descent = this.getDescentSpeed(pressure);
    const transformStore = this.context.stores.get<TransformComponent>("transform");
    const bugStore = this.context.stores.get<WallBugComponent>("wallBug");
    const stickyStore = this.context.stores.get<StickySurfaceComponent>("stickySurface");

    for (let i = 0; i < this.bugPool.length; i++) {
      const pBug = this.bugPool[i];
      if (!pBug.active) continue;

      const bug = bugStore.get(pBug.entityId);
      const trans = transformStore.get(pBug.entityId);
      if (!bug || !trans) continue;

      // Relative to the wall it crawls down; relative to the screen it drifts down slower
      // than the scroll, so it stays on its wall inside the play band for several seconds.
      bug.speed = descent - currentScrollSpeed;
      const sticky = stickyStore.get(pBug.entityId);
      if (sticky) sticky.speed = bug.speed;
      bug.y -= descent * dt;

      if (pBug.leaving > 0) {
        pBug.leaving -= dt;
        const k = Math.max(0, pBug.leaving / LEAVE_TIME);
        for (let m = 0; m < pBug.meshes.length; m++) pBug.meshes[m].visibility = k;
        if (pBug.leaving <= 0) {
          this.recycleBug(pBug);
          continue;
        }
      } else if (bug.y - bug.height * 0.5 < this.band.bottom + 0.2 || bug.y < this.band.cameraY - 40) {
        // Burrow back into the wall before sliding under the bottom HUD bar.
        this.beginLeaving(pBug, bug);
      }

      trans.x = bug.x;
      trans.y = bug.y;

      pBug.rootNode.position.set(bug.x, bug.y, 0);

      let bugPhase = bug.gaitPhase;
      const legFrequency = (currentScrollSpeed + bug.speed) * 0.85;
      bugPhase += legFrequency * dt;
      bug.gaitPhase = bugPhase;

      pBug.rootNode.getChildren().forEach((child) => {
        if (child.name === "left_spikes") {
          child.setEnabled(bug.spikedSide === "LEFT" && !bug.spikesDisarmed);
        }
        if (child.name === "right_spikes") {
          child.setEnabled(bug.spikedSide === "RIGHT" && !bug.spikesDisarmed);
        }
        if (child.name === "left_safety") {
          child.setEnabled(bug.spikedSide === "RIGHT" || bug.spikedSide === "NONE");
        }
        if (child.name === "right_safety") {
          child.setEnabled(bug.spikedSide === "LEFT" || bug.spikedSide === "NONE");
        }
      });
    }
  }

  private beginLeaving(pBug: PooledBug, bug: WallBugComponent): void {
    pBug.leaving = LEAVE_TIME;
    const sticky = this.context.stores.get<StickySurfaceComponent>("stickySurface").get(pBug.entityId);
    if (sticky) sticky.isActive = false;
    const reqStore = this.context.stores.get<ParticleRequestComponent>("particleRequest");
    if (reqStore) {
      const reqId = this.context.world.create();
      reqStore.add(reqId, {
        strategy: new MaterializeImplosionStrategy(
          bug.spikedSide === "NONE" ? new BABYLON.Color3(0.95, 0.42, 0.08) : new BABYLON.Color3(0.95, 0.12, 0.12)
        ),
        x: bug.x,
        y: bug.y,
        z: 0
      });
    }
  }

  /**
   * Pick the wall for the next bug: alternate, but prefer the wall with fewer spike bugs on it
   * and never materialise on top of (or right above) a player clinging to that wall.
   */
  private chooseSide(spawnY: number, halfH: number): number {
    const transforms = this.context.stores.get<TransformComponent>("transform");
    const spikeStore = this.context.stores.get<SpikeBugComponent>("spikeBug");
    let spikesLeft = 0;
    let spikesRight = 0;
    for (const [, sb] of spikeStore.entries()) {
      if (sb.x < 0) spikesLeft++;
      else spikesRight++;
    }
    const pT = transforms.get(this.context.refs.player);
    const trav = this.context.stores.get<TraversalStateComponent>("traversal").get(this.context.refs.player);

    const blocked = (side: number): boolean => {
      if (pT && Math.sign(pT.x) === side && Math.abs(pT.x) > WALL_X - 3.0) {
        const clinging = !!trav && trav.state === "WALL_STICKING";
        if ((clinging || Math.abs(pT.x) > WALL_X - 1.5) && pT.y > spawnY - halfH - 5.0) return true;
      }
      for (let i = 0; i < this.bugPool.length; i++) {
        const other = this.bugPool[i];
        if (!other.active) continue;
        const ob = this.context.stores.get<WallBugComponent>("wallBug").get(other.entityId);
        if (!ob || Math.sign(ob.x) !== side) continue;
        if (Math.abs(ob.y - spawnY) < ob.height * 0.5 + halfH + 2.0) return true;
      }
      for (const [, sb] of spikeStore.entries()) {
        if (Math.sign(sb.x) !== side) continue;
        if (Math.abs(sb.y - spawnY) < FAMILY_GAP * (sb.height * 0.5 + halfH)) return true;
      }
      return false;
    };

    let preferred = this.sideToggle;
    if (spikesLeft !== spikesRight) preferred = spikesLeft < spikesRight ? -1 : 1;
    if (!blocked(preferred)) return preferred;
    if (!blocked(-preferred)) return -preferred;
    return 0;
  }

  private spawnBugFromPool(): boolean {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return false;

    const pBug = this.bugPool.find((p) => !p.active);
    if (!pBug) return false;

    computePlayBand(scene, this.band);
    const heightScale = 0.9 + Math.random() * 0.4;
    const finalHeight = 7.2 * heightScale;
    const finalWidth = 1.15;
    // Materialise fully inside the play band, just under the top HUD bar.
    const startY = this.band.top - finalHeight * 0.5 - SPAWN_MARGIN;

    const side = this.chooseSide(startY, finalHeight * 0.5);
    if (side === 0) return false;
    this.sideToggle = -side;
    const startX = side * WALL_X;

    // Spikes always face into the shaft. The first bug after the opening hit is armed so the
    // fight visibly escalates; later ones arm more often as pressure rises.
    const pressure = computeHazardPressure(this.context);
    const armChance = 0.45 + 0.35 * pressure;
    const armed = this.spawnedThisMatch === 0 || Math.random() < armChance;
    const spikedSide: "LEFT" | "RIGHT" | "NONE" = armed ? (side > 0 ? "LEFT" : "RIGHT") : "NONE";
    this.spawnedThisMatch++;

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
      scaleY: heightScale,
      scaleZ: 1.0,
      prevScaleX: 1.0,
      prevScaleY: heightScale,
      prevScaleZ: 1.0
    });

    const relSpeed = this.getDescentSpeed(pressure) - this.context.runtime.currentScrollSpeed;
    this.context.stores.get<WallBugComponent>("wallBug").add(pBug.entityId, {
      state: "CRAWLING_DOWN",
      x: startX,
      y: startY,
      width: finalWidth,
      height: finalHeight,
      speed: relSpeed,
      gaitPhase: 0.0,
      spikedSide
    });

    this.context.stores.get<StickySurfaceComponent>("stickySurface").add(pBug.entityId, {
      isActive: true,
      width: finalWidth,
      height: finalHeight,
      speed: relSpeed
    });

    pBug.rootNode.getChildren().forEach((child) => {
      if (child.name === "left_spikes") {
        child.setEnabled(spikedSide === "LEFT");
      }
      if (child.name === "right_spikes") {
        child.setEnabled(spikedSide === "RIGHT");
      }
      if (child.name === "left_safety") {
        child.setEnabled(spikedSide === "RIGHT" || spikedSide === "NONE");
      }
      if (child.name === "right_safety") {
        child.setEnabled(spikedSide === "LEFT" || spikedSide === "NONE");
      }
    });

    pBug.active = true;
    pBug.leaving = 0;
    pBug.rootNode.position.set(startX, startY, 0);
    pBug.rootNode.setEnabled(true);
    triggerMeshFadeIn(pBug.rootNode, 0.4);

    const reqStore = this.context.stores.get<ParticleRequestComponent>("particleRequest");
    if (reqStore) {
      const reqId = this.context.world.create();
      // Danger language: ember for plain wall bugs, hot red for spiked ones (no cyan).
      const color = spikedSide === "NONE"
        ? new BABYLON.Color3(0.95, 0.42, 0.08)
        : new BABYLON.Color3(0.95, 0.12, 0.12);
      reqStore.add(reqId, {
        strategy: new MaterializeImplosionStrategy(color),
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
    const bugStore = this.context.stores.get<WallBugComponent>("wallBug");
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

  private recycleBug(pBug: PooledBug): void {
    pBug.active = false;
    pBug.leaving = 0;
    for (let m = 0; m < pBug.meshes.length; m++) pBug.meshes[m].visibility = 1;
    pBug.rootNode.setEnabled(false);
    pBug.rootNode.position.set(0, -999, 0);

    const bugStore = this.context.stores.get<WallBugComponent>("wallBug");
    bugStore.remove(pBug.entityId);

    const stickyStore = this.context.stores.get<StickySurfaceComponent>("stickySurface");
    stickyStore.remove(pBug.entityId);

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
      trans.scaleX = 1.0;
      trans.scaleY = 1.0;
      trans.scaleZ = 1.0;
      trans.prevScaleX = 1.0;
      trans.prevScaleY = 1.0;
      trans.prevScaleZ = 1.0;
    }
  }

  private clearAllBugs(): void {
    for (let i = 0; i < this.bugPool.length; i++) {
      this.recycleBug(this.bugPool[i]);
    }
    this.spawnTimer = 0.0;
  }

  public dispose(): void {
    this._tracker.clear();

    for (let i = 0; i < this.bugPool.length; i++) {
      const pBug = this.bugPool[i];
      this.context.visualRegistration.unregisterTransformNode(pBug.entityId);
    }
    this.bugPool = [];

    if (this.bugMaterial) this.bugMaterial.dispose();
    if (this.eyeMaterial) this.eyeMaterial.dispose();
  }
}
