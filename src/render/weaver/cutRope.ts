/**
 * Her line, at the place where yours goes through it. Four strands: each that
 * goes curls back out of the way, up and down, and the rest take its share. The
 * last of them creaks. What she mends she binds round with white, and it holds.
 */
import { clamp, clamp01, ease, hash } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { CUT } from "../../sim/tuning.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { NIB, PALE } from "../palette.ts";

/** How high up the picture that is. It is the building's, and she is what moves. */
export const CUT_Y = 2.4;
/** How far above and below it the strands have come apart. */
const APART = 1.7;
/** Which of them goes first: from the outside in. */
const ORDER = [0, 3, 1, 2] as const;
export const HEMP: Rgb = [0.29, 0.262, 0.165];
const FRESH: Rgb = [0.5, 0.45, 0.34];
const PIECES = 7;

export class CutRope {
  /** Seconds since each strand went, or -1 while it holds. */
  private readonly gone = [-1, -1, -1, -1];
  private left: number = CUT.STRANDS;
  /** How often she has mended it, and seconds since the last. */
  private bindings = 0;
  private bound = 9;
  /** How far apart it has come, 0 to 1. */
  private open = 0;
  /** What it is made of: the puppet's is older than the drawing's. */
  private colour = HEMP;
  /** Where on the screen her line begins. */
  private base = 0;
  /** Where the strands come together again under it: lower than that there is her. */
  private foot = CUT_Y - APART;
  private t = 0;

  update(sim: Sim, dt: number): void {
    if (sim.phase !== "cut") {
      if (this.left < CUT.STRANDS || this.bindings > 0) this.clear();
      return;
    }
    this.t += dt;
    this.bound += dt;
    this.gone.forEach((g, i) => {
      if (g >= 0) this.gone[i] = g + dt;
    });
    const { left } = sim.cut;
    for (; this.left > left; this.left--) this.gone[ORDER[CUT.STRANDS - this.left] as number] = 0;
    for (; this.left < left; this.left++) {
      this.gone[ORDER[CUT.STRANDS - 1 - this.left] as number] = -1;
      this.bindings++;
      this.bound = 0;
    }
    this.open = Math.min(1, this.open + (this.left < CUT.STRANDS || this.bindings > 0 ? dt * 9 : 0));
  }
  private clear(): void {
    this.gone.fill(-1);
    this.left = CUT.STRANDS;
    this.bindings = this.open = 0;
  }

  /** How much of the whole rope there is, this far above her. Where there is none, there are strands. */
  readonly wear = (h: number): number => this.open === 0 ? 1 : 1 - this.open * (1 - ease((Math.abs(this.base + h - CUT_Y) - APART + 0.35) / 0.35));

  /** `rope` is where it is at any height above `tip`, where it leaves her. */
  draw(s: ShapeBatch, sim: Sim, tip: Point, rope: (h: number) => Point, colour: Rgb): void {
    this.colour = colour;
    this.base = tip.y;
    this.foot = clamp(tip.y + 0.1, CUT_Y - APART, CUT_Y - 0.6);
    if (sim.phase !== "cut" || sim.cut.left <= 0 || this.open === 0) return;
    const shift = tip.x - rope(0).x;
    const at = (y: number): number => rope(Math.max(0, y - tip.y)).x + shift;
    this.gone.forEach((age, i) => {
      for (const ink of [true, false]) {
        if (age < 0) this.drawStrand(s, i, at, ink);
        else for (const up of [-1, 1] as const) this.drawEnd(s, i, at(up > 0 ? CUT_Y + APART : this.foot), up, age, ink);
      }
    });
    for (let i = 0; i < Math.min(3, this.bindings); i++) this.drawBinding(s, at, i);
    if (this.left === 1) this.drawLast(s, at(CUT_Y));
  }

  /** One that holds. The fewer there are, the harder each is pulled. */
  private drawStrand(s: ShapeBatch, i: number, at: (y: number) => number, ink: boolean): void {
    const last = this.left === 1;
    const o = (i - 1.5 + 0.3 * hash(i * 3.7)) * (last ? 0.02 : 0.15);
    const r = 0.115 - 0.012 * (CUT.STRANDS - this.left) - (last ? 0.018 : 0);
    const hum = Math.sin(this.t * (last ? 71 : 43) + i) * (0.012 + 0.014 * (CUT.STRANDS - this.left));
    let [px, py] = [at(this.foot) + o * 0.6, this.foot];
    for (let k = 1; k <= PIECES; k++) {
      const u = k / PIECES;
      const y = this.foot + u * (CUT_Y + APART - this.foot);
      const belly = Math.sin(u * Math.PI);
      const x = at(y) + o * (0.5 + 1.9 * belly) + hum * belly;
      if (ink) s.line(px, py, x, y, r + 0.06, r + 0.06, NIB, 0.85);
      else s.cord(px, py, x, y, r, r, this.colour, 1, 0, y + i, 3, last ? 1.6 : 1);
      [px, py] = [x, y];
    }
  }

