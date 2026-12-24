import { retain } from "../../../shared/lists.ts";
import { clamp, clamp01, vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE } from "../../palette.ts";
import type { Senses } from "../senses.ts";
import type { BroodMind } from "./broodMind.ts";
import type { Bearing } from "./drawSpiderling.ts";
import { drawSpiderling } from "./drawSpiderling.ts";

/** Long enough in the air to know it. */
const HANGS = 0.13;

export interface Faller {
  readonly id: number;
  /** Whether it was a puppet that lost its hold, or a drawing. */
  readonly modelled: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  age: number;
}

/** Those whose thread has gone: a moment of every foot out, and then down. */
export class Dropped {
  readonly items: Faller[] = [];

  add(m: BroodMind, now: Senses): void {
    const from = Math.sign(m.x - now.youX) || 1;
    const hit = clamp01(1 - now.toYou(m.x, m.y) / 4);
    this.items.push({
      id: m.id, modelled: m.modelled, x: m.x, y: m.y,
      vx: from * (1 + 5 * hit) + clamp(now.youVx * 0.2 * hit, -6, 6), vy: 5 + 3 * hit,
      angle: m.swing.at + (m.temper === "topsy" ? Math.PI : 0), spin: -from * (2 + vary(m.id, 12) * 5), age: 0
    });
  }
  clear(): void {
    this.items.length = 0;
  }

  update(dt: number, scrollSpeed: number): void {
    for (const f of this.items) {
      f.age += dt;
      if (f.age < HANGS) continue;
      f.vy -= 34 * dt;
      f.x += f.vx * dt;
      f.y += (f.vy - scrollSpeed * 0.4) * dt;
      f.angle += f.spin * dt;
    }
    retain(this.items, (f) => f.y > -24);
  }

  draw(s: ShapeBatch, bearing: Bearing): void {
    for (const f of this.items) {
      if (!f.modelled) drawSpiderling(s, f.x, f.y, f.angle, 0.9 + vary(f.id, 11) * 0.2, flailing(f, bearing), bearing);
      // What is left of its thread goes after it.
      let px = f.x - Math.sin(f.angle) * 0.8;
      let py = f.y + Math.cos(f.angle) * 0.8;
      for (let i = 1; i <= 5; i++) {
        const nx = f.x + Math.sin(f.age * 14 - i * 0.9) * 0.05 * i - f.vx * 0.012 * i;
        const ny = py + 0.26;
        s.line(px, py, nx, ny, 0.026, 0.024, BONE, 0.6 * (1 - i / 6));
        px = nx;
        py = ny;
      }
    }
  }
}

/** What it does with its feet on the way down. Returns how far the fall stretches it. */
export function flailing(f: Faller, bearing: Bearing): number {
  const flail = clamp01((f.age - 0.3) * 3);
  bearing.id = f.id;
  bearing.clock = f.age * 3.5;
  bearing.splay = 1 - flail * 0.3 * (0.5 + 0.5 * Math.sin(f.age * 26));
  bearing.hide = bearing.reach = bearing.beg = bearing.pose = bearing.tuck = bearing.reel = bearing.grip = bearing.lids = bearing.tap = 0;
  bearing.gazeX = 0;
  bearing.gazeY = 1;
  bearing.trail = Math.sin(f.age * 31) * 0.1 * flail;
  return clamp(f.vy * -0.008, -0.04, 0.16);
}
