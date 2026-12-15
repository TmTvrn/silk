/**
 * Telegraph timing shared by the Weaver attack states and the projectile/telegraph visuals.
 *
 * Every web volley is preceded by a visible wind-up: the bolt charges at the spinneret while
 * an aim line locks onto the larva, then the bolt is released toward the larva's position at
 * release time. Damage, speed and cadence are unchanged; only the strike-recoil volley gains
 * a short (0.32 s) wind-up instead of firing on the same frame the dash ends.
 */
export const WEAVER_TELEGRAPH = {
  /** Patrol volley: charge start -> release (sim seconds). */
  PATROL_CHARGE_TIME: 1.0,
  /** Strike-recoil volley: charge start -> release (sim seconds). Must be < DASH.RECOVER_TIME. */
  STRIKE_CHARGE_TIME: 0.32,
  /** Final window in which the aim line brightens and thickens before release. */
  AIM_LOCK_WINDOW: 0.45,
  /** Berserk danger accent (matches the shared art direction #ff3b1f). */
  BERSERK_HEX: "ff3b1f"
} as const;

/** Expected wind-up length for a charge that starts while the Weaver is in `state`. */
export function chargeTimeForWeaverState(state: string): number {
  return state === "STRIKING"
    ? WEAVER_TELEGRAPH.STRIKE_CHARGE_TIME
    : WEAVER_TELEGRAPH.PATROL_CHARGE_TIME;
}
