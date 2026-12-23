/**
 * The smallest of the staff. They have the run of the rooms, and work to do in
 * most of them; each is seen doing one thing, from the beginning of it to the end.
 */
import { clamp01, smooth } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Frame } from "../../props/frame.ts";

const SHELL: Rgb = [0.026, 0.025, 0.036];
/** Pale, and never red: they will not hurt you. */
const EYE: Rgb = [0.6, 0.63, 0.58];
const PUPIL: Rgb = [0.01, 0.01, 0.015];

export interface Pose {
  /** Where its feet are, and how big it is: about one and a half of `k` tall. */
  x: number;
  y: number;
  k: number;
  /** Which way it faces: -1, 0 for straight at you, 1. */
  dir?: number;
  /** How far it has walked. */
  walk?: number;
  /** Crouched, or on tiptoe: above 0 is down, below it is up. */
  low?: number;
  tilt?: number;
  /** Where it is looking, -1 to 1 each way. */
  gaze?: number;
  heed?: number;
  /** How wide its eyes are: 0 shut. */
  wide?: number;
  /** What it has its hands on: two places in the room, left and right. */
  hands?: readonly [number, number, number, number];
}

const at = new Frame();

export function little(s: ShapeBatch, { x, y, k, dir = 0, walk = 0, low = 0, tilt = 0, gaze = dir * 0.7, heed = 0, wide = 1, hands }: Pose): void {
  // Down is wider, and up is thinner: there is only so much of it.
  at.set(x, y, tilt, k * (1 + low * 0.22), k * (1 - low * 0.34));
  s.shade(x, y + 0.3 * k, 0.9 * k, 0.3);
  for (let i = 0; i < 6; i++) {
    const o = i % 2 ? 1 : -1;
    const pair = i >> 1;
    const turn = walk * 7 + pair * 2.1 + (o > 0 ? 3.14 : 0);
    const foot = o * (0.26 + pair * 0.2) + Math.sin(turn) * 0.1;
    const lift = Math.max(0, Math.cos(turn)) * 0.1;
    at.limb(s, o * 0.1, 0.56, foot * 0.92, 0.7 - pair * 0.1 + lift, 0.042 * k, 0.034 * k, SHELL, 0.9, 0.2);
    at.limb(s, foot * 0.92, 0.7 - pair * 0.1 + lift, foot * 1.2, lift, 0.034 * k, 0.014 * k, SHELL, 0.9, 0.2);
  }
  at.ball(s, -dir * 0.3, 0.72 + Math.abs(Math.sin(walk * 7)) * 0.03, 0.36 * k, SHELL, 1.1, 0.7);
  const [hu, hv] = [dir * 0.15, 0.68];
  at.ball(s, hu, hv, 0.28 * k, SHELL, 1.05, 0.5);
  if (hands) for (const o of [0, 1]) {
    const [hx, hy] = [hands[o * 2] as number, hands[o * 2 + 1] as number];
    const [ax, ay] = [at.X(hu + (o ? 0.16 : -0.16), 0.6), at.Y(hu + (o ? 0.16 : -0.16), 0.6)];
    const [ex, ey] = [(ax + hx) / 2 + (o ? 0.12 : -0.12) * k, (ay + hy) / 2 + 0.12 * k];
    s.limb(ax, ay, ex, ey, 0.05 * k, 0.042 * k, SHELL, 1, 0.3);
    s.limb(ex, ey, hx, hy, 0.042 * k, 0.026 * k, SHELL, 1, 0.3);
  }
  if (wide < 0.06) return;
  const [gx, gy] = [gaze * 0.045, heed * 0.05];
  for (const o of [-1, 1]) {
    const eu = hu + dir * 0.08 + o * 0.115 * (1 - Math.abs(dir) * 0.3);
    at.limb(s, eu, hv + 0.02, eu, hv + 0.021, 0.088 * k * Math.sqrt(wide), 0.088 * k * wide, EYE, 0, 0, 0.45);
    at.ball(s, eu + gx, hv + 0.02 + gy, 0.045 * k * wide, PUPIL, 0, 0.6);
    at.ball(s, hu + dir * 0.06 + o * 0.17, hv + 0.15, 0.028 * k * wide, EYE, 0, 0, 0.4);
  }
}

/** How much of the part between two moments has gone by, slow at both ends. */
export const beat = (t: number, from: number, to: number): number => smooth(clamp01((t - from) / (to - from)));
/** Up at the first moment, and down again at the second. */
export const during = (t: number, from: number, to: number, soft = 0.24): number => Math.min(beat(t, from, from + soft), 1 - beat(t, to, to + soft));
/** A blink, now and then; they do it with all their eyes. */
export const blink = (t: number, id: number): number => ((t * 0.37 + id * 0.31) % 1 < 0.035 ? 0.1 : 1);
