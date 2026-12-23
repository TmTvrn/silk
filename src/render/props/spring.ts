/** Something that would rather be elsewhere, and overshoots on the way. */
export interface Spring {
  /** Where it is, and how fast it is going. */
  at: number;
  v: number;
}

export const spring = (at = 0): Spring => ({ at, v: 0 });

/**
 * Draws it toward `to`. The higher the damping the sooner it settles; under
 * twice the root of `stiffness` it swings past first. Worked out backwards from
 * where it will be, so that no length of frame can shake it to bits.
 */
export function pull(s: Spring, to: number, stiffness: number, damping: number, dt: number): void {
  s.v = (s.v + (to - s.at) * stiffness * dt) / (1 + damping * dt + stiffness * dt * dt);
  s.at += s.v * dt;
}
