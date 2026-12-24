/**
 * What is going through the line: a pluck runs along it as a wave, turns round
 * at whoever is holding the other end, and dies away. The tighter it is, the
 * faster they go.
 */
import { clamp01, lerp } from "../../shared/math.ts";
import { Steps } from "../../shared/steps.ts";
import { ROPE } from "./rope.ts";

export class Ripple {
  /** How far off the line each bead is, from her to you. */
  readonly off = new Float64Array(ROPE);
  private readonly speed = new Float64Array(ROPE);
  private readonly steps = new Steps();

  clear(): void {
    this.off.fill(0);
    this.speed.fill(0);
  }

  /** Drawn tight: hardly any of what was going through it is left. */
  settle(): void {
    for (let i = 0; i < ROPE; i++) {
      this.off[i] = (this.off[i] as number) * 0.15;
      this.speed[i] = (this.speed[i] as number) * 0.15;
    }
  }

  /** Struck at `u` of the way from her to you. */
  pluck(u: number, k: number, wide = 2.4): void {
    const at = clamp01(u) * (ROPE - 1);
    for (let i = 1; i < ROPE - 1; i++) {
      const d = (i - at) / wide;
      this.speed[i] = (this.speed[i] as number) + k * Math.exp(-d * d);
    }
  }

  /** `tense` is how tight the line is, 0 to 1. */
  update(tense: number, dt: number): void {
    // Never more than a bead a step, or it would shake itself to pieces.
    const quick = lerp(0.14, 0.9, clamp01(tense));
    const keep = lerp(0.965, 0.982, clamp01(tense));
    const { off, speed } = this;
    this.steps.run(dt, () => {
      for (let i = 1; i < ROPE - 1; i++) {
        const pull = (off[i - 1] as number) + (off[i + 1] as number) - 2 * (off[i] as number);
        speed[i] = ((speed[i] as number) + pull * quick) * keep;
      }
      for (let i = 1; i < ROPE - 1; i++) off[i] = ((off[i] as number) + (speed[i] as number)) * 0.997;
    });
  }
}
