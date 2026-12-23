import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE } from "../palette.ts";

const LASTS = 0.2;

/** The blow itself: a few hard needles of light, gone in a blink. */
export class Impact {
  private x = 0;
  private y = 0;
  private angle = 0;
  private power = 0;
  private age = Infinity;

  strike(x: number, y: number, power: number, angle: number): void {
    this.x = x;
    this.y = y;
    this.power = power;
    this.angle = angle;
    this.age = 0;
  }
  clear(): void {
    this.age = Infinity;
  }
  update(dt: number): void {
    this.age += dt;
  }

  draw(s: ShapeBatch): void {
    const { x, y, angle, power } = this;
    const u = Math.max(0, 1 - this.age / LASTS);
    if (u <= 0) return;
    const needles = 9;
    for (let i = 0; i < needles; i++) {
      const a = angle + (i / needles) * 6.283 + Math.sin(i * 12.9) * 0.3;
      const back = Math.cos(a - angle) < 0 ? 1.5 : 0.6;
      const r0 = 0.6 + (1 - u) * 3.4 * power;
      const r1 = r0 + (1.2 + Math.abs(Math.sin(i * 78.2)) * 4.2) * power * back * (0.3 + 0.7 * u);
      s.line(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, 0.055 * u, 0.006, PALE, 1.5 * u, 1, 0);
    }
    s.glow(x, y, 1.7 * power, mix3(PALE, GOLD, 0.3), 0.9 * u * u);
  }
}
