/**
 * What comes up the shaft after you: a dumbwaiter on most floors, and on the
 * last the lift itself. It is old and patient and it has done this every day.
 */
import { clamp, damp, ease, wrap } from "../../../shared/math.ts";
import { Spring } from "../../../shared/spring.ts";
import type { Lift } from "../../../sim/types.ts";
import type { Rgb } from "../../engine/colour.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { PALE, RED } from "../../palette.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import { drawCage } from "./cage.ts";
import { EDGE, IRON, WALL, drawBarb, quirk } from "./ironwork.ts";
import { drawShutters } from "./shutters.ts";

const ROOF = 7;
const GEAR = 0.86;
const TEETH = 10;
/** How far it climbs for one tooth. */
const PITCH = (GEAR * 6.2832) / TEETH;

export class LiftLife {
  private readonly now: Senses;
  /** How far it has climbed, which is what turns the gears. */
  private climbed = 0;
  private clock = 0;
  private rattle = 0;
  /** How hot it is inside. It breathes. */
  private heat = 0.7;
  private readonly lean = new Spring();
  private readonly heave = new Spring();
  private readonly lamp = new Spring();
  /** How far over the lever is. He does it in his sleep. */
  private readonly lever = Spring.from(1);

  constructor(now: Senses) {
    this.now = now;
  }
  clear(): void {
    this.climbed = this.clock = this.rattle = 0;
    for (const p of [this.lean, this.heave, this.lamp, this.lever]) p.at = p.speed = 0;
  }

  update(n: Lift | null): void {
    const { dt, jolt, sway } = this.now;
    if (!n || dt <= 0) return;
    const was = Math.floor(this.climbed / PITCH);
    this.clock += dt;
    this.climbed += n.speed * dt;
    this.rattle += (Math.min(1, Math.abs(n.speed) / 6) - this.rattle) * damp(6, dt);
    // Every tooth is a small effort, and it takes them on alternate sides.
    const tooth = Math.floor(this.climbed / PITCH);
    if (tooth !== was) {
      const o = tooth % 2 ? 1 : -1;
      this.lean.speed += o * 0.5 * sway;
      this.heave.speed += 0.5 * sway;
      this.lamp.speed += o * 0.7;
    }
    this.heave.speed -= jolt * 2;
    this.lamp.speed += jolt * 3;
    // Hurt, it sits down on its own springs and gets its breath.
    this.lean.to(0, dt, 9.49, 0.343);
    this.heave.to(n.stallTime > 0 ? -0.16 : 0, dt, 11, 0.411);
    this.lamp.to(0, dt, 3, 0.125);
    // It stops, the lever drops, and a moment before it goes on again he has put it back.
    this.lever.to(n.stallTime > 0.45 ? 0 : 1, dt, 7.75, 0.581);
    const breath = 0.5 + 0.5 * Math.sin(this.clock * (n.stallTime > 0 ? 7 : 1.9));
    this.heat += (0.55 + 0.45 * breath + 0.3 * Math.min(1, n.stallTime) - this.heat) * damp(8, dt);
  }

  /** Its light comes up the shaft well before it does. */
  draw(s: ShapeBatch, n: Lift, view: View): void {
    const real = this.now.floor === ROOF;
    const glow: Rgb = real ? [1, 0.74, 0.46] : [1, 0.42, 0.13];
    const { heat, rattle } = this;
    const y = n.y + clamp(this.heave.at, -0.2, 0.2) + Math.sin(this.clock * 47) * 0.03 * rattle * this.now.sway;
    s.glow(0, y + 1.5, 12, glow, real ? 0.04 + 0.03 * heat : 0.1 + 0.07 * heat);
    for (const d of [-1, 1]) s.glowLine(d * 9.3, y - 1, d * 9.3, y + 7, 1.3, 0.3, glow, 0.14 + 0.12 * heat);
    if (y < view.low - 1.6) return;

    if (real) drawCage(s, y, glow, clamp(this.lamp.at, -0.5, 0.5), this.lever.at, this.clock, view.low);
    else drawShutters(s, y, glow, heat, this.clock, view.low);
    this.drawRacks(s, y);
    const lean = clamp(this.lean.at, -0.09, 0.09);
    this.drawDeck(s, y, lean, real);
    this.drawGears(s, y);
    if (n.stallTime > 0) s.glowLine(-9, y, 9, y, 1.4, 1.4, mix3(RED, PALE, 0.2), 0.12 * Math.min(1, n.stallTime));
  }

