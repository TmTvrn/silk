import {
  ARENA_CONFIG,
  CANONICAL_UNITS,
  POST_PROCESSING_PRESETS
} from "../../core/engine/ArenaConfig";
import { ISystem } from "../../contracts/ISystem";
import { SubscriptionTracker } from "../../core/utils/EngineUtils";
import { SystemPhase } from "../../contracts/SystemPhase";
import {
  WeaverAIComponent,
  HealthComponent,
  KinematicVelocityComponent
} from "../../core/ecs/Components";
import { SystemContext } from "../../core/engine/SystemContext";
import { GameEvent } from "../../core/events/GameEvents";
import { ArenaAtmosphere } from "../mesh/ArenaAtmosphere";
import * as BABYLON from "@babylonjs/core";

export class ParallaxScrollSystem implements ISystem {
  readonly phase = SystemPhase.RenderSync;

  private currentScrollOffset = 0.0;
  private prevScrollOffset = 0.0;
  private scrollSpeed: number = ARENA_CONFIG.SCROLL_SPEED.BASE;

  private cachedScrollables: BABYLON.AbstractMesh[] | null = null;
  private hitStopTimer = 0.0;
  /**
   * Set on PLAYER_DIED / WEAVER_DIED: the shaft stops dead (scroll, altitude
   * and the shared scroll speed every hazard rides on) so nothing keeps
   * moving under the death cinematic or behind the end cards. GAME_RESET
   * releases it.
   */
  private worldFrozen = false;
  private _tracker = new SubscriptionTracker();

  constructor(private context: SystemContext) {}

  private freezeWorld(): void {
    this.worldFrozen = true;
    this.scrollSpeed = 0.0;
    this.prevScrollOffset = this.currentScrollOffset;
    this.context.runtime.currentScrollSpeed = 0.0;
  }

  public init(): void {
    this._tracker.add(this.context.broker.subscribe(GameEvent.PLAYER_DIED, () => this.freezeWorld()));
    this._tracker.add(this.context.broker.subscribe(GameEvent.WEAVER_DIED, () => this.freezeWorld()));
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_DAMAGED, () => {
        this.hitStopTimer = 0.08;
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DAMAGED, () => {
        this.hitStopTimer = 0.15;
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.hitStopTimer = 0.0;
        this.worldFrozen = false;
        this.currentScrollOffset = 0.0;
        this.prevScrollOffset = 0.0;
        this.scrollSpeed = ARENA_CONFIG.SCROLL_SPEED.BASE;
        this.context.runtime.currentScrollSpeed = ARENA_CONFIG.SCROLL_SPEED.BASE;
        this.context.runtime.altitude = 0;
      })
    );
  }

  public update(dt: number): void {
    if (this.worldFrozen) {
      this.scrollSpeed = 0.0;
      this.prevScrollOffset = this.currentScrollOffset;
      this.context.runtime.currentScrollSpeed = 0.0;
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
    }

    const wAI = this.context.stores
      .get<WeaverAIComponent>("weaverAI")
      .get(this.context.refs.weaver);
    const wHealth = this.context.stores
      .get<HealthComponent>("health")
      .get(this.context.refs.weaver);
    const wVel = this.context.stores
      .get<KinematicVelocityComponent>("velocity")
      .get(this.context.refs.weaver);

    const targetScrollSpeed =
      (this.hitStopTimer > 0 || this.context.runtime.tetherDamagePauseTimer > 0)
        ? 0.0
        : this.getDesiredScrollSpeed(wAI, wHealth, wVel);

    this.scrollSpeed = BABYLON.Scalar.Lerp(this.scrollSpeed, targetScrollSpeed, 0.15);
    this.context.runtime.currentScrollSpeed = this.scrollSpeed;

    this.prevScrollOffset = this.currentScrollOffset;
    this.currentScrollOffset += this.scrollSpeed * dt;

    if (this.scrollSpeed > 0) {
      this.context.runtime.altitude += this.scrollSpeed * dt;
    }
  }

  private getDesiredScrollSpeed(
    wAI: WeaverAIComponent | undefined,
    wHealth: HealthComponent | undefined,
    wVel: KinematicVelocityComponent | undefined
  ): number {
    if (!wHealth || wHealth.current <= 0 || !wAI) {
      return 0.0;
    }

    const profile = this.context.runtime.activeProfile;

    if (wAI.state === "PATROLLING") {
      const isBerserk = wHealth.current < wHealth.max * 0.5;
      return isBerserk ? profile.scrollSpeed * 1.5 : profile.scrollSpeed;
    }

    void wVel;
    if (wAI.state === "STRIKING") {
      return 0.0;
    }

    if (wAI.state === "ASCENDING") {
      const isBerserk = wHealth.current < wHealth.max * 0.5;
      return isBerserk ? profile.scrollSpeed * 1.5 : profile.scrollSpeed;
    }

    return 0.0;
  }

  public render(alpha: number): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;

    const mapping = CANONICAL_UNITS.SCROLL_MAPPING;
    const totalRange = mapping.TOTAL_RANGE;
    const interpolatedOffset =
      this.prevScrollOffset + (this.currentScrollOffset - this.prevScrollOffset) * alpha;

    let wrappedOffset = interpolatedOffset % totalRange;
    if (wrappedOffset < 0) {
      wrappedOffset += totalRange;
    }

    const defaultCameraY = POST_PROCESSING_PRESETS.CAMERA.DEFAULT_POS.y;
    const camera = scene.activeCamera;
    const cameraYOffset = camera ? camera.position.y - defaultCameraY : 0.0;

    // Layered shaft atmosphere: walls, ledges, ticks and the parallax backdrop
    // all scroll by the same world offset; perspective provides the parallax.
    const atmosphere = ArenaAtmosphere.forScene(scene);
    if (atmosphere) {
      const engine = scene.getEngine();
      const aspect = camera ? engine.getAspectRatio(camera) : 0.5625;
      const fov = camera ? camera.fov : 0.8;
      atmosphere.sync(
        interpolatedOffset,
        defaultCameraY + cameraYOffset,
        camera ? camera.position.z : POST_PROCESSING_PRESETS.CAMERA.DEFAULT_POS.z,
        aspect,
        Math.tan(fov * 0.5)
      );
    }

    // Legacy hook: any other mesh tagged "scrolling_*" still wraps with the shaft.
    if (!this.cachedScrollables) {
      this.cachedScrollables = scene.meshes.filter(
        (m) => typeof m.metadata?.type === "string" && m.metadata.type.startsWith("scrolling_")
      ) as BABYLON.AbstractMesh[];
    }

    for (let i = 0; i < this.cachedScrollables.length; i++) {
      const element = this.cachedScrollables[i];
      let y = element.metadata.initialY - wrappedOffset + cameraYOffset;
      while (y < mapping.BOTTOM_BOUNDARY) y += totalRange;
      while (y > mapping.TOP_BOUNDARY) y -= totalRange;
      element.position.y = y;
    }
  }

  public dispose(): void {
    this._tracker.clear();
    this.cachedScrollables = null;
  }
}
