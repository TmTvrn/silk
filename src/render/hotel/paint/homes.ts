/** Where the staff live, and what they keep mended. */
import type { Job } from "../../../shared/job.ts";
import { Rng } from "../../../sim/rng.ts";
import { ragged } from "./age.ts";
import type { Pad } from "./pad.ts";
import { SHELL, SILK, SOOT } from "./pigments.ts";
import { strand } from "./surfaces.ts";

/**
 * A place in the back wall, in the units it is painted in (y down, the tile 39
 * high). `r` is half its width. A "ledge" is a stretch of moulding kept clear, so
 * that somebody can sit on it; nothing is painted there.
 */
export interface Home {
  x: number;
  y: number;
  r: number;
  kind: "hole" | "clutch" | "ledge";
}

export const hole = (x: number, y: number, r: number): Home => ({ x, y, r, kind: "hole" });
export const clutch = (x: number, y: number, r: number): Home => ({ x, y, r, kind: "clutch" });
export const perch = (x: number, y: number): Home => ({ x, y, r: 1.5, kind: "ledge" });

/** The wall is thick, and it goes on being dark for a long way. They have lined the lip of it. */
function gap(p: Pad, x: number, y: number, r: number): void {
  const q = ragged(p, x, y, r, 1.12);
  p.at(0.03, 0.09, () => p.stroke(q, 0.17, { h: 0.95, a: 0.6 }, 0.8, false));
  p.wash("C", x, y, r * 2.4, r * 2.4, 0.85, 0.16);
  p.fill(q, { h: 0.2, a: 0.14, t: SOOT, e: 0 }, 1, false);
  // Its lower edge is the thickness of the wall, and has a little light on it.
  p.within(q, () => p.at(0, -r * 0.24, () => p.fill(q, { h: 0, a: 0.015, e: 0 }, 1, false)));
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + p.rng.range(-0.15, 0.15);
    const [c, s] = [Math.cos(a), Math.sin(a) * 1.12];
    const [far, near] = [r * p.rng.range(1.25, 1.9), r * p.rng.range(0.62, 0.9)];
    strand(p, x + c * far, y + s * far, x + c * near, y + s * near, 0.02, 0.035, 0.7);
  }
  for (const k of [1.02, 1.2, 1.42]) p.hoop(x, y, r * k, r * k * 1.12, 0.024, { h: 0.9, a: 0.85, t: SILK }, 0.42);
}

/** Eggs, packed as close as they will go, and tucked in. */
function eggs(p: Pad, x: number, y: number, r: number): void {
  p.wash("C", x, y, r * 1.9, r * 1.7, 0.75, 0.42);
  p.wash("H", x, y, r * 1.5, r * 1.3, 0.8, 0.5);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + p.rng.next();
    strand(p, x, y, x + Math.cos(a) * r * p.rng.range(1.8, 2.8), y + Math.sin(a) * r * p.rng.range(1.5, 2.4), 0.08, 0.03, 0.5);
  }
  const n = Math.round(9 + r * 9);
  for (let i = n; i > 0; i--) {
    const d = Math.sqrt(i / n) * r;
    const [ex, ey] = [x + Math.cos(i * 2.4) * d, y + Math.sin(i * 2.4) * d * 0.82];
    const k = 0.19 + 0.05 * p.rng.next();
    p.oval(ex, ey + 0.05, k * 1.1, k * 1.2, { h: 0.3, a: 0.2 }, 0.7);
    p.oval(ex, ey, k * 0.86, k, { h: 0.8, a: 0.54, t: i % 3 ? SILK : SHELL });
    p.oval(ex - k * 0.2, ey - k * 0.34, k * 0.34, k * 0.36, { h: 1, a: 0.78 }, 0.8);
  }
  for (let i = 0; i < 4; i++) {
    const a = p.rng.range(-0.6, 0.6) + (i % 2 ? 0 : 1.57);
    const [c, s] = [Math.cos(a) * r * 1.15, Math.sin(a) * r];
    strand(p, x - c, y - s, x + c, y + s, 0.12, 0.026, 0.55);
  }
}

/** A tear made good: small stitches, evenly spaced, by somebody taking their time. */
export function darn(p: Pad, x: number, y: number, w: number, h: number, turn = 0): void {
  p.at(x, y, () => {
    const [nx, ny] = [Math.round(w / 0.13), Math.round(h / 0.13)];
    p.rect(-w / 2, -h / 2, w, h, { h: 0.6, a: 0.5, t: SILK }, 0.45, false);
    for (let i = 0; i <= nx; i++) p.line([[-w / 2 + (w * i) / nx, -h / 2 - (i % 2) * 0.09], [-w / 2 + (w * i) / nx, h / 2 + ((i + 1) % 2) * 0.09]], 0.045, { h: 0.86, a: 0.82, t: SILK }, 0.85, false);
    for (let i = 0; i <= ny; i++) p.line([[-w / 2 - (i % 2) * 0.09, -h / 2 + (h * i) / ny], [w / 2 + ((i + 1) % 2) * 0.09, -h / 2 + (h * i) / ny]], 0.04, { h: 1, a: 0.9, t: SILK }, 0.8, false);
  }, turn);
}

export function* paintHomes(p: Pad, homes: readonly Home[], seed: number): Job<void> {
  p.rng = new Rng(seed);
  for (const { x, y, r, kind } of homes) {
    if (kind === "hole") gap(p, x, y, r);
    else if (kind === "clutch") eggs(p, x, y, r);
    yield;
  }
}
