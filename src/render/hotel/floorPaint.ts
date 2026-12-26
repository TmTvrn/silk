import type { Job } from "../../shared/job.ts";
import { runJob } from "../../shared/job.ts";
import { FLOORS } from "../../sim/floors.ts";
import type { Compositor, Layer } from "../engine/compositor.ts";
import { Shelf } from "./painted/shelf.ts";
import { paintBackWall } from "./shaft/backWall.ts";
import { paintLanding } from "./shaft/landing.ts";
import { paintNearWall } from "./shaft/nearWall.ts";
import { paintRails } from "./shaft/rails.ts";

/**
 * The painted layers of whichever floors are wanted. The one you are making for
 * is painted a few milliseconds a frame while you are busy with the one you are
 * on, so arriving never costs a frame.
 */
export interface FloorLayers {
  /** Whose they are. */
  floor: number;
  back: Layer;
  rails: Layer;
  near: Layer;
  landing: Layer;
}

export class FloorPaint {
  private readonly compositor: Compositor;
  /** Texels to a world unit, against a plain window. */
  private readonly quality: number;
  private readonly done = new Map<number, FloorLayers>();
  private job: { floor: number; run: Job<FloorLayers> } | null = null;
  /** The same layers as somebody made them by hand, where they have. */
  readonly shelf: Shelf;

  constructor(compositor: Compositor, quality: number) {
    this.compositor = compositor;
    this.quality = quality;
    this.shelf = new Shelf(compositor);
  }

  /** A floor's layers, whatever it costs. */
  of(floor: number): FloorLayers {
    const have = this.done.get(floor);
    if (have) return have;
    const started = this.job?.floor === floor ? this.job.run : null;
    if (started) this.job = null;
    const made = runJob(started ?? this.paint(floor));
    this.done.set(floor, made);
    return made;
  }

  /** Paints a little of the first of these that there is not, for at most `ms`. */
  prepare(ms: number, ...floors: readonly number[]): void {
    const floor = floors.find((f) => f < FLOORS.length && !this.done.has(f));
    if (floor === undefined) return;
    this.job ??= { floor, run: this.paint(floor) };
    const until = performance.now() + ms;
    do {
      const r = this.job.run.next();
      if (!r.done) continue;
      this.done.set(this.job.floor, r.value);
      this.job = null;
      return;
    } while (performance.now() < until);
  }

  /** Lets go of every floor but these. */
  keepOnly(...floors: readonly number[]): void {
    for (const [floor, layers] of this.done) {
      if (floors.includes(floor)) continue;
      for (const layer of [layers.back, layers.rails, layers.near, layers.landing]) this.compositor.release(layer);
      this.done.delete(floor);
    }
  }

  private *paint(floor: number): Job<FloorLayers> {
    const { compositor, quality } = this;
    const texels = (n: number): number => Math.round(n * quality);
    const back = yield* compositor.upload(yield* paintBackWall(floor, texels(30)));
    const rails = yield* compositor.upload(yield* paintRails(floor, texels(32)));
    const near = yield* compositor.upload(yield* paintNearWall(floor, texels(32)));
    const landing = yield* compositor.upload(yield* paintLanding(floor, texels(38)));
    return { floor, back, rails, near, landing };
  }
}
