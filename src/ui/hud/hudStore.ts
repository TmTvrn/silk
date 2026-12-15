import { create } from "zustand";

export interface PlayerState {
  playerHp: number;
  currentState: string;
  isWebTrapped: boolean;
  escapeProgress: number;
  escapeRequired: number;
  /** Last struggle direction that counted; the next counting input must differ from it. */
  lastEscapeDirection: EscapeDirection;
  webMass: number;
  /**
   * Tether-strain strikes shown on the LINE pips (0-2 while the larva lives: in real play the
   * third strike snaps the line and kills, which sets lineSnapped instead).
   */
  lineStrikes: number;
  /** The line has snapped (any player death): every LINE pip shows broken until GAME_RESET. */
  lineSnapped: boolean;
  /**
   * The larva's on-screen position as a 0..1 fraction of the play region (x from the left, y from
   * the top), projected through the live camera by HudSyncSystem while the web-trap cue is up.
   */
  larvaScreenX: number;
  larvaScreenY: number;
  setLarvaAnchor: (x: number, y: number) => void;
  setLineStrikes: (strikes: number) => void;
  snapLine: () => void;
  setPlayerHp: (hp: number, maxHp: number) => void;
  setCurrentState: (state: string) => void;
  setWebTrapped: (
    trapped: boolean,
    progress: number,
    required: number,
    webMass?: number,
    lastEscapeDirection?: EscapeDirection
  ) => void;
  reset: () => void;
}

export type EscapeDirection = "UP" | "DOWN" | "LEFT" | "RIGHT" | "";

export type CinematicState = "NONE" | "PLAYER_DEATH" | "WEAVER_DEATH";

export interface RunStats {
  altitude: number;
  playerHp: number;
  playerMaxHp: number;
  weaverHpRatio: number;
  /** Match time in (scaled) simulation seconds, frozen when the match is decided. */
  timeSec: number;
  /** Damage events landed on the Weaver this match. */
  hits: number;
}

export interface WeaverState {
  weaverHp: number;
  weaverMaxHp: number;
  weaverState: string;
  weaverHue: string;
  setWeaverHealth: (hp: number, maxHp: number) => void;
  setWeaverState: (state: string, hue: string) => void;
  reset: () => void;
}

export interface OverlayState {
  bootLogs: string[];
  bootStatus: string;
  bootPhase: number;
  loadingProgress: number;
  traversalHint: string;
  traversalHintColor: string;
  traversalHintOpacity: number;
  overlayVisible: boolean;
  overlayTitle: string;
  overlayColor: string;
  overlaySubtitle: string;
  isPaused: boolean;
  awaitingGesture: boolean;

  wins: number;
  losses: number;
  menuIndex: number;
  setMenuIndex: (index: number) => void;
  setStats: (wins: number, losses: number) => void;

  calibrationStep: number;
  setCalibrationStep: (step: number) => void;

  /** Session-scoped: once the player has clung to a wall, the wall tutorial never returns. */
  tutorialLearned: boolean;
  setTutorialLearned: (learned: boolean) => void;

  cinematic: CinematicState;
  setCinematic: (cinematic: CinematicState) => void;

  altitude: number;
  setAltitude: (altitude: number) => void;

  runStats: RunStats;
  setRunStats: (stats: RunStats) => void;

  /**
   * Increments on every match reset. HUD bars key on it so a new match mounts fresh DOM at the
   * true values: no width transition or damage trail can carry over from the previous match.
   */
  matchSerial: number;

  setBootStatus: (status: string) => void;
  setBootPhase: (phase: number) => void;
  addBootLog: (log: string) => void;
  setLoadingProgress: (progress: number) => void;
  setTraversalHint: (text: string, color: string, opacity: number) => void;
  showOverlay: (title: string, color: string, subtitle: string) => void;
  hideOverlay: () => void;
  setPaused: (isPaused: boolean) => void;
  setAwaitingGesture: (awaiting: boolean) => void;

  publishEvent: (event: string, payload?: unknown) => void;
  setPublishEvent: (pub: (event: string, payload?: unknown) => void) => void;

  reset: () => void;
}

export interface InputStoreState {
  keysPressed: Record<string, boolean>;
  setKeyPressed: (key: string, pressed: boolean) => void;
  reset: () => void;
}

const PLAYER_RESET = {
  playerHp: 5,
  currentState: "AIRBORNE",
  isWebTrapped: false,
  escapeProgress: 0,
  escapeRequired: 5,
  lastEscapeDirection: "" as EscapeDirection,
  webMass: 1,
  lineStrikes: 0,
  lineSnapped: false,
  larvaScreenX: 0.5,
  larvaScreenY: 0.5
};

/** Matches the spawned Weaver's HealthComponent (GameDirectorSystem falls back to 200 too). */
export const WEAVER_DEFAULT_MAX_HP = 200;

const WEAVER_RESET = {
  weaverHp: WEAVER_DEFAULT_MAX_HP,
  weaverMaxHp: WEAVER_DEFAULT_MAX_HP,
  weaverState: "PATROLLING",
  weaverHue: "rgb(239, 68, 68)"
};

