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
import { drawAttendant, drawCage } from "./cage.ts";
import { deckBarbs } from "./deck.ts";
import { EDGE, IRON, WALL, drawBarb, drawEmber } from "./ironwork.ts";
import type { Weight } from "./pinned.ts";
import { UNDERSIDE, drawPinned, drawPress } from "./pinned.ts";
import { drawShutters, drawSwelter } from "./shutters.ts";

const ROOF = 8;
/** Drawn, she does not stand as tall under it. */
const LOWER = UNDERSIDE + 1.1;
/** How far over her it is when its cable goes. */
const FROM = 7;
/** The light in the lift, and in the dumbwaiter. */
const WARM: Rgb = [1, 0.74, 0.46];
const HOT: Rgb = [1, 0.42, 0.13];
export const GEAR = 0.86;
export const TEETH = 10;
/** How far it climbs for one tooth. */
export const PITCH = (GEAR * 6.2832) / TEETH;

/** How it stands at this moment. */
export interface Stance {
  /** Its roof, and the bottom of the picture. */
  y: number;
  low: number;
  /** Whether it is the lift itself. */
  real: boolean;
  lean: number;
  swing: number;
  lever: number;
  clock: number;
  rattle: number;
  /** How many teeth it has climbed, a push at a time; how far the last has slipped past; and how the pawl has nodded. */
  step: number;
  slip: number;
  nod: number;
}

export class LiftLife {
  /** There is a real one for the next time it comes. */
  modelled = false;
  /** Told how far the shaft is from where the game has it, just before the picture is taken. */
  follow: (lag: number) => void = () => undefined;
  /** Whether the one who worked it has come. Until then he is drawn. */
  manned = false;
  /** The one that is coming now, and whether that one is real. */
  private coming: Lift | null = null;
  private solid = false;
  private readonly now: Senses;
  /** How far it has climbed, which is what turns the gears. */
  private climbed = 0;
  private clock = 0;
  private rattle = 0;
  private slipping = 0;
  /** How far over her it still is, and how fast that is going. */
  private over = FROM;
  private falls = 0;
  /** How hot it is inside. It breathes. */
  private heat = 0.7;
  private readonly lean = new Spring();
  /** And how far down on one side, when she has lost her footing there. */
  private readonly tips = new Spring();
  private readonly heave = new Spring();
  private readonly lamp = new Spring();
  /** How far over the lever is. He does it in his sleep. */
  private readonly lever = Spring.from(1);

  constructor(now: Senses) {
    this.now = now;
  }
  clear(): void {
    this.climbed = this.clock = this.rattle = this.slipping = this.falls = 0;
    this.over = FROM;
    for (const p of [this.lean, this.tips, this.heave, this.lamp, this.lever]) p.at = p.speed = 0;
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
    this.comeDown(dt);
    this.slipping += (this.now.heaving - this.slipping) * damp(9, dt);
    this.heave.speed -= jolt * 2;
    this.lamp.speed += jolt * 3;
    // Hurt, it sits down on its own springs and gets its breath.
    this.lean.to(0, dt, 9.49, 0.343);
    this.tips.to(-1.7 * this.now.tipped, dt, 11, 0.5);
    this.heave.to(n.stallTime > 0 ? -0.16 : 0, dt, 11, 0.411);
    this.lamp.to(0, dt, 3, 0.125);
    // It stops, the lever drops, and a moment before it goes on again he has put it back.
    this.lever.to(n.stallTime > 0.45 ? 0 : 1, dt, 7.75, 0.581);
    const breath = 0.5 + 0.5 * Math.sin(this.clock * (n.stallTime > 0 ? 7 : 1.9));
    this.heat += (0.55 + 0.45 * breath + 0.3 * Math.min(1, n.stallTime) - this.heat) * damp(8, dt);
  }

  /** Coming down: another notch of it, all at once, on one side and then the other. */
  notch(left: number): void {
    this.lean.speed += left % 2 ? 1.9 : -1.9;
    this.lamp.speed += left % 2 ? 2.4 : -2.4;
    this.rattle = 1;
  }
  /** The first of it: from out of the picture, and on to her. */
  private comeDown(dt: number): void {
    if (!this.now.pinned) this.over = FROM;
    else if (this.over > 0) {
      this.falls += 90 * dt;
      this.over = Math.max(0, this.over - this.falls * dt);
      if (this.over > 0) return;
      this.now.shake(1);
      this.notch(0);
    } else this.falls = 0;
  }
  /** On her back, where she has it. */
  private weight(n: Lift): Weight {
    const shudder = this.slipping * this.now.sway;
    return {
      y: n.y - (this.solid ? UNDERSIDE : LOWER) + this.over + clamp(this.heave.at, -0.3, 0.3) + 0.06 * shudder * Math.sin(this.clock * 37),
      lean: clamp(this.lean.at, -0.4, 0.4) + clamp(this.tips.at, -2, 2) + 0.12 * shudder * Math.sin(this.clock * 6.6) + 0.05 * shudder * Math.sin(this.clock * 41),
      swing: clamp(this.lamp.at, -0.9, 0.9) + 0.06 * Math.sin(this.clock * 1.1), slipping: this.slipping, t: this.clock
    };
  }

