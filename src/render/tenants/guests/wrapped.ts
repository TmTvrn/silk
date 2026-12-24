import { clamp01 } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Frame } from "../../props/frame.ts";
import type { Watch } from "../watch.ts";

/** Who it was. She wraps them all alike, and it never quite hides it. */
export type Kind = "beetle" | "cricket" | "moth" | "snail" | "grub";

/** A guest in bed. (x, y) is where the head is; the rest hangs from it. */
export interface Bed {
  x: number;
  y: number;
  /** Half as long as they are. */
  size: number;
  /** How far the whole of them has swung. */
  angle: number;
  /** How hard they are trying, 0 to 1, and how long they have been at it. */
  effort: number;
  clock: number;
  /** A knee or an elbow pushing the silk out from inside: where, on which side, how far. */
  pushAt: number;
  pushSide: number;
  push: number;
  /** What is left of them inside it, 1 to 0. */
  full: number;
}

const BEADS = 6;
/** Half widths from the head down, in sizes. */
const SHAPE: Record<Kind, readonly number[]> = {
  beetle: [0.2, 0.34, 0.47, 0.5, 0.42, 0.18],
  cricket: [0.2, 0.27, 0.27, 0.26, 0.22, 0.1],
  moth: [0.2, 0.33, 0.36, 0.33, 0.24, 0.1],
  snail: [0.16, 0.25, 0.31, 0.29, 0.24, 0.14],
  grub: [0.23, 0.33, 0.36, 0.35, 0.29, 0.15]
};

const at = new Frame();
const across: number[] = [0, 0, 0, 0, 0, 0];
const wide: number[] = [0, 0, 0, 0, 0, 0];

/** The dark they hang in, against the wall. */
export function shadeWrapped(s: ShapeBatch, w: Watch, b: Bed, k = b.size): void {
  if (w.shows(b.x, b.y - k, 2.6 * k)) s.shade(b.x, b.y - k * 0.9, 1.25 * k, 0.34);
}

export function drawWrapped(s: ShapeBatch, w: Watch, kind: Kind, b: Bed, alpha = 1, k = b.size): void {
  if (!w.shows(b.x, b.y - k, 2.6 * k)) return;
  at.set(b.x, b.y, b.angle, k);
  s.shade(b.x, b.y - k * 0.9, 1.25 * k, 0.34 * alpha);
  const shape = SHAPE[kind];
  for (let i = 0; i < BEADS; i++) {
    const u = i / (BEADS - 1);
    // They bend like something held at the top: hardly at all there, and most at the feet.
    across[i] = b.effort * Math.sin(b.clock * 9 - u * 3.4) * 0.3 * u * (0.5 + u);
    wide[i] = (shape[i] as number) * (0.45 + 0.55 * b.full);
  }
  const place = (i: number): number => -(i / (BEADS - 1)) * 1.9;
  drawUnder(s, w, kind, k, alpha);
  const turn = b.x * 1.7;
  const silk = (u0: number, v0: number, u1: number, v1: number, r0: number, r1: number): void =>
    s.wound(at.X(u0, v0), at.Y(u0, v0), at.X(u1, v1), at.Y(u1, v1), r0 * k, r1 * k, w.silk, 0.45, turn, 0, 3.4, alpha);
  if (b.push > 0.02) {
    const i = Math.min(BEADS - 2, Math.floor(b.pushAt * (BEADS - 1)));
    const from = across[i] as number;
    silk(from, place(i) - 0.16, from + b.pushSide * ((wide[i] as number) * 0.55 + b.push * 0.26), place(i) - 0.22 + b.push * 0.08, 0.24, 0.12);
  }
  for (let i = 0; i < BEADS - 1; i++) silk(across[i] as number, place(i), across[i + 1] as number, place(i + 1), wide[i] as number, wide[i + 1] as number);
  drawOver(s, w, kind, k, clamp01(b.effort), b.clock, alpha);
}

/** What shows round the edges. */
function drawUnder(s: ShapeBatch, w: Watch, kind: Kind, k: number, alpha: number): void {
  const dark: Rgb = w.ink;
  if (kind === "moth") {
    for (const o of [-1, 1]) {
      s.wing(at.X(o * 0.1, -0.3), at.Y(o * 0.1, -0.3), at.X(o * 0.62, -2.05) - at.x, at.Y(o * 0.62, -2.05) - at.y, at.X(o * 0.7, 0) - at.x, at.Y(o * 0.7, 0) - at.y, false, 0.7, 0, o, w.dusk, alpha);
    }
  } else if (kind === "cricket") {
    // Knees that would not go in.
    for (const o of [-1, 1]) {
      at.limb(s, o * 0.16, -1.25, o * 0.56, -0.28, 0.13 * k, 0.09 * k, w.silk, 0.45, 0, 0, alpha);
      at.limb(s, o * 0.56, -0.28, o * 0.24, -1.95, 0.07 * k, 0.035 * k, w.silk, 0.45, 0, 0, alpha);
    }
  } else if (kind === "beetle") {
    at.limb(s, 0, 0.1, 0.05, 0.52, 0.1 * k, 0.055 * k, dark, 0.6, 0.4, 0, alpha);
    for (const o of [-1, 1]) at.limb(s, 0.05, 0.5, 0.05 + o * 0.17, 0.72, 0.05 * k, 0.02 * k, dark, 0.6, 0.4, 0, alpha);
  } else if (kind === "snail") {
    at.ball(s, 0.36, -1, 0.46 * k, w.silk, 0.5, 0.15, 0, alpha);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.75;
      const r = 0.38 - i * 0.036;
      const r1 = 0.38 - (i + 1) * 0.036;
      at.line(s, 0.36 + Math.cos(a) * r, -1 + Math.sin(a) * r, 0.36 + Math.cos(a + 0.75) * r1, -1 + Math.sin(a + 0.75) * r1, 0.03 * k, 0.03 * k, w.dusk, 0.8 * alpha);
    }
  }
}

/** What she left out, so that they could breathe. */
function drawOver(s: ShapeBatch, w: Watch, kind: Kind, k: number, effort: number, clock: number, alpha: number): void {
  const feel = Math.sin(clock * (1.1 + effort * 7)) * (0.06 + 0.1 * effort);
  if (kind === "cricket" || kind === "moth") {
    const long = kind === "cricket" ? 1.05 : 0.5;
    for (const o of [-1, 1]) {
      const lag = feel * (o > 0 ? 1 : 0.7);
      at.line(s, o * 0.08, 0.12, o * 0.3 + lag, 0.12 + long * 0.55, 0.03 * k, 0.022 * k, w.ink, alpha);
      at.line(s, o * 0.3 + lag, 0.12 + long * 0.55, o * 0.62 + lag * 2.2, 0.12 + long, 0.022 * k, 0.01 * k, w.ink, alpha);
    }
  } else if (kind === "snail") {
    for (const o of [-1, 1]) {
      at.limb(s, o * 0.06, 0.1, o * 0.17 + feel, 0.42, 0.05 * k, 0.035 * k, w.silk, 0.4, 0.2, 0, alpha);
      at.ball(s, o * 0.17 + feel, 0.44, 0.06 * k, w.ink, 0.3, 0.6, 0, alpha);
    }
  }
}
