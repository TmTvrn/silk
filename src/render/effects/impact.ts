import { lerp } from "../../shared/math.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE } from "../palette.ts";

/** How long, how big, how many blades and how many snapped loops: for one stitch torn, two, and three or more. */
const GRADES = [
  { lasts: 0.2, size: 0.55, blades: 4, arcs: 0 },
  { lasts: 0.27, size: 0.85, blades: 7, arcs: 1 },
  { lasts: 0.36, size: 1.2, blades: 10, arcs: 2 }
] as const;
/** Round the blow, in radians from the way it was going, and how long each is: most of it goes on through. */
const BLADES = [
  [0, 3.1], [0.42, 1.7], [-0.36, 2.1], [0.95, 1.05], [-1.05, 1.25], [1.75, 0.8], [-1.6, 0.7], [Math.PI, 2.3], [2.72, 1.2], [-2.8, 1.0]
] as const;

/** The blow itself: a few hard blades of light and one ring that opens the way you were going, gone in a blink. */
export class Impact {
  private x = 0;
  private y = 0;
  private angle = 0;
  private grade: (typeof GRADES)[number] = GRADES[0];
  private age = Infinity;

  strike(x: number, y: number, stitches: number, angle: number): void {
    this.x = x;
    this.y = y;
    this.grade = GRADES[Math.min(3, Math.max(1, stitches)) - 1] as (typeof GRADES)[number];
    this.angle = angle;
    this.age = 0;
  }
  clear(): void {
    this.age = Infinity;
  }
  update(dt: number): void {
    this.age += dt;
  }

  draw(s: ShapeBatch): void {
    const { x, y, angle } = this;
    const { lasts, size: power, blades, arcs } = this.grade;
    const u = this.age / lasts;
    if (u >= 1) return;
    // Nearly all the way there at once, and then a long time arriving.
    const out = 1 - (1 - u) ** 4;
    const left = (1 - u) ** 2;
    BLADES.slice(0, blades).forEach(([turn, length], i) => {
      const a = angle + turn;
      const c = Math.cos(a);
      const n = Math.sin(a);
      const from = (0.35 + out * 1.9) * power;
      const to = from + length * (0.5 + 1.1 * out) * power * (1 - u * 0.5);
      const colour = i % 3 ? PALE : mix3(PALE, GOLD, 0.45);
      s.ribbon(x + c * from, y + n * from, x + c * to, y + n * to, 0.13 * power * left, 0.004, colour, 1.5 * left, 0.7 * left);
      // Threads are torn out along with it, and whip as they go.
      for (const o of [-1, 1]) {
        const b = a + o * (0.1 + 0.07 * Math.sin(i * 3.7));
        const [bc, bn] = [Math.cos(b), Math.sin(b)];
        const mid = lerp(from, to, 0.55);
        const end = to * (0.86 + 0.2 * Math.sin(i * 2.3 + o));
        const whip = o * 0.22 * power * (1 - left);
        const [mx, my] = [x + bc * mid - bn * whip, y + bn * mid + bc * whip];
        s.cord(x + bc * from, y + bn * from, mx, my, 0.055 * power * left, 0.045 * power * left, colour, left, 0.4, 0, 5, 0);
        s.cord(mx, my, x + bc * end, y + bn * end, 0.045 * power * left, 0.006, colour, left, 0.5, mid - from, 5, 0, 0.4);
      }
    });
    for (let n = 0; n < arcs; n++) this.drawArc(s, out, left, power * (1 - 0.42 * n));
    s.glow(x, y, (0.9 + out) * power, mix3(PALE, GOLD, 0.35), 0.55 * left);
  }

  /** What the air does about it. */
  private drawArc(s: ShapeBatch, out: number, left: number, power: number): void {
    const { x, y, angle } = this;
    const r = (0.7 + 2.5 * out) * power;
    const joints = 12;
    const half = 1.15;
    for (let i = 0; i < joints; i++) {
      const v = (i / joints) * 2 - 1;
      const w = ((i + 1) / joints) * 2 - 1;
      const thick = (q: number): number => 0.17 * power * left * (1 - q * q);
      // Flattened toward the way it is going.
      const at = (q: number): [number, number] => {
        const along = Math.cos(q * half) * r * 1.15;
        const across = Math.sin(q * half) * r;
        return [x + Math.cos(angle) * along - Math.sin(angle) * across, y + Math.sin(angle) * along + Math.cos(angle) * across];
      };
      const [ax, ay] = at(v);
      const [bx, by] = at(w);
      s.ribbon(ax, ay, bx, by, thick(v), thick(w), PALE, 0.6 * left, 0.6 * left);
      // It is a loop of thread that has been snapped straight.
      s.cord(ax, ay, bx, by, thick(v) * 0.45, thick(w) * 0.45, PALE, Math.min(1, 1.5 * left), 0.35, i * 0.4 * r, 4.6, 0);
    }
  }
}
