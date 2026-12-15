/**
 * Deterministic QA bridge (`?qa=1` only).
 *
 * Exposes `window.__silkQA` so a headless browser can:
 *   - freeze the real-time loop and advance the simulation in exact fixed steps,
 *   - drive real input (keyboard events go through PlayerInputSystem),
 *   - jump to hard-to-reach moments through the real damage pipeline,
 *   - restore a clean, re-seeded match state,
 *   - read a machine-readable telemetry snapshot of what is actually live.
 *
 * Nothing here fakes visuals: every state is produced by the game's own systems.
 */
import * as BABYLON from "@babylonjs/core";
import { Engine } from "../engine/Engine";
import { GameEvent } from "../events/GameEvents";
import { getQaErrorLog, reseedQaRandom } from "./qaMode";
import {
  HealthComponent,
  TransformComponent,
  KinematicVelocityComponent,
  TetherComponent,
  TraversalStateComponent,
  WeaverAIComponent,
  ProjectileComponent,
  WallBugComponent,
  SpikeBugComponent,
  HealthBugComponent,
  ParticleRequestComponent
} from "../ecs/Components";
import { usePlayerStore, useWeaverStore, useOverlayStore } from "../../ui/hud/hudStore";

const FIXED_STEP = 1 / 60;

type KeyName = "left" | "right" | "up" | "down";
const KEY_MAP: Record<KeyName, { key: string; code: string }> = {
  left: { key: "ArrowLeft", code: "ArrowLeft" },
  right: { key: "ArrowRight", code: "ArrowRight" },
  up: { key: "ArrowUp", code: "ArrowUp" },
  down: { key: "ArrowDown", code: "ArrowDown" }
};

interface RenderSystemHandle {
  drawEnabled: boolean;
  scene: BABYLON.Scene | null;
  engine: BABYLON.Engine | null;
}

interface GameDirectorHandle {
  matchState: string;
  cinematic: string;
  forceReset(): Promise<void>;
}

function round(n: number | undefined, digits = 3): number | null {
  if (n === undefined || !Number.isFinite(n)) return null;
  const f = Math.pow(10, digits);
  return Math.round(n * f) / f;
}

