/**
 * The day comes up, and there is nowhere in it for you but under her. It is all
 * one pale gold, and it goes straight down; and straight down from her, as wide
 * as the game has it and no wider, goes what is left of the night.
 */
import { clamp01, damp, hash, wrap } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA } from "../../sim/tuning.ts";
import { isLast, kin, shadeHalf, sunBears } from "../../sim/weaver/last.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { SUNLIT, drawMoth } from "../props/moth.ts";
import type { View } from "../props/view.ts";

const DAY: Rgb = [1, 0.76, 0.4];
const WHITE: Rgb = [1, 0.95, 0.8];
const NIGHT: Rgb = [0.022, 0.03, 0.062];
/** How soft the edge of it is: steps out from the middle of the edge, and how far each is from the next. */
const STEPS = 7;
const STEP = 0.08;
/** Those who come between you and it: how many there is room for in each row, and how far over you that is. */
const ROWS = [{ from: 0, many: 5, far: 2.5 }, { from: 5, many: 6, far: 4 }] as const;

/** How near you are to being burnt, 0 to 1. */
export const singed = (sim: Sim): number => isLast(sim) && sim.plan.last === "shade" ? clamp01(sim.last.sun / sunBears(sim)) : 0;

export class Daylight {
  private there = 0;
  private half = 0;
  /** How much of a crowd they are at this moment. */
  private wings = 0;
  private t = 0;

  update(sim: Sim, dt: number): void {
    this.t += dt;
    const on = isLast(sim) && sim.plan.last === "shade";
    this.there += ((on ? 1 : 0) - this.there) * damp(on ? 5 : 3, dt);
    if (!on) return;
    const half = shadeHalf(sim);
    this.half = this.half === 0 ? half : this.half + (half - this.half) * damp(8, dt);
    this.wings += ((sim.last.sun > 0.02 ? 1 : 0) - this.wings) * damp(sim.last.sun > 0.02 ? 9 : 3, dt);
  }

  /** On the walls, behind everybody. */
  draw(s: ShapeBatch, { weaver: w }: Sim, { high, low }: View): void {
    const { t, there } = this;
    if (there < 0.01) return;
    s.ribbon(0, high, 0, low, 17, 17, DAY, 0.27 * there, 0.18 * there);
    for (let i = 0; i < 7; i++) {
      // Between the girders. They cross over one another very slowly.
      const x = wrap(i * 3.4 + t * (0.1 + 0.05 * hash(i)), 24) - 12;
      s.ribbon(x + 0.5, high, x, low, 0.7 + hash(i * 3) * 1.1, 1 + hash(i * 3) * 1.4, WHITE, 0.13 * there, 0.03 * there);
    }
    this.drawNight(s, w.x, w.y, low);
    for (let i = 0; i < 26; i++) this.drawMote(s, i, w.x, high, low);
  }

  private drawNight(s: ShapeBatch, x: number, y: number, low: number): void {
    const { half, there } = this;
    // One on another, each a little wider, and the edge is in the middle of them.
    for (let i = 0; i < STEPS; i++) {
      const r = half + (i - (STEPS - 1) / 2) * STEP;
      s.line(x, y + 0.6, x, low - 8, r, r, NIGHT, 0.26 * there);
    }
    for (const o of [-1, 1]) {
      // The line is where the game has it: a hair outside that, and you burn. Level with her there is not one yet.
      const edge = x + o * (half + 0.1);
      for (const [r, colour, k] of [[0.62, DAY, 0.3], [0.1, WHITE, 0.62]] as const) {
        s.ribbon(edge, y + 1, edge, y - 4, r, r, colour, 0, k * there);
        s.ribbon(edge, y - 4, edge, low, r, r, colour, k * there, k * there);
      }
    }
  }

  /** Gold in the light, and in the dark nothing at all. */
  private drawMote(s: ShapeBatch, i: number, herX: number, high: number, low: number): void {
    const tall = high - low;
    const x = (hash(i * 5.3) * 2 - 1) * ARENA.HALF_WIDTH + 0.5 * Math.sin(this.t * 0.5 + i);
    const y = high - wrap(hash(i * 9.1) * tall + this.t * (0.35 + 0.5 * hash(i)), tall);
    const lit = clamp01((Math.abs(x - herX) - this.half) * 1.6);
    if (lit > 0) s.glow(x, y, 0.1 + 0.12 * hash(i * 2.2), WHITE, 0.75 * lit * this.there * (0.6 + 0.4 * Math.sin(this.t * 1.7 + i * 2)));
  }

  /** What it does to you; and everybody you have let out so far, with their wings open, in the way of it. */
  drawOver(s: ShapeBatch, sim: Sim): void {
    const { larva: l } = sim;
    const k = singed(sim);
    if (this.there < 0.01) return;
    if (k > 0.02) {
      s.glow(l.x, l.y - 0.4, 1.3 + 0.6 * k, DAY, 0.1 + 0.16 * k);
    }
    if (this.wings < 0.03) return;
    for (const { far, from, many } of ROWS) {
      const n = Math.min(many, kin(sim) - from);
      for (let i = 0; i < n; i++) {
        const a = n === 1 ? 0 : ((i / (n - 1)) * 2 - 1) * Math.min(1.15, n * 0.3);
        const d = far + (1 - this.wings) * 2.6;
        const flap = this.t * (13 + 3 * hash(i + from)) + i * 2;
        drawMoth(s, l.x + Math.sin(a) * d, l.y + Math.cos(a) * d + 0.06 * Math.sin(flap * 0.5), 0.36, 0.95, 0.5 * Math.sin(flap), this.wings, -a * 0.5, SUNLIT);
      }
    }
  }
}
