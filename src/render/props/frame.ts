import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";

/**
 * Somewhere to draw a body from: where its middle is, which way it is turned
 * and how it is squashed. `u` is to its right, `v` is up. One is kept and moved
 * about rather than made afresh, since there are a great many bodies. A width
 * below zero turns it to face the other way.
 */
export class Frame {
  x = 0;
  y = 0;
  /** Which way it is turned. */
  angle = 0;
  private cos = 1;
  private sin = 0;
  private wide = 1;
  private tall = 1;

  set(x: number, y: number, angle: number, wide = 1, tall = wide): this {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.cos = Math.cos(angle);
    this.sin = Math.sin(angle);
    this.wide = wide;
    this.tall = tall;
    return this;
  }
  X(u: number, v: number): number {
    return this.x + u * this.wide * this.cos - v * this.tall * this.sin;
  }
  Y(u: number, v: number): number {
    return this.y + u * this.wide * this.sin + v * this.tall * this.cos;
  }
  /** Which way something in the shaft lies, seen from in here. */
  inwardX(dx: number, dy: number): number {
    return dx * this.cos + dy * this.sin;
  }
  inwardY(dx: number, dy: number): number {
    return dy * this.cos - dx * this.sin;
  }

  limb(s: ShapeBatch, u0: number, v0: number, u1: number, v1: number, r0: number, r1: number, c: Rgb, rim = 0.8, gloss = 0.2, self = 0, alpha = 1): void {
    s.limb(this.X(u0, v0), this.Y(u0, v0), this.X(u1, v1), this.Y(u1, v1), r0, r1, c, rim, gloss, self, alpha);
  }
  ball(s: ShapeBatch, u: number, v: number, r: number, c: Rgb, rim = 0.8, gloss = 0.2, self = 0, alpha = 1): void {
    s.ball(this.X(u, v), this.Y(u, v), r, c, rim, gloss, self, alpha);
  }
  line(s: ShapeBatch, u0: number, v0: number, u1: number, v1: number, r0: number, r1: number, c: Rgb, a: number, add = 0, fade = 1): void {
    s.line(this.X(u0, v0), this.Y(u0, v0), this.X(u1, v1), this.Y(u1, v1), r0, r1, c, a, add, fade);
  }
}
