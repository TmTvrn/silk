import { retain } from "../../shared/lists.ts";
import { clamp01 } from "../../shared/math.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD } from "../palette.ts";
import { drawMoth } from "../props/moth.ts";

interface Flyer {
  x: number;
  y: number;
  vx: number;
  age: number;
  id: number;
}

/** Whoever you have just let out, trying their wings. */
export class FreedMoths {
  private items: Flyer[] = [];

  release(x: number, y: number, vx: number, id: number): void {
    this.items.push({ x, y, vx, age: 0, id });
  }
  clear(): void {
    this.items.length = 0;
  }

  update(scrollSpeed: number, dt: number): void {
    for (const f of this.items) {
      f.age += dt;
      f.vx += (Math.sin(f.age * 2.3 + f.id) * 5 - f.vx * 1.4) * dt;
      f.x += f.vx * dt;
      // A tumble first; then it remembers what wings are for.
      const lift = f.age < 0.45 ? -3 : 4 + 9 * clamp01((f.age - 0.45) / 1.6);
      f.y += (lift - scrollSpeed * 0.55) * dt;
    }
    retain(this.items, (f) => f.y < 32 && f.y > -30 && f.age < 8);
  }

  draw(s: ShapeBatch): void {
    for (const f of this.items) {
      const u = clamp01((f.age - 0.3) / 0.6);
      s.glow(f.x, f.y, 1.7, GOLD, 0.2 * (1 - clamp01(f.age / 4)));
      drawMoth(s, f.x, f.y, 0.5, 0.25 + 0.75 * u, f.age * 24 + f.id, 1);
    }
  }
}
