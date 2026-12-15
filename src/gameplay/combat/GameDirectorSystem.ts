import { ISystem } from "../../contracts/ISystem";
import { SystemPhase } from "../../contracts/SystemPhase";
import { GameEvent } from "../../core/events/GameEvents";
import { SystemContext } from "../../core/engine/SystemContext";
import { HitStopComponent, HealthComponent, TetherComponent, ParticleRequestComponent } from "../../core/ecs/Components";
import { EntitySpawnerSystem } from "../EntitySpawnerSystem";
import { GAMEPLAY_TUNING, VISUAL_JUICE_CONFIG } from "../../core/engine/ArenaConfig";
import { HASH_PREFIX, SubscriptionTracker } from "../../core/utils/EngineUtils";
import { isQaMode } from "../../core/qa/qaMode";

export class GameDirectorSystem implements ISystem {
  readonly phase = SystemPhase.Gameplay;

  private gameState: "PLAYING" | "GAME_OVER" | "VICTORY" = "PLAYING";
  private resetRequested = false;

  private _tracker = new SubscriptionTracker();

  private activeCinematic: "NONE" | "PLAYER_DEATH" | "WEAVER_DEATH" = "NONE";
  private cinematicTimer = 0.0;
  private maxCinematicSimTime = 0.6;

  private adrenalineTimer = 0.0;
  private readonly _adrenalineSurgeDuration = 1.2;

  constructor(
    private context: SystemContext,
    private spawner: EntitySpawnerSystem
  ) {}

