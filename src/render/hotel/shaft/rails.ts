/** What hangs in the shaft, in front of its back wall. */
import type { Job } from "../../../shared/job.ts";
import type { Relief } from "../../engine/relief.ts";
import { decorOf } from "../floors/index.ts";
import type { Guest } from "../paint/guests.ts";
import { parcel } from "../paint/guests.ts";
import { bake } from "../paint/bake.ts";
import { Pad } from "../paint/pad.ts";
import { RUST } from "../paint/pigments.ts";
import { cobweb, strand } from "../paint/surfaces.ts";

const WIDTH = 24;
const HEIGHT = 40;

/** Rows of the tile's foot kept clear of anything crossing it: the landing is behind them. */
const CLEAR = 21;

/** Rails and cables of the lift itself, and what has been hung from them. `bare` leaves only her silk, for assets/hotel/make-rails.py to put finished pieces behind. */
export function* paintRails(floor: number, px: number, bare = false): Job<Relief> {
  const decor = decorOf(floor);
  const p = new Pad(WIDTH, HEIGHT, px, 23 + floor * 13, { h: 0, a: 0, e: 0, t: decor.iron }, false);
  yield;
  const cx = WIDTH / 2;
  if (!bare) for (const s of [-1, 1]) {
    const x = cx + s * 8.55;
    p.rect(x - 0.3, -1, 0.6, 42, { h: 0.36, a: 0.24 });
    p.rect(x - 0.1, -1, 0.2, 42, { h: 0.86, a: 0.36 });
    // Nothing has run on it for years: it has rusted from the edges, and worn dull where the shoes went.
    for (let i = 0; i < 26; i++) {
      const y = p.rng.range(0, HEIGHT);
      p.stain(x + p.rng.range(-0.3, 0.3), y, p.rng.range(0.1, 0.3), p.rng.range(0.3, 1.6), RUST, p.rng.range(0.4, 0.95));
      p.wash("C", x + p.rng.range(-0.26, 0.26), y, 0.16, p.rng.range(0.3, 1.3), p.rng.next() < 0.6 ? 0.08 : 0.42, 0.5);
      p.wash("H", x + p.rng.range(-0.3, 0.3), y, 0.08, p.rng.range(0.06, 0.2), 0.2, 0.7);
    }
    for (let y = 2; y < 40; y += 5) {
      p.rect(x + (s > 0 ? -0.5 : -0.9), y, 1.4, 0.6, { h: 0.62, a: 0.28 });
      p.stain(x, y + 0.6, 0.8, 0.5, RUST, 0.9);
      p.fade("C", x + (s > 0 ? -0.5 : -0.9), y + 0.6, 1.4, 0.9, 0.05, 0.6, 0);
      for (const k of [-0.36, 0.36]) p.oval(x + k, y + 0.3, 0.09, 0.09, { h: 1, a: 0.38 });
    }
  }
  if (decor.cables && !bare) {
    p.line([[cx + 7.1, -1], [cx + 7.1, 41]], 0.13, { h: 0.6, a: 0.26 });
    p.line([[cx + 7.45, -1], [cx + 7.45, 41]], 0.13, { h: 0.6, a: 0.26 });
    p.line([[cx - 4.6, -1], [cx - 4.62, 13], [cx - 4.4, 14.2], [cx - 4.75, 15]], 0.1, { h: 0.6, a: 0.24 });
  }
  if (decor.cables && !bare) {
    // Rope, and not wire: you can see which way it was laid.
    for (const x of [7.1, 7.45]) for (let y = 0; y < HEIGHT; y += 0.2) p.line([[cx + x - 0.06, y], [cx + x + 0.06, y + 0.13]], 0.05, { h: 0.95, a: 0.36 }, 0.7, false);
  }
  yield;
  if (!bare) decor.hang(p, cx);
  yield;
  const k = decor.silk;
  for (let i = 0; i < 2 + Math.round(k * 9); i++) {
    const s = i % 2 ? 1 : -1;
    const y = p.rng.range(2, HEIGHT - CLEAR);
    strand(p, cx + s * 8.5, y, cx - s * p.rng.range(-4, 8), y + p.rng.range(-2, 5), p.rng.range(0.4, 1.6), 0.035, 0.24);
  }
  for (let i = 0; i < 2 + Math.round(k * 3); i++) {
    const s = i % 2 ? 1 : -1;
    cobweb(p, cx + s * 8.4, p.rng.range(1, HEIGHT - CLEAR), p.rng.range(2.4, 3.8), s > 0 ? 1.7 : 0.05, s > 0 ? 3.1 : 1.5, 0.3);
  }
  if (decor.parcels && !bare) for (const [x, y, r, who] of [[-7, 24, 0.9, "beetle"], [7.2, 30, 0.8, "moth"], [-6.6, 34, 0.7, "old"]] as const satisfies readonly (readonly [number, number, number, Guest])[]) {
    // Some of them were never lucky enough to be on your way.
    p.line([[cx + x, y - 9], [cx + x, y - r]], 0.035, { h: 0.9, a: 0.7 }, 0.6);
    parcel(p, cx + x, y, r, 0.42, who);
  }
  yield;
  return yield* bake(p, 16, 1.4);
}
