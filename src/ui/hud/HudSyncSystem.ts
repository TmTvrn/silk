import * as BABYLON from "@babylonjs/core";
import { ISystem, IUpdateable, IRenderable } from "../../contracts/ISystem";
import { SystemPhase, InitPhase } from "../../contracts/SystemPhase";
import { IEventBroker } from "../../contracts/ICore";
import { GameEvent, GameEventMap } from "../../core/events/GameEvents";
import { SystemContext } from "../../core/engine/SystemContext";
import { PlayerStateHints } from "../../gameplay/player/states/PlayerStateHints";
import { TraversalStateComponent, HealthComponent, TransformComponent } from "../../core/ecs/Components";
import {
  usePlayerStore,
  useWeaverStore,
  useOverlayStore,
  useInputStore,
  resetAllStores,
  type EscapeDirection
} from "./hudStore";

/** Render frames the web-trap cue keeps following the larva after the web breaks ("FREE!" beat). */
const CUE_FOLLOW_FRAMES = 90;
/** Anchor quantum (fraction of the play region): sub-pixel jitter never re-places the cue. */
const ANCHOR_STEPS = 400;

export class HudSyncSystem implements ISystem, IUpdateable, IRenderable {
  readonly phase = SystemPhase.RenderSync;
  readonly initPhase = InitPhase.UI;
  private subscriptions: (() => void)[] = [];
  private currentState: string = "AIRBORNE";
  private broker: IEventBroker;
  /** Set at PLAYER_DIED / WEAVER_DIED: run stats and the altitude readout stop counting. */
  private runFrozen = false;
  /** Match clock (scaled sim seconds) for the end-card; counts only while the match is live. */
  private matchTime = 0;

  /** Frames left to keep projecting the larva for the web-trap cue. */
  private cueFollowFrames = 0;
  private readonly viewProj = new BABYLON.Matrix();
  private readonly larvaWorld = new BABYLON.Vector3();
  private readonly larvaScreen = new BABYLON.Vector3();
  private readonly unitViewport = new BABYLON.Viewport(0, 0, 1, 1);

  private statsUpdateListener: ((e: Event) => void) | null = null;
  private tetherDamagedListener: ((e: Event) => void) | null = null;

  constructor(private context: SystemContext) {
    this.broker = this.context.broker;
    this.registerSubscriptions();
    this.setupWindowListeners();
  }

  public init(): void {}

  public update(dt: number): void {
    const overlay = useOverlayStore.getState();
    if (!this.runFrozen && overlay.bootStatus === "READY" && !overlay.awaitingGesture && !overlay.isPaused) {
      this.matchTime += dt;
    }

    // Whole metres only, so the altitude readout re-renders a handful of times per second at most.
    // Frozen once the match is decided: the shaft keeps scrolling through the death cinematic,
    // but the run is over.
    if (!this.runFrozen) {
      overlay.setAltitude(this.currentAltitude());
    }
  }

  /**
   * Every rendered frame, including after the match is decided (update() stops ticking once the
   * game is finished): the HUD's player state and web-trap readout always mirror the sim, and the
   * web-trap cue is anchored to where the larva is actually drawn.
   */
  public render(): void {
    const pTrav = this.context.stores.get<TraversalStateComponent>("traversal").get(this.context.refs.player);
    if (!pTrav) return;
    const playerStore = usePlayerStore.getState();

    this.currentState = pTrav.state;
    playerStore.setCurrentState(pTrav.state);
    playerStore.setWebTrapped(
      !!pTrav.isWebTrapped,
      pTrav.escapeProgress || 0,
      pTrav.escapeRequired || 5,
      pTrav.webMass || 1,
      (pTrav.lastEscapeDirection || "") as EscapeDirection
    );

    if (pTrav.isWebTrapped) this.cueFollowFrames = CUE_FOLLOW_FRAMES;
    if (this.cueFollowFrames > 0) {
      this.cueFollowFrames--;
      this.projectLarva();
    }
  }