const OVERLAY_RESET = {
  bootLogs: [],
  bootStatus: "READY",
  bootPhase: 0,
  loadingProgress: 0,
  traversalHint: "",
  traversalHintColor: "rgb(161, 161, 170)",
  traversalHintOpacity: 0,
  overlayVisible: false,
  overlayTitle: "VICTORY",
  overlayColor: "rgb(16, 185, 129)",
  overlaySubtitle: "The shaft is clear.",
  isPaused: false,
  awaitingGesture: false,
  menuIndex: 0,
  calibrationStep: 0,
  cinematic: "NONE" as CinematicState,
  altitude: 0,
  runStats: { altitude: 0, playerHp: 0, playerMaxHp: 5, weaverHpRatio: 1, timeSec: 0, hits: 0 } as RunStats,
  publishEvent: () => {},
  setPublishEvent: () => {}
};

export const usePlayerStore = create<PlayerState>((set) => ({
  ...PLAYER_RESET,
  setLineStrikes: (strikes) =>
    set((state) => (state.lineStrikes === strikes ? {} : { lineStrikes: strikes })),
  snapLine: () => set((state) => (state.lineSnapped ? {} : { lineSnapped: true })),
  setLarvaAnchor: (x, y) =>
    set((state) => (state.larvaScreenX === x && state.larvaScreenY === y ? {} : { larvaScreenX: x, larvaScreenY: y })),
  setPlayerHp: (hp, maxHp) =>
    set((state) => {
      void maxHp;
      if (state.playerHp === hp) return {};
      return { playerHp: hp };
    }),
  setCurrentState: (state) =>
    set((stateObj) => {
      if (stateObj.currentState === state) return {};
      return { currentState: state };
    }),
  setWebTrapped: (trapped, progress, required, webMass = 1, lastEscapeDirection = "") =>
    set((state) => {
      if (
        state.isWebTrapped === trapped &&
        state.escapeProgress === progress &&
        state.escapeRequired === required &&
        state.webMass === webMass &&
        state.lastEscapeDirection === lastEscapeDirection
      ) {
        return {};
      }
      return {
        isWebTrapped: trapped,
        escapeProgress: progress,
        escapeRequired: required,
        webMass,
        lastEscapeDirection
      };
    }),
  reset: () => set(PLAYER_RESET)
}));

export const useWeaverStore = create<WeaverState>((set) => ({
  ...WEAVER_RESET,
  setWeaverHealth: (hp, maxHp) =>
    set((state) => {
      if (state.weaverHp === hp && state.weaverMaxHp === maxHp) return {};
      return { weaverHp: hp, weaverMaxHp: maxHp };
    }),
  setWeaverState: (state, hue) =>
    set((stateObj) => {
      if (stateObj.weaverState === state && stateObj.weaverHue === hue) return {};
      return { weaverState: state, weaverHue: hue };
    }),
  reset: () => set(WEAVER_RESET)
}));

export const useOverlayStore = create<OverlayState>((set) => ({
  ...OVERLAY_RESET,
  wins: 0,
  losses: 0,
  tutorialLearned: false,
  matchSerial: 0,
  setBootStatus: (status) => set({ bootStatus: status }),
  setBootPhase: (phase) => set({ bootPhase: phase }),
  addBootLog: (log) => set((state) => ({ bootLogs: [...state.bootLogs, log] })),
  setLoadingProgress: (progress) => set({ loadingProgress: progress }),
  setTraversalHint: (text, color, opacity) =>
    set((state) => {
      if (
        state.traversalHint === text &&
        state.traversalHintColor === color &&
        state.traversalHintOpacity === opacity
      ) {
        return {};
      }
      return { traversalHint: text, traversalHintColor: color, traversalHintOpacity: opacity };
    }),
  showOverlay: (title, color, subtitle) =>
    set({
      overlayVisible: true,
      overlayTitle: title,
      overlayColor: color,
      overlaySubtitle: subtitle
    }),
  hideOverlay: () => set({ overlayVisible: false }),
  setPaused: (isPaused) => set({ isPaused }),
  setAwaitingGesture: (awaiting) => set({ awaitingGesture: awaiting }),

  setMenuIndex: (index) => set({ menuIndex: index }),
  setStats: (wins, losses) => set({ wins, losses }),

  setCalibrationStep: (step) => set({ calibrationStep: step }),
  setTutorialLearned: (learned) =>
    set((state) => (state.tutorialLearned === learned ? {} : { tutorialLearned: learned })),
  setCinematic: (cinematic) =>
    set((state) => (state.cinematic === cinematic ? {} : { cinematic })),
  setAltitude: (altitude) => set((state) => (state.altitude === altitude ? {} : { altitude })),
  setRunStats: (stats) => set({ runStats: stats }),

  publishEvent: () => {},
  setPublishEvent: (pub) => set({ publishEvent: pub }),

  reset: () =>
    set((state) => ({
      ...OVERLAY_RESET,
      wins: state.wins,
      losses: state.losses,
      tutorialLearned: state.tutorialLearned,
      matchSerial: state.matchSerial + 1
    }))
}));

export const useInputStore = create<InputStoreState>((set) => ({
  keysPressed: {},
  setKeyPressed: (key, pressed) =>
    set((state) => ({
      keysPressed: { ...state.keysPressed, [key]: pressed }
    })),
  reset: () => set({ keysPressed: {} })
}));

export function resetAllStores(): void {
  usePlayerStore.getState().reset();
  useWeaverStore.getState().reset();
  useOverlayStore.getState().reset();
  useInputStore.getState().reset();
}
