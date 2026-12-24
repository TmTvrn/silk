import { retain } from "../../../shared/lists.ts";
import { clamp01 } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, GOLD } from "../../palette.ts";
import { Frame } from "../frame.ts";
import type { Sleeper } from "./sleeper.ts";

export interface Half {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  age: number;
  side: number;
  dull: boolean;
  /** It is on the stage, and need not be drawn. */
  modelled: boolean;
}

const SILK: Rgb = [0.66, 0.58, 0.47];
const DULL: Rgb = [0.36, 0.335, 0.31];
const at = new Frame();

/** Beds, when somebody has got up: the two halves come away and rock down the shaft like leaves. */
export class Husks {
  readonly items: Half[] = [];

  add(m: Sleeper): void {
    for (const side of [-1, 1]) {
      this.items.push({ x: m.x + side * 0.2, y: m.y, vx: side * (m.open ? 1 : 2.6), vy: m.open ? 0 : 2.4, angle: m.swing.at, age: 0, side, dull: m.open, modelled: false });
    }
  }
  clear(): void {
    this.items.length = 0;
  }

  update(dt: number, scrollSpeed: number): void {
    for (const h of this.items) {
      h.age += dt;
      const rock = Math.sin(h.age * 3.4 + (h.side > 0 ? 0 : 1.2));
      h.vx += (rock * 3.4 * h.side - h.vx * 1.6) * dt;
      // Edge on it drops, flat it floats.
      h.vy += (-4.6 + 2.6 * Math.abs(rock) - h.vy) * 2.4 * dt;
      h.x += h.vx * dt;
      h.y += (h.vy - scrollSpeed * 0.5) * dt;
      h.angle += (h.side * (0.5 + 0.9 * clamp01(h.age * 1.4)) + rock * 0.5 - h.angle) * (1 - Math.exp(-4 * dt));
    }
    retain(this.items, (h) => h.y > -26 && h.age < 7);
  }

  draw(s: ShapeBatch): void {
    for (const h of this.items) {
      if (h.modelled) continue;
      const o = h.side;
      const open = 0.2 + 0.24 * clamp01(h.age * 5);
      const silk = h.dull ? DULL : mix3(SILK, GOLD, 0.3 * (1 - clamp01(h.age * 1.2)));
      const warm = h.dull ? 0 : 0.35 * (1 - clamp01(h.age * 1.6));
      at.set(h.x, h.y, h.angle, 1);
      s.wound(at.X(0, 0.62), at.Y(0, 0.62), at.X(o * open, 0), at.Y(o * open, 0), 0.15, 0.3, silk, 0.7, o, warm, 9);
      s.wound(at.X(o * open, 0), at.Y(o * open, 0), at.X(o * open * 0.3, -0.86), at.Y(o * open * 0.3, -0.86), 0.3, 0.05, silk, 0.7, o, warm, 9);
      for (let i = 0; i < 3; i++) {
        const v = 0.4 - i * 0.45;
        at.line(s, o * open * (1 - i * 0.25) - o * 0.1, v, -o * (0.12 + 0.05 * i), v - 0.22 - Math.sin(h.age * 7 + i) * 0.06, 0.022, 0.01, BONE, 0.6);
      }
    }
  }
}