  /** Project the larva through the live camera into 0..1 play-region coordinates (no allocation). */
  private projectLarva(): void {
    const scene = this.context.visualQuery.getScene();
    const camera = scene ? scene.activeCamera : null;
    if (!camera) return;
    const node = this.context.visualQuery.getTransformNode(this.context.refs.player);
    if (node) {
      this.larvaWorld.copyFrom(node.getAbsolutePosition());
    } else {
      const t = this.context.stores.get<TransformComponent>("transform").get(this.context.refs.player);
      if (!t) return;
      this.larvaWorld.set(t.x, t.y, t.z);
    }
    camera.getViewMatrix().multiplyToRef(camera.getProjectionMatrix(), this.viewProj);
    BABYLON.Vector3.ProjectToRef(
      this.larvaWorld,
      BABYLON.Matrix.IdentityReadOnly,
      this.viewProj,
      this.unitViewport,
      this.larvaScreen
    );
    const x = this.larvaScreen.x;
    const y = this.larvaScreen.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    usePlayerStore
      .getState()
      .setLarvaAnchor(
        Math.round(Math.max(0, Math.min(1, x)) * ANCHOR_STEPS) / ANCHOR_STEPS,
        Math.round(Math.max(0, Math.min(1, y)) * ANCHOR_STEPS) / ANCHOR_STEPS
      );
  }

