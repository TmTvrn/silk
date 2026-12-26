import { clamp01, damp, wrap } from "../../shared/math.ts";
import type { Camera } from "../camera.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";

/** The shaft going by. It keeps to the sides, so the middle stays readable. */
export class Streaks {
  /** 0..1, how fast it is going by; it comes on at once and lets go slowly. */
  rush = 0;

  start(k: number): void {
    this.rush = Math.max(this.rush, k);
  }
  stop(): void {
    this.rush = 0;
  }
  /** Falling, everything goes by the other way, and leaves its light below it. */
  private down = false;
  update(speed: number, dt: number): void {
    if (Math.abs(speed) > 2) this.down = speed < 0;
    const fast = clamp01(speed < 0 ? -speed / 30 : (speed - 9) / 38);
    this.rush += (fast - this.rush) * damp(fast > this.rush ? 9 : 1.6, dt);
  }

  draw(s: ShapeBatch, scroll: number, camera: Camera, light: Rgb): void {
    const k = this.rush * (camera.reduced ? 0.25 : 1);
    if (k < 0.03) return;
    const span = camera.halfHeight * 2 + 14;
    const up = this.down ? -1 : 1;
    for (let i = 0; i < 22; i++) {
      const v = Math.sin(i * 78.233) * 43758.5;
      const r = v - Math.floor(v);
      const side = i % 2 ? 1 : -1;
      const x = side * (9.7 - r * r * 6.2);
      const depth = 0.8 + r * 0.7;
      const y = camera.y + camera.halfHeight + 7 - wrap(scroll * depth + i * 7.31, span);
      const len = up * (1.5 + r * 5) * k * depth;
      // Bright where it is, and gone where it was.
      const bright = 0.42 * k * (1 - r * 0.6);
      // Lint, drawn out by the speed of it: never quite straight.
      const bow = 0.05 * Math.sin(i * 5.3) * Math.abs(len);
      s.ribbon(x, y + len * 1.3, x + bow, y + len * 0.6, 0.01, 0.028 * depth, light, 0, bright * 0.55, 0.6);
      s.ribbon(x + bow, y + len * 0.6, x, y, 0.028 * depth, 0.045 * depth, light, bright * 0.55, bright, 0.6);
      s.ribbon(x, y, x, y - len * 0.12, 0.045 * depth, 0.01, light, bright, 0, 0.6);
    }
  }
}
