import { ease } from "../../shared/math.ts";

/**
 * One small thing somebody does from beginning to end when they think nothing
 * is the matter: they want something, they try, and it turns out one way or
 * the other. Then not again for a good while. Anything worse drops it at once.
 */
export class Act {
  /** Seconds into it; 0 when they are not doing it. */
  t = 0;
  private readonly length: number;
  private readonly again: number;
  private wait: number;

  /** `first` is how long before they think of it, and `again` before they try it again. */
  constructor(length: number, first: number, again: number) {
    this.length = length;
    this.wait = first;
    this.again = again;
  }

  update(dt: number, calm: boolean): void {
    if (this.t > 0) {
      this.t = calm && this.t < this.length ? this.t + dt : 0;
      return;
    }
    if (calm) this.wait -= dt;
    if (this.wait > 0 || !calm) return;
    this.wait = this.again;
    this.t = dt;
  }
  /** 0 to 1 and back: on from `from`, off from `to`, taking `turn` seconds over each. */
  part(from: number, to: number, turn: number): number {
    return this.t > 0 ? ease((this.t - from) / turn) * (1 - ease((this.t - to) / turn)) : 0;
  }
  /** Whether this is the frame, `dt` long, in which the time `at` comes round. */
  hits(at: number, dt: number): boolean {
    return this.t >= at && this.t - dt < at;
  }
}
