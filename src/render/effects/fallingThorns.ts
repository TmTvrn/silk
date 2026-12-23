import { retain } from "../../shared/lists.ts";
import { ease } from "../../shared/math.ts";
import type { Dir } from "../../sim/types.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { drawThorn } from "../props/thorns/drawThorn.ts";

interface Faller {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  side: Dir;
  id: number;
  floor: number;
  age: number;
}

/** Crawlers that have lost the wall: a grab at nothing, and then they roll up tight, on their way down past you. */
export class FallingThorns {
  private items: Faller[] = [];

  knock(x: number, y: number, side: Dir, floor: number): void {
    this.items.push({
      x: x - side * 0.5, y, vx: -side * (2 + Math.random() * 3), vy: 5 + Math.random() * 3,
      angle: 0, spin: side * (3 + Math.random() * 4), side, id: Math.round(y * 10), floor, age: 0
    });
  }
  clear(): void {
    this.items.length = 0;
  }

  update(dt: number): void {
    for (const f of this.items) {
      f.age += dt;
      f.vy -= 42 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      // Smaller, it turns faster.
      f.angle += f.spin * (0.5 + 1.1 * ease(f.age * 4)) * dt;
    }
    retain(this.items, (f) => f.y > -24);
  }

  draw(s: ShapeBatch): void {
    for (const f of this.items) {
      const curl = ease((f.age - 0.07) * 5);
      drawThorn(s, f.x, f.y, (f.side * Math.PI) / 2 + f.angle, f.side, {
        id: f.id, floor: f.floor, clock: f.age * 4, gait: f.age * 34, going: 1 - curl, raise: 1.1, alert: 0.5, sniff: 0, curl
      });
    }
  }
}
