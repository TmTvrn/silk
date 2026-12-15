/**
 * Telegraph timing shared by the Weaver attack states and the projectile/telegraph visuals.
 *
 * Every Weaver attack has a readable wind-up of at least ~0.4 s sim time:
 *  - VOLLEY (patrol web volley, strike-recoil volley): the bolt charges at the spinneret while
 *    incoming aim lanes (spinneret -> arrowhead at the target ring) and a thin target ring
 *    around the larva lock on, then the bolt(s) are released toward the larva's position.
 *  - STRIKE (body dash): a red-orange dash corridor along the dash path, brackets on the locked
 *    target and claw glints on the Weaver ramp up over the prep crouch (DASH.PREP_TIME).
 *  - SHOCKWAVE (counter blast): the blast radius is outlined and an outlined danger ring
 *    expands out to it before it detonates.
 *
 * Every telegraph clears at once when the match is decided (PLAYER_DIED / WEAVER_DIED) or
 * reset (GAME_RESET).
 *
 * Per-bolt damage, speed and collision are unchanged. Berserk adds a 3-5 bolt fan (side bolts
 * are trap-only silk) and a slightly faster cadence (~1.3x volleys per second).
 */
export const WEAVER_TELEGRAPH = {
  /** Patrol volley: charge start -> release (sim seconds). */
  PATROL_CHARGE_TIME: 1.0,
  /** Berserk patrol volley: faster, still well above the 0.4 s readability floor. */
  BERSERK_CHARGE_TIME: 0.8,
  /** Strike-recoil volley: charge start -> release. Must be < WEAVER_AI_TUNING.DASH.RECOVER_TIME. */
  STRIKE_CHARGE_TIME: 0.42,
  /** Idle gap between patrol volleys: min + random * span (sim seconds). */
  PATROL_IDLE_MIN: 0.0,
  PATROL_IDLE_SPAN: 3.0,
  BERSERK_IDLE_MIN: 0.35,
  BERSERK_IDLE_SPAN: 1.5,
  /** Berserk fan: bolt count and angle between neighbouring bolts (radians). */
  BERSERK_FAN_COUNT: 3,
  BERSERK_FAN_STEP: 0.32,
  /** Below this HP fraction the fan widens to five bolts. */
  CRITICAL_HP_FRACTION: 0.25,
  CRITICAL_FAN_COUNT: 5,
  CRITICAL_FAN_STEP: 0.27,
  /** Final window in which the aim lane pulses before release. */
  AIM_LOCK_WINDOW: 0.3,
  /** How long the fired lanes linger (fading) after a release (sim seconds). */
  RELEASE_AFTERGLOW: 0.34,
  /** Wind-up flare hues (no '#'): acid lime normally, hot red-orange in berserk. */
  WINDUP_HEX: "dffe00",
  BERSERK_HEX: "ff3b1f",
  /** Calm, dark chitin hue used whenever the Weaver is not winding up an attack. */
  CALM_HEX: "121212"
} as const;

/** Volley wind-up length: strike-recoil volleys are short, berserk patrol volleys faster. */
export function volleyChargeTime(isRecoil: boolean, isBerserk: boolean): number {
  if (isRecoil) return WEAVER_TELEGRAPH.STRIKE_CHARGE_TIME;
  return isBerserk ? WEAVER_TELEGRAPH.BERSERK_CHARGE_TIME : WEAVER_TELEGRAPH.PATROL_CHARGE_TIME;
}
