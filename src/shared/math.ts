/** The small sums everything else is made of. */

/** Cheap to import from anywhere: no game in here, no DOM, no state. */
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Moves `v` toward `target` by at most `step`. */
export const approach = (v: number, target: number, step: number): number =>
  v < target ? Math.min(target, v + step) : Math.max(target, v - step);

/** How much of the way to cover in `dt` seconds, for a chase that looks the same at any frame rate. */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

/** Slow in, slow out. Expects 0..1; use `ease` when it might be handed anything else. */
export const smooth = (k: number): number => k * k * (3 - 2 * k);
export const ease = (v: number): number => smooth(clamp01(v));
