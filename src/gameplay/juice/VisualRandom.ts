/**
 * Private PRNG for purely cosmetic randomness (particle spread, shard spin, ember drift).
 *
 * Visual effects must never consume `Math.random`: under `?qa=1` that is the seeded gameplay
 * PRNG, so every extra spark would shift Weaver timing and hazard spawns. Keeping cosmetic
 * draws on their own stream makes gameplay identical whether or not effects are rendered.
 */
let state = 0x9e3779b9;

export function vrand(): number {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
