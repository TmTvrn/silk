/**
 * Which finished pictures are to hand. They are fetched and unpacked while the
 * game goes on, sent to the card for a moment or two each frame, and come up over the wall that the game paints for itself. If there is no picture,
 * or it cannot be had, that wall simply stays.
 */
import type { Job } from "../../../shared/job.ts";
import type { Compositor, Layer } from "../../engine/compositor.ts";
import type { Relief } from "../../engine/relief.ts";
import type { Which } from "./pictures.ts";
import { EVERY, HOUSE, fetchRelief } from "./pictures.ts";

/** Seconds to come up over what was there. */
const ARRIVES = 1.6;

interface Hung {
  floor: number;
  which: Which;
  layer: Layer | null;
  /** How much of it there is, 0 to 1. */
  there: number;
}

export class Shelf {
  private readonly compositor: Compositor;
  /** Everything that has been sent for, whether or not it has come. */
  private hung: Hung[] = [];
  private readonly waiting: { to: Hung; relief: Relief }[] = [];
  private job: { to: Hung; run: Job<Layer> } | null = null;

  constructor(compositor: Compositor) {
    this.compositor = compositor;
  }

  /** What there is of a layer, if you can see any of it. */
  of(floor: number, which: Which): Hung | undefined {
    return this.hung.find((h) => h.floor === floor && h.which === which && h.layer && h.there > 0);
  }

  /** Sends for everything on these floors and for the whole house, and lets go of all others. */
  want(...wanted: readonly number[]): void {
    const floors = [HOUSE, ...wanted];
    for (const floor of floors) {
      if (this.hung.some((h) => h.floor === floor)) continue;
      for (const which of EVERY) {
        const to: Hung = { floor, which, layer: null, there: 0 };
        this.hung.push(to);
        void this.send(to);
      }
    }
    if (this.hung.every((h) => floors.includes(h.floor))) return;
    for (const { floor, layer } of this.hung) if (layer && !floors.includes(floor)) this.compositor.release(layer);
    this.hung = this.hung.filter((h) => floors.includes(h.floor));
  }

  private async send(to: Hung): Promise<void> {
    try {
      const relief = await fetchRelief(to.floor, to.which);
      if (relief && this.hung.includes(to)) this.waiting.push({ to, relief });
    } catch (err) {
      console.warn("The wall stays as drawn.", err);
    }
  }

  /** Brings up what is ready, and sends a little more to the card, for at most `ms`. `seen` are the floors in sight: the rest need no ceremony. */
  update(dt: number, ms: number, ...seen: readonly (number | undefined)[]): void {
    for (const h of this.hung) if (h.layer) h.there = h.floor === HOUSE || seen.includes(h.floor) ? Math.min(1, h.there + dt / ARRIVES) : 1;
    const until = performance.now() + ms;
    do {
      const job = (this.job ??= this.begin());
      if (!job) return;
      const r = job.run.next();
      if (!r.done) continue;
      this.job = null;
      // Nobody may want it any more.
      if (this.hung.includes(job.to)) job.to.layer = r.value;
      else this.compositor.release(r.value);
    } while (performance.now() < until);
  }

  private begin(): { to: Hung; run: Job<Layer> } | null {
    const next = this.waiting.shift();
    return next ? { to: next.to, run: this.compositor.upload(next.relief) } : null;
  }
}
