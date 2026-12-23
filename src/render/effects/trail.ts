import { retain } from "../../shared/lists.ts";
import type { Larva } from "../../sim/types.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE } from "../palette.ts";

const LASTS = 0.34;

interface Mark {
  x: number;
  y: number;
  age: number;
  power: number;
}

/** Where you have just been, while you were flying. */
export class Trail {
  private marks: Mark[] = [];

  clear(): void {
    this.marks.length = 0;
  }

  update(larva: Larva, dt: number): void {
    if (larva.state === "fling" || larva.state === "soar" || larva.state === "zip") this.marks.push({ x: larva.x, y: larva.y, age: 0, power: larva.power });
    for (const m of this.marks) m.age += dt;
    retain(this.marks, (m) => m.age < LASTS);
  }

  draw(s: ShapeBatch): void {
    for (let i = 1; i < this.marks.length; i++) {
      const a = this.marks[i - 1] as Mark;
      const b = this.marks[i] as Mark;
      const u = 1 - b.age / LASTS;
      const c = mix3(PALE, GOLD, b.power);
      s.glowLine(a.x, a.y, b.x, b.y, 0.75 * u, 0.75 * u, c, 0.09 * u * (0.3 + b.power));
      s.line(a.x, a.y, b.x, b.y, 0.15 * u, 0.15 * u, c, 0.55 * u, 0.85);
    }
  }
}
