import { SystemContext } from "../../core/engine/SystemContext";
import { HealthComponent, WeaverAIComponent } from "../../core/ecs/Components";
import { WEAVER_AI_TUNING } from "../../core/engine/ArenaConfig";
import { HASH_PREFIX } from "../../core/utils/EngineUtils";
import { WEAVER_TELEGRAPH } from "./WeaverTelegraphTuning";

/**
 * Attack wind-up contract (WeaverAIComponent.telegraphKind / telegraphProgress).
 *
 * Written only by the Weaver attack states:
 *  - during a wind-up: kind = VOLLEY | STRIKE | SHOCKWAVE, progress ramps 0 -> <1;
 *  - on the tick the attack fires: progress = 1 exactly;
 *  - the tick after: WeaverBrainSystem resets it to 0 / "NONE".
 * Interrupted wind-ups are cleared by the state's exit().
 */
export type WeaverTelegraphKind = NonNullable<WeaverAIComponent["telegraphKind"]>;

/** Ramp a wind-up. Never reaches 1 here: 1 means "fired this tick". */
export function setWeaverTelegraph(
  ai: WeaverAIComponent,
  kind: WeaverTelegraphKind,
  progress: number
): void {
  ai.telegraphKind = kind;
  ai.telegraphProgress = Math.max(0, Math.min(0.999, progress));
}

/** The attack fires this tick: progress hits exactly 1; the brain resets it next tick. */
export function fireWeaverTelegraph(ai: WeaverAIComponent, kind: WeaverTelegraphKind): void {
  ai.telegraphKind = kind;
  ai.telegraphProgress = 1;
}

export function clearWeaverTelegraph(ai: WeaverAIComponent): void {
  ai.telegraphKind = "NONE";
  ai.telegraphProgress = 0;
}

/** Clear an interrupted wind-up, but keep a same-tick "fired" value for its one tick. */
export function cancelPendingWeaverTelegraph(ai: WeaverAIComponent): void {
  if ((ai.telegraphProgress ?? 0) < 1) clearWeaverTelegraph(ai);
}

export function isWeaverBerserk(ctx: SystemContext): boolean {
  const health = ctx.stores.get<HealthComponent>("health").get(ctx.refs.weaver);
  return health
    ? health.current > 0 && health.current < health.max * WEAVER_AI_TUNING.BERSERK_HP_THRESHOLD
    : false;
}

function weaverHpFraction(ctx: SystemContext): number {
  const health = ctx.stores.get<HealthComponent>("health").get(ctx.refs.weaver);
  return health && health.max > 0 ? health.current / health.max : 1;
}

/** Hue the Weaver flares to while winding up (acid lime, or red-orange in berserk). */
export function windupHue(berserk: boolean): string {
  return HASH_PREFIX + (berserk ? WEAVER_TELEGRAPH.BERSERK_HEX : WEAVER_TELEGRAPH.WINDUP_HEX);
}

export const CALM_WEAVER_HUE = HASH_PREFIX + WEAVER_TELEGRAPH.CALM_HEX;

/**
 * Extra wind-up data the visuals need beyond the component contract (fan shape, strike
 * target, shockwave radius). One board per SystemContext; written by the Weaver states, read
 * by ProjectileSystem (fan launch + telegraph rendering).
 */
export interface WeaverTelegraphBoard {
  /** Berserk palette for the current / last wind-up. */
  berserk: boolean;
  /** Bolts in the pending volley (1 = single shot, 3 / 5 = berserk fan). */
  fanCount: number;
  /** Angle between neighbouring fan bolts (radians). */
  fanStep: number;
  /** Dash target locked at the start of the strike prep. */
  strikeTargetX: number;
  strikeTargetY: number;
  /** Blast radius of the pending shockwave. */
  shockwaveRadius: number;
}

const boards = new WeakMap<SystemContext, WeaverTelegraphBoard>();

export function getWeaverTelegraphBoard(ctx: SystemContext): WeaverTelegraphBoard {
  let board = boards.get(ctx);
  if (!board) {
    board = {
      berserk: false,
      fanCount: 1,
      fanStep: 0,
      strikeTargetX: 0,
      strikeTargetY: 0,
      shockwaveRadius: 6.8
    };
    boards.set(ctx, board);
  }
  return board;
}

/** Decide the volley shape at wind-up start: single bolt, or a berserk fan. */
export function planVolley(ctx: SystemContext, berserk: boolean): void {
  const board = getWeaverTelegraphBoard(ctx);
  board.berserk = berserk;
  if (!berserk) {
    board.fanCount = 1;
    board.fanStep = 0;
  } else if (weaverHpFraction(ctx) < WEAVER_TELEGRAPH.CRITICAL_HP_FRACTION) {
    board.fanCount = WEAVER_TELEGRAPH.CRITICAL_FAN_COUNT;
    board.fanStep = WEAVER_TELEGRAPH.CRITICAL_FAN_STEP;
  } else {
    board.fanCount = WEAVER_TELEGRAPH.BERSERK_FAN_COUNT;
    board.fanStep = WEAVER_TELEGRAPH.BERSERK_FAN_STEP;
  }
}