  /** One that has gone: back on itself like a shaving, and a while about it. */
  private drawEnd(s: ShapeBatch, i: number, x: number, up: -1 | 1, age: number, ink: boolean): void {
    const out = i < 1.5 ? -1 : 1;
    const odd = hash(i * 5.1 + up);
    const pieces = 4 + Math.round(odd * 3);
    const spring = 1 - Math.exp(-age * 5) * Math.cos(age * 17);
    const curl = (0.2 + 0.26 * hash(odd * 9.7)) * spring;
    const step = 0.27;
    let a = up > 0 ? Math.PI : 0;
    let [px, py] = [x + (i - 1.5) * 0.08, up > 0 ? CUT_Y + APART : this.foot];
    for (let k = 1; k <= pieces; k++) {
      a += out * up * -1 * curl * (0.35 + k * 0.2) + 0.02 * Math.sin(this.t * 3 + i + k);
      const [qx, qy] = [px + Math.sin(a) * step, py + Math.cos(a) * step];
      const r = 0.1 * (1 - (k / pieces) * 0.45);
      if (ink) s.line(px, py, qx, qy, r + 0.055, r + 0.05, NIB, 0.85);
      else s.cord(px, py, qx, qy, r, r * 0.94, this.colour, 1, 0, k * step, 3, 1.8);
      [px, py] = [qx, qy];
    }
    if (ink) return;
    for (const f of [-0.7, -0.2, 0.25, 0.6]) s.cord(px, py, px + Math.sin(a + f) * 0.3, py + Math.cos(a + f) * 0.3, 0.03, 0.008, FRESH, 1, 0, 0, 7, 1.2);
  }

  /** Six turns of clean thread, pulled tight, and a bow. She has her standards. */
  private drawBinding(s: ShapeBatch, at: (y: number) => number, n: number): void {
    const y = CUT_Y + ([0.75, -0.8, 0] as const)[n as 0 | 1 | 2];
    const fresh = n === Math.min(3, this.bindings) - 1;
    const k = fresh ? ease(this.bound * 3) : 1;
    const wide = 0.34 + (fresh ? 0.25 * Math.exp(-this.bound * 5) : 0);
    const x = at(y);
    for (let i = 0; i < 6 * k; i++) {
      const v = y - 0.3 + i * 0.12;
      s.line(x - wide, v - 0.05, x + wide, v + 0.05, 0.095, 0.09, NIB, 0.9);
      s.cord(x - wide, v - 0.05, x + wide, v + 0.05, 0.066, 0.062, PALE, 1, 0.1, i, 6);
    }
    for (const o of [-1, 1]) {
      s.cord(x + wide, y, x + wide + 0.3, y + o * 0.2 * k, 0.04, 0.036, PALE, k, 0.1, 0, 7);
      s.cord(x + wide + 0.3, y + o * 0.2 * k, x + wide + 0.42, y + o * 0.2 - 0.3, 0.036, 0.014, PALE, k, 0.1, 0.4, 7);
    }
    if (fresh) s.glow(x, y, 1.6, PALE, 0.5 * (1 - clamp01(this.bound * 1.4)));
  }

  /** All that there is between her and the cellar. Hairs of it are standing up. */
  private drawLast(s: ShapeBatch, x: number): void {
    const { t } = this;
    s.glow(x, CUT_Y, 1.3, PALE, 0.16 + 0.1 * Math.sin(t * 7));
    for (let i = 0; i < 7; i++) {
      const y = CUT_Y - 1 + i * 0.33;
      const o = i % 2 ? 1 : -1;
      const long = 0.26 + 0.12 * Math.sin(t * 11 + i * 2.3);
      s.cord(x, y, x + o * long, y + 0.2 * Math.sin(i * 3.1), 0.022, 0.006, FRESH, 1, 0, 0, 7, 1.4);
    }
  }
}
