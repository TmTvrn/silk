import type { Rgb } from "./shapes.ts";
import type { Mood } from "./stage.ts";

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
  climb: mood({
    moon: [0.72, 0.95, 1.05], amb: [0.045, 0.062, 0.082], fog: [0.062, 0.108, 0.132], warm: [0.9, 0.42, 0.13],
    lamps: 0.7, rays: 1.0, exposure: 1.05
  }),
  brood: mood({
    moon: [0.96, 0.8, 0.92], amb: [0.058, 0.047, 0.066], fog: [0.09, 0.066, 0.1], warm: [0.95, 0.4, 0.14],
    lamps: 0.6, rays: 0.85, exposure: 1.05
  }),
  frenzy: mood({
    moon: [1.12, 0.7, 0.5], amb: [0.075, 0.042, 0.036], fog: [0.128, 0.058, 0.04], warm: [1.0, 0.34, 0.1],
    lamps: 1.0, rays: 0.7, exposure: 1.05
  }),
  hush: mood({
    moon: [0.9, 0.95, 1.0], amb: [0.03, 0.034, 0.042], fog: [0.07, 0.08, 0.092], warm: [0.9, 0.42, 0.13],
    lamps: 0.12, rays: 1.5, exposure: 0.95
  }),
  dawn: mood({
    moon: [1.35, 0.98, 0.64], amb: [0.1, 0.075, 0.062], fog: [0.2, 0.128, 0.078], warm: [1.0, 0.5, 0.2],
    lamps: 0.2, rays: 1.9, exposure: 1.0
  }),
  lost: mood({
    moon: [0.4, 0.46, 0.55], amb: [0.02, 0.022, 0.03], fog: [0.026, 0.032, 0.042], warm: [0.6, 0.25, 0.08],
    lamps: 0.2, rays: 0.4, exposure: 0.85
  })
} as const;
