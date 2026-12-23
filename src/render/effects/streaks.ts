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
  update(speed: number, dt: number): void {
    const fast = clamp01((speed - 9) / 38);
    this.rush += (fast - this.rush) * damp(fast > this.rush ? 9 : 1.6, dt);
  }

  draw(s: ShapeBatch, scroll: number, camera: Camera, light: Rgb): void {
    const k = this.rush * (camera.reduced ? 0.25 : 1);
    if (k < 0.03) return;
    const span = camera.halfHeight * 2 + 14;
    for (let i = 0; i < 26; i++) {
      const v = Math.sin(i * 78.233) * 43758.5;
      const r = v - Math.floor(v);
      const side = i % 2 ? 1 : -1;
      const x = side * (9.7 - r * r * 6.2);
      const depth = 0.8 + r * 0.7;
      const y = camera.y + camera.halfHeight + 7 - wrap(scroll * depth + i * 7.31, span);
      const len = (1.5 + r * 4.5) * k * depth;
      s.line(x, y + len, x, y - len * 0.3, 0.012, 0.028, light, 0.34 * k * (1 - r * 0.6), 0.9, 0.6);
    }
  }
}