  private registerSubscriptions(): void {
    const playerStore = usePlayerStore.getState();
    const weaverStore = useWeaverStore.getState();
    const overlayStore = useOverlayStore.getState();
    const inputStore = useInputStore.getState();

    overlayStore.setPublishEvent((event, payload) => {
      this.broker.publish(event as GameEvent, payload as GameEventMap[GameEvent]);
    });

    this.subscriptions.push(
      this.broker.subscribe(GameEvent.TETHER_TENSION_CHANGE, ({ tension }) => {
        const stateHints = PlayerStateHints.getHintForState(
          this.currentState as "AIRBORNE" | "WALL_STICKING" | "LAUNCHING",
          tension
        );
        overlayStore.setTraversalHint(stateHints.text, stateHints.color, stateHints.opacity);
        // The tension meter is driven by PlayerKinematicsSystem's own "silk-tension-render-tick"
        // (which carries maxLength); a tension-only tick here would zero the reel capacity.
      })
    );

    this.subscriptions.push(
      this.broker.subscribe(GameEvent.PLAYER_STATE_CHANGE, ({ state }) => {
        this.currentState = state;
        playerStore.setCurrentState(state);
        if (state === "WALL_STICKING") {
          overlayStore.setTutorialLearned(true);
        }
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.PLAYER_HEALTH_CHANGED, ({ hp, maxHp }) => {
        playerStore.setPlayerHp(hp, maxHp);
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.WEAVER_HEALTH_CHANGED, ({ hp, maxHp }) => {
        weaverStore.setWeaverHealth(hp, maxHp);
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.WEAVER_STATE_CHANGE, ({ state, hue }) => {
        weaverStore.setWeaverState(state, hue);
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.PLAYER_DIED, () => {
        this.freezeRunStats(true);
        // Every player death is the line snapping: the LINE pips break with it.
        usePlayerStore.getState().snapLine();
        overlayStore.setCinematic("PLAYER_DEATH");
        // The line snaps: the tension meter drops to slack with the larva.
        window.dispatchEvent(new CustomEvent("silk-hud-reset", { detail: { reason: "death" } }));
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.WEAVER_DIED, () => {
        this.freezeRunStats(false);
        overlayStore.setCinematic("WEAVER_DEATH");
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.GAME_OVER, () => {
        this.freezeRunStats(true);
        overlayStore.setCinematic("NONE");
        overlayStore.showOverlay("DEFEATED", "rgb(239, 68, 68)", "The line was severed.");
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.GAME_WIN, () => {
        this.freezeRunStats(false);
        overlayStore.setCinematic("NONE");
        overlayStore.showOverlay("VICTORY", "rgb(255, 210, 122)", "The hourglass shatters. Climb into the light.");
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.runFrozen = false;
        this.matchTime = 0;
        resetAllStores();
        window.dispatchEvent(new CustomEvent("silk-hud-reset", { detail: { reason: "reset" } }));
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.GAME_PAUSED, ({ isPaused }) => {
        overlayStore.setPaused(isPaused);
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.USER_GESTURE_REGISTERED, () => {
        overlayStore.setAwaitingGesture(false);
        overlayStore.setBootStatus("READY");
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.PLAYER_INPUT_KEY_STATE_CHANGED, ({ key, pressed }) => {
        inputStore.setKeyPressed(key, pressed);
      })
    );
    this.subscriptions.push(
      this.broker.subscribe(GameEvent.UI_CALIBRATION_STEP_CHANGED, ({ step }) => {
        overlayStore.setCalibrationStep(step);
      })
    );
  }

  private currentAltitude(): number {
    return Math.max(0, Math.floor(this.context.runtime.altitude || 0));
  }

  /**
   * Snapshot the end-card stats at the instant the match is decided (the first of PLAYER_DIED /
   * WEAVER_DIED / GAME_OVER / GAME_WIN). Later calls in the same match are ignored, so neither the
   * cinematic's continued scrolling nor the duplicate WEAVER_DIED can move the numbers.
   */
  private freezeRunStats(playerDied: boolean): void {
    if (this.runFrozen) return;
    this.runFrozen = true;

    const health = this.context.stores.get<HealthComponent>("health");
    const pHealth = health.get(this.context.refs.player);
    const wHealth = health.get(this.context.refs.weaver);
    const player = usePlayerStore.getState();
    const weaver = useWeaverStore.getState();

    const playerMaxHp = pHealth?.max ?? 5;
    const playerHp = playerDied ? 0 : Math.max(0, pHealth?.current ?? player.playerHp);
    const weaverHp = wHealth?.current ?? weaver.weaverHp;
    const weaverMaxHp = wHealth?.max ?? weaver.weaverMaxHp;
    const altitude = this.currentAltitude();

    const overlay = useOverlayStore.getState();
    overlay.setAltitude(altitude);
    overlay.setRunStats({
      altitude,
      playerHp,
      playerMaxHp,
      weaverHpRatio: weaverMaxHp > 0 ? Math.max(0, weaverHp / weaverMaxHp) : 0,
      timeSec: this.matchTime,
      hits: this.context.runtime.weaverDamageCount || 0
    });
  }

  private setupWindowListeners(): void {
    const overlayStore = useOverlayStore.getState();
    this.statsUpdateListener = (e: Event) => {
      const customEvent = e as CustomEvent;
      overlayStore.setStats(customEvent.detail.wins, customEvent.detail.losses);
    };
    window.addEventListener("silk-stats-updated", this.statsUpdateListener);

    // Tether-strain strikes (TetherStrainSystem). Each strike cracks one LINE pip. The third
    // strike snaps the line and kills (PLAYER_DIED breaks every pip), so while the larva lives at
    // most two pips show struck. Once the match is decided (either death) strikes stop counting:
    // the Weaver's death must never read as line damage.
    this.tetherDamagedListener = (e: Event) => {
      if (this.runFrozen) return;
      const count = (e as CustomEvent<{ count?: number }>).detail?.count ?? 0;
      usePlayerStore.getState().setLineStrikes(Math.max(0, Math.min(2, count)));
    };
    window.addEventListener("silk-tether-damaged", this.tetherDamagedListener);
  }

  public dispose(): void {
    this.subscriptions.forEach((u) => u());
    this.subscriptions = [];
    if (this.statsUpdateListener) {
      window.removeEventListener("silk-stats-updated", this.statsUpdateListener);
    }
    if (this.tetherDamagedListener) {
      window.removeEventListener("silk-tether-damaged", this.tetherDamagedListener);
    }
  }
}
