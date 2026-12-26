import type { Rgb } from "./engine/colour.ts";
import type { Mood } from "./engine/mood.ts";

/**
 * Four colours, one meaning each.
 *   ink  - the shaft and her
 *   bone - silk: you, your line, what she is wound with
 *   gold - an opening: a full line, a cracked leg, a lantern worth holding
 *   red  - what will hurt you: her intent, and the tips of quills
 */
export const INK: Rgb = [0.022, 0.02, 0.03];
/** The ink itself, dry. shaders/pen.ts has the same. */
export const NIB: Rgb = [0.0035, 0.0035, 0.006];
export const BONE: Rgb = [0.84, 0.77, 0.66];
export const PALE: Rgb = [1.0, 0.94, 0.84];
export const GOLD: Rgb = [1.0, 0.55, 0.15];
export const RED: Rgb = [1.0, 0.13, 0.045];
/** The sheen of wet silk: cooler than you are, so it is never mistaken for you. */
export const WET: Rgb = [0.62, 0.74, 0.74];

const mood = (m: Mood): Mood => m;
export const MOODS = {
  sleep: mood({
    moon: [0.6, 0.92, 1.0], ambient: [0.034, 0.048, 0.08], fog: [0.06, 0.112, 0.13], low: [0.06, 0.042, 0.062], warm: [0.84, 0.52, 0.34],
    lamps: 0.55, rays: 1.0, exposure: 0.95
  }),
  hush: mood({
    moon: [0.72, 0.8, 0.9], ambient: [0.034, 0.04, 0.058], fog: [0.056, 0.07, 0.092], low: [0.04, 0.037, 0.058], warm: [0.9, 0.6, 0.42],
    lamps: 0.12, rays: 0.7, exposure: 0.95
  }),
  dawn: mood({
    moon: [1.62, 1.42, 1.14], ambient: [0.13, 0.22, 0.44], fog: [0.1, 0.36, 0.78], low: [1.3, 0.68, 0.4], warm: [1.0, 0.8, 0.6],
    lamps: 0.2, rays: 1.9, exposure: 1.05
  }),
  kept: mood({
    moon: [0.5, 0.56, 0.74], ambient: [0.036, 0.038, 0.054], fog: [0.044, 0.05, 0.074], low: [0.036, 0.03, 0.05], warm: [0.9, 0.56, 0.36],
    lamps: 0.6, rays: 0.15, exposure: 0.95
  }),
  // Lights out in the Nursery. What there is comes under the door.
  dark: mood({
    moon: [0.2, 0.26, 0.46], ambient: [0.02, 0.024, 0.052], fog: [0.017, 0.022, 0.05], low: [0.026, 0.018, 0.034], warm: [0.9, 0.5, 0.36],
    lamps: 0.12, rays: 0.12, exposure: 0.92
  }),
  // And colder, while she listens. The last of the lamps looks away.
  listening: mood({
    moon: [0.13, 0.2, 0.42], ambient: [0.013, 0.02, 0.05], fog: [0.01, 0.018, 0.05], low: [0.012, 0.014, 0.034], warm: [0.5, 0.44, 0.5],
    lamps: 0.04, rays: 0.04, exposure: 0.84
  }),
  lost: mood({
    moon: [0.4, 0.46, 0.55], ambient: [0.02, 0.022, 0.03], fog: [0.03, 0.036, 0.046], low: [0.03, 0.022, 0.03], warm: [0.6, 0.32, 0.18],
    lamps: 0.2, rays: 0.4, exposure: 0.85
  })
} as const;

/**
 * The colour script, from the street up. Each floor is one light, one shadow of
 * another hue, and one lamp, and is not the last floor: a dark tide of teal; the
 * pale blue of washing; embers under steam; rose and its green shadow; moonlit
 * glass over violet; the deepest blue; then no colour left, only thread; and the
 * hour before the sun. What gold and red mean does not change with it.
 */
export const FLOOR_MOODS: readonly Mood[] = [
  { moon: [0.62, 0.98, 1.04], ambient: [0.04, 0.054, 0.09], fog: [0.072, 0.135, 0.148], low: [0.078, 0.05, 0.068], warm: [0.86, 0.54, 0.36], lamps: 0.7, rays: 0.8, exposure: 1.05 },
  { moon: [0.98, 1.02, 1.16], ambient: [0.066, 0.074, 0.108], fog: [0.16, 0.182, 0.238], low: [0.09, 0.084, 0.13], warm: [0.92, 0.72, 0.52], lamps: 0.7, rays: 0.9, exposure: 1.0 },
  { moon: [0.92, 0.96, 0.86], ambient: [0.044, 0.06, 0.058], fog: [0.125, 0.13, 0.112], low: [0.122, 0.078, 0.052], warm: [0.98, 0.48, 0.26], lamps: 1.0, rays: 0.6, exposure: 1.05 },
  { moon: [1.02, 0.78, 0.92], ambient: [0.044, 0.05, 0.08], fog: [0.14, 0.088, 0.13], low: [0.046, 0.072, 0.084], warm: [1.0, 0.58, 0.46], lamps: 0.85, rays: 0.8, exposure: 1.05 },
  { moon: [0.72, 1.06, 0.88], ambient: [0.044, 0.06, 0.08], fog: [0.1, 0.182, 0.146], low: [0.068, 0.056, 0.11], warm: [0.56, 0.84, 0.66], lamps: 0.75, rays: 1.0, exposure: 1.0 },
  { moon: [0.76, 0.66, 0.56], ambient: [0.05, 0.042, 0.044], fog: [0.07, 0.056, 0.05], low: [0.15, 0.068, 0.036], warm: [1.05, 0.46, 0.2], lamps: 1.0, rays: 0.1, exposure: 1.04 },
  { moon: [0.56, 0.68, 1.14], ambient: [0.038, 0.042, 0.088], fog: [0.066, 0.082, 0.178], low: [0.1, 0.054, 0.098], warm: [1.0, 0.56, 0.46], lamps: 0.95, rays: 0.4, exposure: 0.98 },
  { moon: [1.04, 1.05, 1.0], ambient: [0.056, 0.052, 0.076], fog: [0.142, 0.142, 0.13], low: [0.066, 0.058, 0.09], warm: [0.9, 0.72, 0.58], lamps: 0.7, rays: 0.7, exposure: 1.0 },
  { moon: [0.98, 0.96, 1.12], ambient: [0.074, 0.08, 0.124], fog: [0.132, 0.127, 0.163], low: [0.144, 0.085, 0.083], warm: [1.0, 0.84, 0.7], lamps: 0.9, rays: 1.2, exposure: 0.94 }
];

/** Towards violet: what was green in it has gone to bed. */
const toNight = ([r, g, b]: Rgb, k: number): Rgb => [(r * 0.55 + b * 0.5) * k, g * 0.66 * k, (b * 1.05 + g * 0.1) * k];
/** The same floors after hours. The moon has moved off them, and somebody has gone round and lit every lamp. */
export const LATE_MOODS: readonly Mood[] = FLOOR_MOODS.map((m) => ({
  ...m, moon: toNight(m.moon, 0.82), ambient: toNight(m.ambient, 1), fog: toNight(m.fog, 0.9), low: [m.low[0] * 1.5, m.low[1] * 1.05, m.low[2] * 0.9],
  warm: [Math.min(1, m.warm[0] * 1.1), m.warm[1], m.warm[2] * 0.85], lamps: Math.min(1.3, m.lamps * 1.5 + 0.15), rays: m.rays * 0.45
}));
