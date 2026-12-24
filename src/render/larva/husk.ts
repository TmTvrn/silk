/** The old skin, once you are out of it: empty, papery, still ringed where you were. */
import { damp, distance, ease } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Pose } from "./anatomy.ts";
import { CREASE, DROPS, OPENS, RADII, SEGMENTS } from "./anatomy.ts";

const PAPER: Rgb = [0.6, 0.5, 0.4];

export class Husk {
  readonly points: Point[];
  readonly fat: number;
  private vx = 0;
  private vy = 0;
  private spin = 0;
  private age = 0;

  /** It keeps the shape you had. */
  constructor(pose: Pose) {
    this.points = pose.segments.map(({ x, y }) => ({ x, y }));
    this.fat = pose.skin.fat;
  }

  /** `shed` is how far through the moult you are. Returns false once it is out of sight. */
  step(shed: number, body: readonly Point[], dt: number): boolean {
    this.age += dt;
    if (shed < DROPS) this.slideOff((shed - OPENS) / (DROPS - OPENS), body, dt);
    else this.fall(dt);
    return shed < DROPS || (this.points[3] as Point).y >= -22;
  }

  /** Back off you, toward the tail, in three pushes. */
  private slideOff(k: number, body: readonly Point[], dt: number): void {
    const slide = 1.75 * ease(k) + 0.16 * Math.sin(k * Math.PI * 6) * k;
    const a = body[1] as Point;
    const b = body[SEGMENTS - 2] as Point;
    const d = distance(b.x - a.x, b.y - a.y) || 1;
    const ux = (b.x - a.x) / d;
    const uy = (b.y - a.y) / d;
    const gap = 0.24;
    const e = damp(24, dt);
    this.points.forEach((p, i) => {
      const s = i * gap + slide;
      p.x += (a.x + ux * (s - 0.25) - p.x) * e;
      p.y += (a.y + uy * (s - 0.25) - p.y) * e;
    });
    this.vx = -0.9;
    this.vy = 0.4;
    this.spin = 1.1;
  }

  /** Then it is just something that is falling, and there is nothing in it. */
  private fall(dt: number): void {
    this.vy += -13 * dt;
    this.vy *= Math.exp(-1.5 * dt);
    const { x: ox, y: oy } = this.points[3] as Point;
    const cos = Math.cos(this.spin * dt);
    const sin = Math.sin(this.spin * dt);
    const sway = this.vx + Math.sin(this.age * 5) * 1.4;
    for (const p of this.points) {
      const dx = p.x - ox;
      const dy = p.y - oy;
      p.x = ox + dx * cos - dy * sin + sway * dt;
      p.y = oy + dx * sin + dy * cos + this.vy * dt;
    }
  }

  /** How much of it is left, 0 to 1: it is lost to sight before it lands. */
  left(shed: number): number {
    return shed < DROPS ? 1 : Math.max(0, 1 - Math.max(0, this.age - 2.2) * 0.65);
  }

  draw(s: ShapeBatch, shed: number): void {
    const a = 0.62 * this.left(shed);
    for (let i = SEGMENTS - 1; i >= 1; i--) {
      const p = this.points[i] as Point;
      const q = this.points[i - 1] as Point;
      const r = (RADII[i] as number) * this.fat * 1.1;
      s.limb(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2, r, r * 0.94, PAPER, 1.3, 0.25, 0.1, a);
    }
    for (let i = 1; i < SEGMENTS - 1; i++) {
      const p = this.points[i] as Point;
      const q = this.points[i + 1] as Point;
      const d = distance(q.x - p.x, q.y - p.y) || 1;
      const nx = -(q.y - p.y) / d;
      const ny = (q.x - p.x) / d;
      const r = (RADII[i] as number) * this.fat;
      s.line(p.x - nx * r, p.y - ny * r, p.x + nx * r, p.y + ny * r, 0.024, 0.024, CREASE, a * 0.9);
      const w = 0.13 * Math.sin((i / (SEGMENTS - 1)) * Math.PI) + 0.02;
      s.line(p.x, p.y, q.x, q.y, w, w, [0.1, 0.07, 0.055], a);
    }
  }
}
