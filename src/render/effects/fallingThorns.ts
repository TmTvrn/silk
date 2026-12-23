import { retain } from "../../shared/lists.ts";
import type { Dir } from "../../sim/types.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { drawThorn } from "../props/creatures.ts";

interface Faller {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  side: Dir;
  id: number;
}

/** Crawlers she has shaken off the wall, on their way down past you. */
export class FallingThorns {
  private items: Faller[] = [];

  knock(x: number, y: number, side: Dir): void {
    this.items.push({
      x: x - side * 0.5, y, vx: -side * (2 + Math.random() * 3), vy: 5 + Math.random() * 3,
      angle: 0, spin: side * (3 + Math.random() * 4), side, id: Math.round(y * 10)
    });
  }
  clear(): void {
    this.items.length = 0;
  }

  update(dt: number): void {
    for (const f of this.items) {
      f.vy -= 42 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.angle += f.spin * dt;
    }
    retain(this.items, (f) => f.y > -22);
  }

  draw(s: ShapeBatch): void {
    for (const f of this.items) drawThorn(s, f.x, f.y, -f.side * Math.cos(f.angle), -f.side * Math.sin(f.angle), f.side, f.id, 0, 0);
  }
}
