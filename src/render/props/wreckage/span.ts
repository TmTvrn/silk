import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Frame } from "../frame.ts";
import type { Spring } from "../spring.ts";
import { spring } from "../spring.ts";
import { EDGE, IRON, quirk } from "./ironwork.ts";

/** A stretch of something across the shaft, in the middle of being drawn. One is kept, and lent to each in turn. */
export class Span {
  readonly s: ShapeBatch;
  readonly at = new Frame();
  /** Half its length, and what tells it from the next one. */
  half = 0;
  id = 0;
  clock = 0;
  /** What is hanging from it: the heavy things, and the light ones. */
  heavy: Spring = spring();
  light: Spring = spring();
  sway = 1;

  constructor(s: ShapeBatch) {
    this.s = s;
  }

  /** Bars the whole length of it, `v` from its middle, with the light along the top. */
  bar(v: number, r: number, c: Rgb = IRON, edge = 0.55): void {
    this.at.limb(this.s, -this.half, v, this.half, v, r, r, c, 1, 0.35);
    this.at.line(this.s, -this.half, v + r * 0.66, this.half, v + r * 0.66, 0.026, 0.026, EDGE, edge);
  }
  /** Something every `step` or so. */
  along(step: number, each: (u: number, i: number) => void): void {
    const n = Math.max(1, Math.round((this.half * 2) / step));
    for (let i = 0; i < n; i++) each(-this.half + ((i + 0.5) * this.half * 2) / n, i);
  }
  /** How far over the `i`th thing hanging from it is, in radians. No two of them quite agree. */
  hang(i: number, light = false): number {
    const own = quirk(this.id, i + 100);
    const idle = Math.sin(this.clock * (0.9 + own * 0.7) + i * 2.1) * (light ? 0.09 : 0.045) * this.sway;
    return (light ? this.light : this.heavy).at * (0.75 + own * 0.5) + idle;
  }
}