  /** Teeth up both walls, which it climbs by. They are the shaft's, so they go down past it. */
  private drawRacks(s: ShapeBatch, y: number): void {
    for (const d of [-1, 1]) {
      s.limb(d * 9.45, y - 0.7, d * 9.45, y - 11, 0.4, 0.4, IRON, 1, 0.4);
      s.limb(d * (WALL + 0.05), y - 4.5, d * (WALL + 0.05), y + 2.6, 0.14, 0.14, IRON, 0.8, 0.3);
      for (let i = 0; i < 12; i++) {
        const v = y - 4 + i * PITCH - wrap(this.climbed, PITCH);
        s.limb(d * (WALL + 0.05), v, d * (WALL - 0.24), v, 0.13, 0.07, IRON, 1.3, 0.6);
      }
    }
  }

  private drawGears(s: ShapeBatch, y: number): void {
    // It goes a tooth at a time: a push, and a rest on the pawl.
    const k = this.climbed / PITCH;
    const step = Math.floor(k) + ease((k - Math.floor(k)) * 1.7);
    for (const d of [-1, 1]) {
      const x = d * (WALL - GEAR - 0.22);
      const gy = y - 2.1;
      const a = -d * step * (6.2832 / TEETH);
      s.shade(x, gy, 1.5, 0.5);
      for (let i = 0; i < TEETH; i++) {
        const c = Math.cos(a + (i * 6.2832) / TEETH);
        const e = Math.sin(a + (i * 6.2832) / TEETH);
        s.limb(x + c * GEAR * 0.8, gy + e * GEAR * 0.8, x + c * GEAR * 1.16, gy + e * GEAR * 1.16, 0.15, 0.08, IRON, 1.3, 0.6);
      }
      s.ball(x, gy, GEAR * 0.94, IRON, 1.2, 0.5);
      s.ball(x, gy, GEAR * 0.72, [0.018, 0.017, 0.022], 0.1, 0);
      for (let i = 0; i < 5; i++) {
        const c = Math.cos(a + i * 1.2566);
        const e = Math.sin(a + i * 1.2566);
        s.limb(x, gy, x + c * GEAR * 0.78, gy + e * GEAR * 0.78, 0.09, 0.11, IRON, 1.3, 0.6);
      }
      s.ball(x, gy, 0.24, [0.1, 0.095, 0.105], 1.1, 1);
      // The pawl, that lets it rest and not go back.
      const nod = (1 - ease((k - Math.floor(k)) * 1.7)) * 0.12;
      s.limb(x - d * 1.25, gy + 0.62, x - d * (0.72 - nod), gy + 0.78 + nod, 0.1, 0.05, IRON, 1.4, 0.8);
      s.ball(x - d * 1.25, gy + 0.62, 0.12, EDGE, 0.8, 1);
    }
  }

  /** Its roof, and nothing about that is for standing on. */
  private drawDeck(s: ShapeBatch, y: number, lean: number, real: boolean): void {
    s.limb(-9.3, y - 0.85 - lean, 9.3, y - 0.85 + lean, 0.46, 0.46, IRON, 1.1, 0.5);
    s.line(-9.3, y - 0.52 - lean, 9.3, y - 0.52 + lean, 0.035, 0.035, EDGE, 0.7);
    for (let i = 0; i < 12; i++) s.ball(-8.6 + i * 1.564, y - 0.9 + lean * (i / 5.5 - 1), 0.08, IRON, 1.3, 1);
    s.glowLine(-9, y - 0.2, 9, y - 0.2, 0.9, 0.9, RED, 0.1);
    for (let i = 0; i < 27; i++) {
      const x = -9.2 + i * 0.708;
      const a = 1.5708 + (quirk(7, i) - 0.5) * 1.3;
      const foot = y - 0.55 + lean * (i / 13 - 1);
      if (!real && i % 3 === 0) drawKnife(s, x, foot, a);
      else drawBarb(s, x, foot, a, 0.72 + quirk(8, i) * 0.55, 0.5, (quirk(9, i) - 0.5) * 0.9);
    }
  }
}

/** Out of the kitchen drawer, point up. */
function drawKnife(s: ShapeBatch, x: number, y: number, a: number): void {
  const c = Math.cos(a);
  const n = Math.sin(a);
  s.limb(x, y, x + c * 0.36, y + n * 0.36, 0.1, 0.085, [0.05, 0.03, 0.024], 1.1, 0.4);
  s.limb(x + c * 0.38, y + n * 0.38, x + c * 1.12, y + n * 1.12, 0.12, 0.012, [0.17, 0.17, 0.19], 1.4, 1.6);
  s.line(x + c * 0.42 - n * 0.06, y + n * 0.42 + c * 0.06, x + c * 1.08, y + n * 1.08, 0.016, 0.012, EDGE, 1);
  s.limb(x + c * 0.88, y + n * 0.88, x + c * 1.14, y + n * 1.14, 0.045, 0.016, RED, 0, 0, 0.9);
  s.glow(x + c * 1.14, y + n * 1.14, 0.28, RED, 0.46);
}