  /** It is real or drawn from the moment it comes, and does not change on the way. */
  private meet(n: Lift): void {
    if (n === this.coming) return;
    this.coming = n;
    this.solid = this.modelled;
  }
  private stance(n: Lift, view: View): Stance {
    const k = this.climbed / PITCH;
    const push = ease((k - Math.floor(k)) * 1.7);
    return {
      y: n.y + clamp(this.heave.at, -0.2, 0.2) + Math.sin(this.clock * 47) * 0.03 * this.rattle * this.now.sway,
      low: view.low, real: this.now.floor === ROOF, lean: clamp(this.lean.at, -0.09, 0.09), swing: clamp(this.lamp.at, -0.5, 0.5), lever: this.lever.at,
      clock: this.clock, rattle: this.rattle * this.now.sway, step: Math.floor(k) + push, slip: wrap(this.climbed, PITCH), nod: (1 - push) * 0.12
    };
  }
  /** Has it put together, if it shows and is real: coming up, or lying on her. */
  pose(n: Lift, view: View, to: (stance: Stance) => void, rest: (w: Weight) => void): void {
    this.meet(n);
    if (this.now.pinned) {
      if (this.solid) rest(this.weight(n));
      return;
    }
    const stance = this.stance(n, view);
    if (this.solid && stance.y > view.low - 1.6) to(stance);
  }
  unmodel(): void {
    this.modelled = this.solid = this.manned = false;
    this.follow = () => undefined;
  }

  /** Its light comes up the shaft well before it does. */
  draw(s: ShapeBatch, n: Lift, view: View): void {
    this.meet(n);
    this.follow(s.offsetY);
    if (this.now.pinned) {
      if (!this.solid) drawPinned(s, this.weight(n), view.high);
      return;
    }
    const stance = this.stance(n, view);
    const { lean, real, swing, y } = stance;
    const glow = real ? WARM : HOT;
    const { heat } = this;
    s.glow(0, y + 1.5, 12, glow, real ? 0.04 + 0.03 * heat : 0.1 + 0.07 * heat);
    for (const d of [-1, 1]) s.glowLine(d * 9.3, y - 1, d * 9.3, y + 7, 1.3, 0.3, glow, 0.14 + 0.12 * heat);
    if (y < view.low - 1.6) return;

    if (this.solid) {
      for (const d of [-1, 1]) s.shade(d * (WALL - GEAR - 0.22), y - 2.1, 1.5, 0.5);
      s.glowLine(-9, y - 0.2, 9, y - 0.2, 0.9, 0.9, RED, 0.1);
      if (!real) return;
      s.shade(0, y - 4, 9, 0.6);
      s.glow(0, y - 5, 8, glow, 0.32);
      if (!this.manned) drawAttendant(s, 2.6, y - 8.9, swing, this.lever.at, this.clock);
      return;
    }
    if (real) drawCage(s, y, glow, swing, this.lever.at, this.clock, view.low);
    else drawShutters(s, y, glow, heat, this.clock, view.low);
    this.drawRacks(s, y);
    this.drawDeck(s, y, lean, real);
    this.drawGears(s, stance);
    drawStall(s, n, y);
  }

  /** What shines on it, once it is in the picture. */
  drawOver(s: ShapeBatch, n: Lift, view: View): void {
    if (this.now.pinned) {
      drawPress(s, this.weight(n));
      return;
    }
    if (!this.solid) return;
    const { lean, low, real, swing, y } = this.stance(n, view);
    if (y < low - 1.6) return;
    if (real) s.glow(Math.sin(swing) * 1.83, y - 1.5 - Math.cos(swing) * 1.83, 2.6, WARM, 0.55);
    else drawSwelter(s, y, HOT, this.heat, this.clock, low);
    deckBarbs(y, lean, real, (x, foot, a, len, hook, knife) => {
      if (knife) heatKnife(s, x, foot, a);
      else drawEmber(s, x, foot, a, len, 0.5, hook);
    });
    drawStall(s, n, y);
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

  /** It goes a tooth at a time: a push, and a rest on the pawl. */
  private drawGears(s: ShapeBatch, { nod, step, y }: Stance): void {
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
    deckBarbs(y, lean, real, (x, foot, a, len, hook, knife) => {
      if (knife) drawKnife(s, x, foot, a);
      else drawBarb(s, x, foot, a, len, 0.5, hook);
    });
  }
}

/** It has hit you, and is getting its breath. */
function drawStall(s: ShapeBatch, n: Lift, y: number): void {
  if (n.stallTime > 0) s.glowLine(-9, y, 9, y, 1.4, 1.4, mix3(RED, PALE, 0.2), 0.12 * Math.min(1, n.stallTime));
}

/** Out of the kitchen drawer, point up. */
function drawKnife(s: ShapeBatch, x: number, y: number, a: number): void {
  const c = Math.cos(a);
  const n = Math.sin(a);
  s.limb(x, y, x + c * 0.36, y + n * 0.36, 0.1, 0.085, [0.05, 0.03, 0.024], 1.1, 0.4);
  s.limb(x + c * 0.38, y + n * 0.38, x + c * 1.12, y + n * 1.12, 0.12, 0.012, [0.17, 0.17, 0.19], 1.4, 1.6);
  s.line(x + c * 0.42 - n * 0.06, y + n * 0.42 + c * 0.06, x + c * 1.08, y + n * 1.08, 0.016, 0.012, EDGE, 1);
  heatKnife(s, x, y, a);
}
function heatKnife(s: ShapeBatch, x: number, y: number, a: number): void {
  const c = Math.cos(a);
  const n = Math.sin(a);
  s.limb(x + c * 0.88, y + n * 0.88, x + c * 1.14, y + n * 1.14, 0.045, 0.016, RED, 0, 0, 0.9);
  s.glow(x + c * 1.14, y + n * 1.14, 0.28, RED, 0.46);
}
