/** The back of the shaft: three storeys that repeat for as long as the climb takes. */
import type { Job } from "../../../shared/job.ts";
import { Rng } from "../../../sim/rng.ts";
import type { Relief } from "../../engine/relief.ts";
import { decorOf } from "../floors/index.ts";
import { age } from "../paint/age.ts";
import { bake } from "../paint/bake.ts";
import { hush } from "../paint/hush.ts";
import { paintHomes } from "../paint/homes.ts";
import { Pad } from "../paint/pad.ts";
import { BACK_WIDTH, STOREY, TILE } from "../paint/sizes.ts";
import { silkOver } from "../paint/surfaces.ts";

export function* paintBackWall(floor: number, px: number): Job<Relief> {
  const p = new Pad(BACK_WIDTH, TILE, px, 11 + floor * 17, { h: 0.34, a: 0.36, e: 0 }, true);
  yield;
  const { back, homes, quiet, silk } = decorOf(floor);
  back.ground(p);
  yield;
  // Top to bottom, so every storey covers the one above it. The first and last run off the tile, and must come
  // back in at its other end exactly as they left.
  for (const [f, dy] of [
    [2, -TILE],
    [0, 0],
    [1, 0],
    [2, 0],
    [0, TILE]
  ] as const) {
    p.rng = new Rng(floor * 31 + f + 1);
    p.at(0, dy, () => back.storey(p, f * STOREY, (f + 1) * STOREY, f));
    yield;
  }
  yield* age(p, back.weather, floor * 53 + 7);
  yield* paintHomes(p, homes, floor * 41 + 3);
  yield* silkOver(p, silk * 0.8, BACK_WIDTH);
  yield* hush(p, quiet);
  return yield* bake(p, 9);
}
