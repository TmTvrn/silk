import { ISystem } from "../../contracts/ISystem";
import { SystemPhase } from "../../contracts/SystemPhase";
import { WeaverAIComponent, HealthComponent } from "../../core/ecs/Components";
import { GameEvent } from "../../core/events/GameEvents";
import { IWeaverState, WeaverStateType } from "./IWeaverState";
import { WEAVER_AI_TUNING } from "../../core/engine/ArenaConfig";
import { SystemContext } from "../../core/engine/SystemContext";
import { SubscriptionTracker } from "../../core/utils/EngineUtils";
import { clearWeaverTelegraph, cancelPendingWeaverTelegraph } from "./WeaverTelegraph";

export class WeaverBrainSystem implements ISystem {
  readonly phase = SystemPhase.Intents;
  private states = new Map<WeaverStateType, IWeaverState>();
  private activeState: IWeaverState | null = null;
  private pendingTransition: WeaverStateType | null = null;
  private _tracker = new SubscriptionTracker();

  constructor(private context: SystemContext) {}

  public registerState(state: IWeaverState): void {
    this.states.set(state.type, state);
  }

  public init(): void {
    this.resetBrain();

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.resetBrain();
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DAMAGED, () => {
        const aiComp = this.context.stores
          .get<WeaverAIComponent>("weaverAI")
          .get(this.context.refs.weaver);
        const health = this.context.stores
          .get<HealthComponent>("health")
          .get(this.context.refs.weaver);

        if (aiComp && health) {
          aiComp.damageShearIntensity = 1.0;
          aiComp.damageShearTime = 0.0;
          if (health.current <= 0) {
            this.pendingTransition = "DEFEATED";
          } else if (aiComp.state === "PATROLLING" || aiComp.state === "SHOCKWAVE") {
            this.pendingTransition = "STRIKING";
          }
        }
      })
    );

    // Match decided: any wind-up in progress is void (its telegraph must not outlive the death).
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.PLAYER_DIED, () => {
        this.clearTelegraphNow();
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DIED, () => {
        this.clearTelegraphNow();
      })
    );

    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_BOUNCED, () => {
        const aiComp = this.context.stores
          .get<WeaverAIComponent>("weaverAI")
          .get(this.context.refs.weaver);
        if (aiComp && aiComp.state === "PATROLLING") {
          this.pendingTransition = "SHOCKWAVE";
        }
      })
    );
  }

  private clearTelegraphNow(): void {
    const aiComp = this.context.stores
      .get<WeaverAIComponent>("weaverAI")
      .get(this.context.refs.weaver);
    if (aiComp) clearWeaverTelegraph(aiComp);
  }

  /** Either side is down: no wind-up may be started or kept alive. */
  private isMatchDecided(): boolean {
    const healths = this.context.stores.get<HealthComponent>("health");
    const pHealth = healths.get(this.context.refs.player);
    const wHealth = healths.get(this.context.refs.weaver);
    return (!!pHealth && pHealth.current <= 0) || (!!wHealth && wHealth.current <= 0);
  }

  private resetBrain(): void {
    const aiComp = this.context.stores
      .get<WeaverAIComponent>("weaverAI")
      .get(this.context.refs.weaver);
    if (aiComp) {
      const startState = "PATROLLING" as WeaverStateType;
      const stateObj = this.states.get(startState);
      if (stateObj) {
        if (this.activeState) this.activeState.exit(this.context);
        clearWeaverTelegraph(aiComp);
        aiComp.state = stateObj.type;
        aiComp.hue = stateObj.hue;
        aiComp.timeInState = 0;

        this.activeState = stateObj;
        this.activeState.enter(this.context);
        this.publishStateChangeEvent(stateObj.name, stateObj.hue);
      }
    }
    this.pendingTransition = null;
  }

  private publishStateChangeEvent(name: string, hue: string): void {
    const health = this.context.stores.get<HealthComponent>("health").get(this.context.refs.weaver);
    const isBerserk = health
      ? health.current < health.max * WEAVER_AI_TUNING.BERSERK_HP_THRESHOLD
      : false;
    let finalName = name;

    if (isBerserk && this.activeState?.type !== "DEFEATED") {
      finalName = `${name} (BERSERK)`;
    }
    this.context.broker.publish(GameEvent.WEAVER_STATE_CHANGE, {
      state: finalName,
      hue: hue
    });
  }

  private transitionTo(nextStateKey: WeaverStateType): void {
    const aiComp = this.context.stores
      .get<WeaverAIComponent>("weaverAI")
      .get(this.context.refs.weaver);
    if (!aiComp || !this.activeState) return;

    const nextStateObj = this.states.get(nextStateKey);
    if (nextStateObj && nextStateKey !== this.activeState.type) {
      this.activeState.exit(this.context);
      // An interrupted wind-up never fires; an attack fired this very tick keeps progress 1
      // for its one tick (reset at the top of the next update).
      cancelPendingWeaverTelegraph(aiComp);

      aiComp.state = nextStateObj.type;
      aiComp.hue = nextStateObj.hue;
      aiComp.timeInState = 0;

      this.activeState = nextStateObj;
      this.activeState.enter(this.context);

      this.publishStateChangeEvent(nextStateObj.name, nextStateObj.hue);
    }
  }

  public update(dt: number): void {
    const aiComp = this.context.stores
      .get<WeaverAIComponent>("weaverAI")
      .get(this.context.refs.weaver);
    // Telegraph contract: progress is exactly 1 on the tick an attack fires; reset it the
    // tick after (before any early-out so a hit-stop never freezes a stale "fired" pose).
    if (aiComp && (aiComp.telegraphProgress ?? 0) >= 1) {
      clearWeaverTelegraph(aiComp);
    }
    // After a death nothing winds up, even while a hit-pause freezes the brain below.
    if (aiComp && this.isMatchDecided() && aiComp.telegraphKind !== "NONE") {
      clearWeaverTelegraph(aiComp);
    }
    if (this.context.runtime.tetherDamagePauseTimer > 0) {
      return;
    }
    if (!aiComp || !this.activeState) return;

    aiComp.timeInState += dt;

    if (this.pendingTransition !== null) {
      this.transitionTo(this.pendingTransition);
      this.pendingTransition = null;
    }

    const pHealth = this.context.stores
      .get<HealthComponent>("health")
      .get(this.context.refs.player);
    if (pHealth && pHealth.current <= 0) {
      cancelPendingWeaverTelegraph(aiComp);
      this.context.commands.dispatch({
        type: "SET_KINEMATIC_VELOCITY",
        entityId: this.context.refs.weaver,
        x: 0,
        y: 0,
        z: 0
      });
      return;
    }

    const nextStateKey = this.activeState.update(this.context, dt);

    if (nextStateKey && nextStateKey !== this.activeState.type) {
      this.transitionTo(nextStateKey);
    }
  }

  public dispose(): void {
    this._tracker.clear();
  }
}
