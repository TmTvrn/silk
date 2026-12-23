import type { Rgb } from "./engine/shapes.ts";
import type { Mood } from "./engine/stage.ts";

/**
 * Four colours, one meaning each.
 *   ink  - the shaft and her
 *   bone - silk: you, your line, what she is wound with
 *   gold - an opening: a full line, a cracked leg, a lantern worth holding
 *   red  - what will hurt you: her intent, and the tips of quills
 */
export const INK: Rgb = [0.022, 0.02, 0.03];
export const BONE: Rgb = [0.84, 0.77, 0.66];
export const PALE: Rgb = [1.0, 0.94, 0.84];
export const GOLD: Rgb = [1.0, 0.55, 0.15];
export const RED: Rgb = [1.0, 0.13, 0.045];

export const mix3 = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k
];

const mood = (m: Mood): Mood => m;
export const MOODS = {
  sleep: mood({
    moon: [0.62, 0.86, 1.0], amb: [0.035, 0.05, 0.07], fog: [0.052, 0.092, 0.118], warm: [0.9, 0.42, 0.13],
    lamps: 0.55, rays: 1.0, exposure: 0.95
  }),
  hush: mood({
    moon: [0.9, 0.95, 1.0], amb: [0.03, 0.034, 0.042], fog: [0.07, 0.08, 0.092], warm: [0.9, 0.42, 0.13],
    lamps: 0.12, rays: 1.5, exposure: 0.95
  }),
  dawn: mood({
    moon: [1.35, 0.98, 0.64], amb: [0.1, 0.075, 0.062], fog: [0.2, 0.128, 0.078], warm: [1.0, 0.5, 0.2],
    lamps: 0.2, rays: 1.9, exposure: 1.0
  }),
  kept: mood({
    moon: [0.5, 0.56, 0.7], amb: [0.036, 0.038, 0.05], fog: [0.04, 0.046, 0.062], warm: [0.95, 0.5, 0.18],
    lamps: 0.6, rays: 0.15, exposure: 0.95
  }),
  lost: mood({
    moon: [0.4, 0.46, 0.55], amb: [0.02, 0.022, 0.03], fog: [0.026, 0.032, 0.042], warm: [0.6, 0.25, 0.08],
    lamps: 0.2, rays: 0.4, exposure: 0.85
  })
} as const;

/**
 * The light on each floor, from the bottom up: moonlight, washing-day white,
 * oven warmth, dusty rose, glass green, a night light, bare thread, and the
 * hour before the sun. What gold and red mean does not change with it.
 */
export const FLOOR_MOODS: readonly Mood[] = [
  { moon: [0.72, 0.95, 1.05], amb: [0.045, 0.062, 0.082], fog: [0.062, 0.108, 0.132], warm: [0.9, 0.42, 0.13], lamps: 0.7, rays: 1.0, exposure: 1.05 },
  { moon: [0.86, 0.94, 1.12], amb: [0.058, 0.066, 0.086], fog: [0.1, 0.12, 0.155], warm: [0.95, 0.56, 0.24], lamps: 0.7, rays: 1.25, exposure: 1.0 },
  { moon: [0.92, 0.72, 0.5], amb: [0.058, 0.046, 0.036], fog: [0.1, 0.068, 0.04], warm: [1.0, 0.4, 0.1], lamps: 1.0, rays: 0.6, exposure: 1.05 },
  { moon: [1.0, 0.72, 0.82], amb: [0.06, 0.042, 0.056], fog: [0.105, 0.058, 0.082], warm: [1.0, 0.5, 0.2], lamps: 0.85, rays: 0.8, exposure: 1.05 },
  { moon: [0.68, 0.98, 0.78], amb: [0.04, 0.062, 0.05], fog: [0.068, 0.118, 0.088], warm: [0.42, 0.62, 0.4], lamps: 0.75, rays: 1.5, exposure: 1.0 },
  { moon: [0.46, 0.5, 0.86], amb: [0.03, 0.032, 0.06], fog: [0.034, 0.036, 0.08], warm: [1.0, 0.52, 0.2], lamps: 0.95, rays: 0.4, exposure: 1.05 },
  { moon: [1.12, 1.03, 0.94], amb: [0.05, 0.046, 0.044], fog: [0.084, 0.078, 0.076], warm: [0.95, 0.6, 0.3], lamps: 0.7, rays: 0.7, exposure: 1.0 },
  { moon: [0.92, 0.94, 1.12], amb: [0.07, 0.074, 0.1], fog: [0.17, 0.17, 0.215], warm: [1.0, 0.62, 0.38], lamps: 0.9, rays: 1.7, exposure: 0.98 }
];
