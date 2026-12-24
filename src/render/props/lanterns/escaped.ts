import { retain } from "../../../shared/lists.ts";
import { clamp01, damp } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, GOLD } from "../../palette.ts";
import { Frame } from "../frame.ts";
import type { Look } from "./drawGrub.ts";
import { drawGrubHead, drawWings } from "./drawGrub.ts";
import type { LanternMind } from "./lanternMind.ts";

export interface Loose extends Look {
  /** Whether it was a puppet that got out, or a drawing. */
  readonly modelled: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  /** Which way it is heading, and which way it likes to turn. */
  heading: number;
  turn: number;
  fed: boolean;
  beat: number;
}

const at = new Frame();

/**
 * What was in the lantern, without it. It had not known how heavy that was: it
 * goes up like a cork, and then it finds that it can loop.
 */
export class Escaped {
  readonly items: Loose[] = [];

  /** `fed` when it was you who burst it, and hard. Otherwise it only wants to be elsewhere. */
  add(m: LanternMind, fed: boolean): void {
    this.items.push({
      modelled: m.modelled,
      x: m.x, y: m.y + 0.6, vx: m.lean.at * -4, vy: fed ? 8 : -1, clock: m.clock, age: 0, beat: m.beat, fed,
      heading: 1.57, turn: m.id % 2 ? 1 : -1,
      dismay: 1, shy: 0, pride: 0, doze: 0, dread: fed ? 0 : 1, blink: 0, pat: 0, gazeX: 0, gazeY: 1
    });
  }
  clear(): void {
    this.items.length = 0;
  }

  update(dt: number, scrollSpeed: number): void {
    for (const f of this.items) {
      f.age += dt;
      f.clock += dt;
      f.beat += dt * 46;
      f.dismay = f.fed ? 1 - clamp01((f.age - 0.25) * 4) : 1;
      f.pride = f.fed ? clamp01((f.age - 0.7) * 2) * 0.8 : 0;
      // Tumbled; then a loop, for the joy of it; then up and out.
      const loop = f.fed && f.age > 0.45 && f.age < 1.45;
      const want = loop ? f.heading + f.turn * 6.283 * dt : f.heading + (1.57 + f.turn * 0.25 - f.heading % 6.283) * damp(3, dt);
      f.heading = want;
      const speed = f.age < 0.3 ? 4 : f.fed ? 9.5 : 13;
      const k = damp(9, dt);
      f.vx += (Math.cos(f.heading) * speed - f.vx) * k;
      f.vy += (Math.sin(f.heading) * speed - f.vy) * k;
      f.x += f.vx * dt;
      f.y += (f.vy - scrollSpeed * 0.4) * dt;
      f.gazeX = Math.cos(f.heading);
      f.gazeY = Math.sin(f.heading);
    }
    retain(this.items, (f) => f.y < 32 && f.y > -26 && f.age < 6);
  }

  draw(s: ShapeBatch): void {
    for (const f of this.items) {
      const k = 0.86;
      at.set(f.x, f.y + Math.sin(f.beat) * 0.05, f.vx * -0.05, 1);
      if (f.fed) s.glow(f.x, f.y - 0.1, 1.5, GOLD, 0.26 * (1 - clamp01(f.age / 4)));
      if (f.modelled) continue;
      drawWings(s, at, 0, 0.72, f.beat, 0.8, 0, 1);
      // There is not much of it, under the paper.
      for (let i = 3; i >= 0; i--) {
        at.ball(s, Math.sin(f.clock * 9 - i) * 0.04 * i - f.vx * 0.006 * i, -0.1 - i * 0.15, 0.2 - i * 0.034, BONE, 0.5, 0.2, f.fed ? 0.3 - i * 0.05 : 0.1);
      }
      drawGrubHead(s, at, 0, k, f);
    }
  }
}