  public init(): void {
    const win = window as unknown as {
      silkSetWallBugsAllowed?: (enabled: boolean) => void;
      silkSetHealthBugsAllowed?: (enabled: boolean) => void;
    };
    win.silkSetWallBugsAllowed = (enabled: boolean) => {
      this.context.runtime.wallBugsSpawningAllowed = enabled;
    };
    win.silkSetHealthBugsAllowed = (enabled: boolean) => {
      this.context.runtime.healthBugsSpawningAllowed = enabled;
    };
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_DIED, () => {
        if (this.gameState === "PLAYING" && this.activeCinematic === "NONE") {
          this.activeCinematic = "PLAYER_DEATH";
          this.cinematicTimer = 0.0;
          this.maxCinematicSimTime = 0.6;
          this.context.runtime.timeScale = 0.2;

          const tethers = this.context.stores.get<TetherComponent>("tether");
          const pTether = tethers.get(this.context.refs.player);
          if (pTether) {
            pTether.isAttached = false;
            pTether.tension = 0.0;
          }

          this.context.broker.publish(GameEvent.CAMERA_SHAKE_TRIGGERED, {
            amplitude: 1.5,
            duration: 1.2
          });
        }
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DIED, () => {
        if (this.gameState === "PLAYING" && this.activeCinematic === "NONE") {
          this.activeCinematic = "WEAVER_DEATH";
          this.cinematicTimer = 0.0;
          this.maxCinematicSimTime = 0.875;
          this.context.runtime.timeScale = 0.25;

          this.context.broker.publish(GameEvent.CAMERA_SHAKE_TRIGGERED, {
            amplitude: 0.8,
            duration: 0.4
          });
        }
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_HEALTH_CHANGED, (payload) => {
        if (payload.hp === 1 && this.gameState === "PLAYING" && this.activeCinematic === "NONE") {
          this.adrenalineTimer = this._adrenalineSurgeDuration;
        }
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_DAMAGED, (payload) => {
        if (payload && (payload.source === "PROJECTILE" || payload.source === "PROJECTILE_STACK")) {
          return;
        }
        const hs = this.context.stores
          .get<HitStopComponent>("hitStop")
          .get(this.context.refs.player);
        if (hs) hs.timeRemaining = GAMEPLAY_TUNING.COMBAT.HITSTOP_PLAYER;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DAMAGED, (payload) => {
        this.context.runtime.weaverDamageCount++;
        // Global hit-stop on a landed fling: a short, heavy time dip sells the impact.
        if (payload && payload.source === "PLAYER_FLING") {
          this.context.runtime.hitLagTimer = 0.09;
          this.context.runtime.hitLagScale = 0.12;
        }
        const hs = this.context.stores
          .get<HitStopComponent>("hitStop")
          .get(this.context.refs.weaver);
        if (hs) hs.timeRemaining = GAMEPLAY_TUNING.COMBAT.HITSTOP_WEAVER;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PROJECTILE_IMPACT, (payload) => {
        if (!payload.isWall) {
          // Hitstop removed for web shot impacts
        }
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_LANDED, () => {
        this.context.runtime.hitLagTimer = 0.18;
        this.context.runtime.hitLagScale = 0.2;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        const hsStore = this.context.stores.get<HitStopComponent>("hitStop");
        for (const [, hs] of hsStore.entries()) hs.timeRemaining = 0;
        this.context.runtime.hitLagTimer = 0;
        this.context.runtime.hitLagScale = 1.0;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_OVER, () => {
        this.cleanupGameEnd();
        this.context.runtime.gameFinished = true;
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_WIN, () => {
        this.cleanupGameEnd();
        this.context.runtime.gameFinished = true;
      })
    );

    window.addEventListener("keydown", this.handleKeyDown);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key.toLowerCase() === "r" && this.gameState !== "PLAYING") {
      void this.resetGame();
    }

    if (
      (import.meta.env.DEV || isQaMode()) &&
      e.key.toLowerCase() === "k" &&
      this.gameState === "PLAYING" &&
      this.activeCinematic === "NONE"
    ) {
      const healths = this.context.stores.get<HealthComponent>("health");
      const wHealth = healths.get(this.context.refs.weaver);
      if (wHealth && wHealth.current > 0) {
        wHealth.current = 0;
        this.context.broker.publish(GameEvent.WEAVER_DAMAGED, {
          amount: wHealth.max,
          source: "CHEAT_CODE"
        });
        this.context.broker.publish(GameEvent.WEAVER_HEALTH_CHANGED, {
          hp: 0,
          maxHp: wHealth.max
        });
        this.context.broker.publish(GameEvent.WEAVER_DIED, undefined);
      }
    }
  };

  public update(dt: number): void {
    if (this.context.runtime.tetherDamagePauseTimer > 0) {
      this.context.runtime.tetherDamagePauseTimer = Math.max(0, this.context.runtime.tetherDamagePauseTimer - dt);
    }
    const hitStops = this.context.stores.get<HitStopComponent>("hitStop");
    for (const [, hs] of hitStops.entries()) {
      if (hs.timeRemaining > 0) hs.timeRemaining = Math.max(0, hs.timeRemaining - dt);
    }

    if (this.resetRequested) {
      void this.resetGame();
      this.resetRequested = false;
      return;
    }

    if (this.activeCinematic !== "NONE") {
      this.cinematicTimer += dt;
      if (this.cinematicTimer >= this.maxCinematicSimTime) {
        const finishedCinematic = this.activeCinematic;
        this.activeCinematic = "NONE";
        this.context.runtime.timeScale = 1.0;

        if (finishedCinematic === "PLAYER_DEATH") {
          this.gameState = "GAME_OVER";
          this.context.broker.publish(GameEvent.GAME_OVER, undefined);
        } else if (finishedCinematic === "WEAVER_DEATH") {
          this.gameState = "VICTORY";
          this.context.broker.publish(GameEvent.GAME_WIN, undefined);
        }
      }
    } else {
      if (this.adrenalineTimer > 0) {
        this.adrenalineTimer -= dt;
        const progress = Math.max(0, this.adrenalineTimer / this._adrenalineSurgeDuration);
        this.context.runtime.timeScale = 0.45 + (1.0 - progress) * 0.55;
      } else {
        this.context.runtime.timeScale = 1.0;
      }
    }
  }

  private cleanupGameEnd(): void {

    // Clear particle requests
    const particleRequests = this.context.stores.get<ParticleRequestComponent>("particleRequest");
    for (const [entityId] of particleRequests.entries()) {
      this.context.world.destroy(entityId);
    }

    // Reset hit stops
    const hitStops = this.context.stores.get<HitStopComponent>("hitStop");
    for (const [, hs] of hitStops.entries()) {
      hs.timeRemaining = 0;
    }

    // Reset runtime state
    this.context.runtime.hitLagTimer = 0;
    this.context.runtime.hitLagScale = 1.0;
    this.context.runtime.timeScale = 1.0;
  }

  public get matchState(): "PLAYING" | "GAME_OVER" | "VICTORY" {
    return this.gameState;
  }

  public get cinematic(): "NONE" | "PLAYER_DEATH" | "WEAVER_DEATH" {
    return this.activeCinematic;
  }

  /** QA/automation: full match reset, resolved once both actors have respawned. */
  public forceReset(): Promise<void> {
    return this.resetGame();
  }

  private resetGame(): Promise<void> {
    this.gameState = "PLAYING";
    this.activeCinematic = "NONE";
    this.cinematicTimer = 0.0;
    this.adrenalineTimer = 0.0;
    
    // Full match state reset (including weaverDamageCount and altitude)
    this.context.runtime.reset();
    this.context.runtime.gameStarted = true;

    this.cleanupGameEnd();

    return Promise.all([
      this.spawner.spawnWeaver(this.context.refs.weaver),
      this.spawner.spawnPlayer(this.context.refs.player)
    ]).then(() => {
      this.context.broker.publish(GameEvent.GAME_RESET, undefined);

      const healths = this.context.stores.get<HealthComponent>("health");
      const pHealth = healths.get(this.context.refs.player);
      const wHealth = healths.get(this.context.refs.weaver);

      this.context.broker.publish(GameEvent.PLAYER_HEALTH_CHANGED, {
        hp: pHealth?.current || GAMEPLAY_TUNING.PLAYER.MAX_INTEGRITY,
        maxHp: pHealth?.max || GAMEPLAY_TUNING.PLAYER.MAX_INTEGRITY
      });
      this.context.broker.publish(GameEvent.WEAVER_STATE_CHANGE, {
        state: "PATROLLING",
        hue: HASH_PREFIX + VISUAL_JUICE_CONFIG.WEAVER_COLORS.SWEEPING
      });
      this.context.broker.publish(GameEvent.WEAVER_HEALTH_CHANGED, {
        hp: wHealth?.current || 200,
        maxHp: wHealth?.max || 200
      });
    });
  }

  public dispose(): void {
    window.removeEventListener("keydown", this.handleKeyDown);
    this._tracker.clear();
  }
}