export function installQaBridge(engine: Engine): void {
  const handles = engine.debugHandles;
  if (!handles) return;
  const { context, systemManager } = handles;
  const renderSystem = systemManager.findByLabel("RenderSystem") as unknown as RenderSystemHandle;
  const director = systemManager.findByLabel("GameDirectorSystem") as unknown as GameDirectorHandle;

  let simSeconds = 0;
  let frozen = false;
  let lastStepCostMs = 0;
  let primedTension: number | null = null;
  const heldKeys = new Set<KeyName>();
  const eventCounts: Record<string, number> = {};
  const damageSources: Record<string, number> = {};
  const playerHitEvents: Record<string, number> = {};
  const weaverDamageLog: { t: number | null; source: string; amount: number; hpAfter: number | null }[] = [];
  context.broker.subscribe(GameEvent.PLAYER_DAMAGED, (p) => {
    if (!p) return;
    const key = p.amount > 0 ? p.source : `${p.source} (0 dmg)`;
    playerHitEvents[key] = (playerHitEvents[key] ?? 0) + 1;
    if (p.amount > 0) damageSources[p.source] = (damageSources[p.source] ?? 0) + p.amount;
  });
  const launchLog: { t: number | null; flingStage: number | null; launchPower: number | null }[] = [];
  context.broker.subscribe(GameEvent.PLAYER_STATE_CHANGE, (p) => {
    if (p && p.state === "LAUNCHING") {
      launchLog.push({ t: round(simSeconds, 2), flingStage: p.flingStage ?? null, launchPower: round(p.launchPower) });
    }
  });
  context.broker.subscribe(GameEvent.WEAVER_DAMAGED, (p) => {
    if (!p) return;
    const w = context.stores.get<HealthComponent>("health").get(context.refs.weaver);
    weaverDamageLog.push({ t: round(simSeconds, 2), source: p.source, amount: p.amount, hpAfter: w ? w.current : null });
  });

  for (const ev of Object.values(GameEvent)) {
    if (ev === GameEvent.GAME_BOOT_PROGRESS || ev === GameEvent.TETHER_TENSION_CHANGE) continue;
    context.broker.subscribe(ev, () => {
      eventCounts[ev] = (eventCounts[ev] ?? 0) + 1;
    });
  }

  const dispatchKey = (name: KeyName, down: boolean) => {
    const def = KEY_MAP[name];
    window.dispatchEvent(
      new KeyboardEvent(down ? "keydown" : "keyup", { key: def.key, code: def.code, bubbles: true })
    );
  };

  const setKeys = (keys: Partial<Record<KeyName, boolean>>) => {
    (Object.keys(KEY_MAP) as KeyName[]).forEach((name) => {
      const want = !!keys[name];
      const has = heldKeys.has(name);
      if (want && !has) {
        heldKeys.add(name);
        dispatchKey(name, true);
      } else if (!want && has) {
        heldKeys.delete(name);
        dispatchKey(name, false);
      }
    });
  };

  const stepOnce = (draw: boolean) => {
    renderSystem.drawEnabled = draw;
    const t0 = performance.now();
    engine.stepFixed(FIXED_STEP, 1.0);
    lastStepCostMs = performance.now() - t0;
    renderSystem.drawEnabled = true;
    simSeconds += FIXED_STEP;
  };

  const freeze = () => {
    if (frozen) return;
    engine.freezeRealtimeLoop();
    frozen = true;
  };

  // Draw the final few ticks, not just the last one: Babylon refreshes world matrices,
  // trail meshes and other render-time state only when the scene is drawn, so a single
  // draw after many undrawn ticks would capture stale render-side state.
  const DRAW_TAIL = 4;

  const stepSim = (seconds: number) => {
    freeze();
    const steps = Math.max(1, Math.round(seconds / FIXED_STEP));
    for (let i = 0; i < steps; i++) stepOnce(i >= steps - DRAW_TAIL);
    return { steps, simSeconds: round(simSeconds) };
  };

  const stepUntil = (event: GameEvent, maxSeconds: number, extraSeconds = 0) => {
    freeze();
    let fired = false;
    const unsub = context.broker.subscribe(event, () => {
      fired = true;
    });
    const maxSteps = Math.round(maxSeconds / FIXED_STEP);
    let steps = 0;
    while (!fired && steps < maxSteps) {
      stepOnce(false);
      steps++;
    }
    unsub();
    const extra = Math.max(1, Math.round(extraSeconds / FIXED_STEP));
    for (let i = 0; i < extra; i++) stepOnce(i >= extra - DRAW_TAIL);
    return { fired, steps: steps + extra, simSeconds: round(simSeconds) };
  };

  const damage = (targetId: number, amount: number, source: string) => {
    context.commands.dispatch({ type: "DAMAGE_REQUEST", targetId, amount, source });
    context.commands.flush();
  };

  const snapshot = () => {
    const refs = context.refs;
    const stores = context.stores;
    const health = stores.get<HealthComponent>("health");
    const transforms = stores.get<TransformComponent>("transform");
    const velocities = stores.get<KinematicVelocityComponent>("velocity");
    const tether = stores.get<TetherComponent>("tether").get(refs.player);
    const trav = stores.get<TraversalStateComponent>("traversal").get(refs.player);
    const ai = stores.get<WeaverAIComponent>("weaverAI").get(refs.weaver);
    const pHealth = health.get(refs.player);
    const wHealth = health.get(refs.weaver);
    const pT = transforms.get(refs.player);
    const wT = transforms.get(refs.weaver);
    const pV = velocities.get(refs.player);

    let projectilesActive = 0;
    let projectilesStuck = 0;
    for (const [, p] of stores.get<ProjectileComponent>("projectile").entries()) {
      if (p.isActive) {
        projectilesActive++;
        if (p.isStuck) projectilesStuck++;
      }
    }
    const hazards: { kind: string; x: number | null; y: number | null }[] = [];
    let wallBugs = 0;
    for (const [id, b] of stores.get<WallBugComponent>("wallBug").entries()) {
      if (b.state !== "INACTIVE") {
        wallBugs++;
        const t = transforms.get(id);
        hazards.push({ kind: "wallBug", x: round(t?.x ?? b.x, 2), y: round(t?.y ?? b.y, 2) });
      }
    }
    let spikeBugs = 0;
    for (const [id, b] of stores.get<SpikeBugComponent>("spikeBug").entries()) {
      spikeBugs++;
      const t = transforms.get(id);
      hazards.push({ kind: "spikeBug", x: round(t?.x ?? b.x, 2), y: round(t?.y ?? b.y, 2) });
    }
    let healthBugs = 0;
    for (const [, b] of stores.get<HealthBugComponent>("healthBug").entries()) {
      if (b.state !== "DEAD") healthBugs++;
    }
    let pendingParticleRequests = 0;
    for (const [, r] of stores.get<ParticleRequestComponent>("particleRequest").entries()) {
      void r;
      pendingParticleRequests++;
    }

    const scene = renderSystem.scene;
    const bEngine = renderSystem.engine;
    const errors = getQaErrorLog();
    const overlay = useOverlayStore.getState();
    const pStore = usePlayerStore.getState();
    const wStore = useWeaverStore.getState();

    return {
      simSeconds: round(simSeconds),
      frozen,
      errors: {
        consoleErrors: errors.consoleErrors.length,
        pageErrors: errors.pageErrors.length,
        consoleWarnings: errors.consoleWarnings.length,
        consoleErrorSamples: errors.consoleErrors.slice(-5),
        pageErrorSamples: errors.pageErrors.slice(-5),
        warningSamples: Array.from(new Set(errors.consoleWarnings)).slice(-8)
      },
      match: {
        state: director?.matchState ?? "UNKNOWN",
        cinematic: director?.cinematic ?? "UNKNOWN",
        gameStarted: context.runtime.gameStarted,
        gameFinished: context.runtime.gameFinished,
        timeScale: round(context.runtime.activeTimeScale),
        altitude: round(context.runtime.altitude, 1),
        scrollSpeed: round(context.runtime.currentScrollSpeed),
        weaverDamageCount: context.runtime.weaverDamageCount,
        qaHoldFireFixture: context.runtime.qaHoldFire,
        qaPlayerHpFloorFixture: context.runtime.qaPlayerHpFloor,
        qaPrimedTensionFixture: primedTension
      },
      player: {
        hp: pHealth?.current ?? null,
        maxHp: pHealth?.max ?? null,
        state: trav?.state ?? null,
        x: round(pT?.x),
        y: round(pT?.y),
        vx: round(pV?.x),
        vy: round(pV?.y),
        tension: round(tether?.tension),
        tetherLength: round(tether?.currentLength),
        tetherMax: round(tether?.maxLength),
        tetherAttached: tether?.isAttached ?? null,
        isWebTrapped: !!trav?.isWebTrapped,
        flingStage: trav?.flingStage ?? null,
        launchPower: round(trav?.launchPower),
        chargeTimer: round(trav?.chargeTimer)
      },
      weaver: {
        hp: wHealth?.current ?? null,
        maxHp: wHealth?.max ?? null,
        state: ai?.state ?? null,
        hue: ai?.hue ?? null,
        x: round(wT?.x),
        y: round(wT?.y),
        vx: round(velocities.get(refs.weaver)?.x),
        desiredVx: round(ai?.desiredVelocityX),
        timeInState: round(ai?.timeInState),
        telegraphKind: ai?.telegraphKind ?? "NONE",
        telegraphProgress: round(ai?.telegraphProgress ?? 0)
      },
      entities: {
        total: context.world.count(),
        projectilesActive,
        projectilesStuck,
        wallBugs,
        spikeBugs,
        healthBugs,
        pendingParticleRequests,
        hazards
      },
      playerDamageBySource: { ...damageSources },
      playerHitEventsBySource: { ...playerHitEvents },
      weaverDamageLog: weaverDamageLog.slice(),
      launchLog: launchLog.slice(),
      hud: {
        bootStatus: overlay.bootStatus,
        awaitingGesture: overlay.awaitingGesture,
        overlayVisible: overlay.overlayVisible,
        overlayTitle: overlay.overlayVisible ? overlay.overlayTitle : null,
        overlaySubtitle: overlay.overlayVisible ? overlay.overlaySubtitle : null,
        calibrationStep: overlay.calibrationStep,
        traversalHint: overlay.traversalHint,
        isPaused: overlay.isPaused,
        playerHp: pStore.playerHp,
        playerState: pStore.currentState,
        isWebTrapped: pStore.isWebTrapped,
        weaverHp: wStore.weaverHp,
        weaverMaxHp: wStore.weaverMaxHp,
        weaverState: wStore.weaverState
      },
      render: {
        fps: bEngine ? round(bEngine.getFps(), 1) : null,
        lastStepCostMs: round(lastStepCostMs, 2),
        meshes: scene ? scene.meshes.length : null,
        activeMeshes: scene ? scene.getActiveMeshes().length : null,
        materials: scene ? scene.materials.length : null,
        textures: scene ? scene.textures.length : null,
        lights: scene ? scene.lights.length : null,
        environmentTexture: scene?.environmentTexture?.name ?? null,
        width: bEngine ? bEngine.getRenderWidth() : null,
        height: bEngine ? bEngine.getRenderHeight() : null
      },
      eventCounts: { ...eventCounts }
    };
  };

  const restoreState = async (seed = 1337) => {
    freeze();
    setKeys({});
    reseedQaRandom(seed);
    if (director) await director.forceReset();
    for (const k of Object.keys(eventCounts)) delete eventCounts[k];
    for (const k of Object.keys(damageSources)) delete damageSources[k];
    for (const k of Object.keys(playerHitEvents)) delete playerHitEvents[k];
    weaverDamageLog.length = 0;
    launchLog.length = 0;
    primedTension = null;
    // Settle one tick so HUD stores and transforms reflect the respawned actors.
    stepSim(FIXED_STEP);
    return snapshot();
  };

  const api = {
    version: 1,
    isReady: () => useOverlayStore.getState().bootStatus === "READY",
    isStarted: () => context.runtime.gameStarted,
    freeze,
    resume: () => {
      if (!frozen) return;
      engine.resumeRealtimeLoop();
      frozen = false;
    },
    stepSim,
    stepUntil: (event: string, maxSeconds: number, extraSeconds = 0) =>
      stepUntil(event as GameEvent, maxSeconds, extraSeconds),
    setKeys,
    releaseKeys: () => setKeys({}),
    damageWeaver: (amount: number, source = "QA") => damage(context.refs.weaver, amount, source),
    damagePlayer: (amount: number, source = "QA") => damage(context.refs.player, amount, source),
    /**
     * Labelled test fixture: set the stored tether tension right before a release so the
     * real fling pipeline (launch vector, flight, collision, damage) runs at a known stage.
     */
    primeTension: (value: number) => {
      const t = context.stores.get<TetherComponent>("tether").get(context.refs.player);
      if (t) t.tension = value;
      primedTension = value;
    },
    /** Labelled test fixture: the non-dodging harness player's HP can't drop below `floor` (0 = off). */
    setPlayerHpFloor: (floor: number) => {
      context.runtime.qaPlayerHpFloor = floor;
    },
    /** Labelled test fixture: suppress Weaver volleys (reported in telemetry). */
    setHoldFire: (hold: boolean) => {
      context.runtime.qaHoldFire = hold;
    },
    setAltitude: (meters: number) => {
      context.runtime.altitude = meters;
    },
    draw: () => {
      if (renderSystem.scene && renderSystem.engine) {
        renderSystem.engine.beginFrame();
        renderSystem.scene.render();
        renderSystem.engine.endFrame();
      }
    },
    restoreState,
    snapshot,
    systems: () => systemManager.labels
  };

  (window as unknown as { __silkQA: typeof api }).__silkQA = api;
}
