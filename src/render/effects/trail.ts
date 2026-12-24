import { retain } from "../../shared/lists.ts";
import { distance } from "../../shared/math.ts";
import type { Larva } from "../../sim/types.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE } from "../palette.ts";

const LASTS = 0.36;
/** How far apart the marks are, whatever the frame rate. */
const APART = 0.9;
const STRANDS = 4;

interface Mark {
  x: number;
  y: number;
  age: number;
  power: number;
  /** Which way was across, just there. */
  nx: number;
  ny: number;
}

/** Where you have just been, while you were flying: a breath of light, and a skein of loose threads drawn out behind you that take longer to forget. */
export class Trail {
  private marks: Mark[] = [];
  private flying = false;

  clear(): void {
    this.marks.length = 0;
  }

  update({ x, y, vx, vy, power, state }: Larva, dt: number): void {
    for (const m of this.marks) m.age += dt;
    retain(this.marks, (m) => m.age < LASTS);
    this.flying = state === "fling" || state === "soar" || state === "zip";
    if (!this.flying) return;
    const v = distance(vx, vy) || 1;
    const n = this.marks.length;
    const last = this.marks[n - 1];
    const back = this.marks[n - 2];
    // Nothing has moved: the fight is holding its breath.
    if (last && distance(x - last.x, y - last.y) < 1e-3) return;
    // The newest goes with you until it is far enough from the one before.
    if (last && back && distance(last.x - back.x, last.y - back.y) < APART) {
      last.x = x;
      last.y = y;
      last.age = 0;
    } else this.marks.push({ x, y, age: 0, power: state === "zip" ? 0.35 : power, nx: -vy / v, ny: vx / v });
  }

  draw(s: ShapeBatch): void {
    let far = 0;
    for (let i = 1; i < this.marks.length; i++) {
      const a = this.marks[i - 1] as Mark;
      const b = this.marks[i] as Mark;
      const u = 1 - a.age / LASTS;
      const v = 1 - b.age / LASTS;
      const c = mix3(PALE, GOLD, 0.25 + 0.7 * Math.min(1, b.power));
      const k = 0.3 + 0.7 * Math.min(1, b.power);
      s.ribbon(a.x, a.y, b.x, b.y, 0.7 * u * k, 0.7 * v * k, c, 0.16 * u * u * k, 0.16 * v * v * k);
      s.ribbon(a.x, a.y, b.x, b.y, 0.2 * u * u * k, 0.2 * v * v * k, mix3(c, PALE, 0.4 * v), 0.3 * u * k, 0.3 * v * k);
      // They leave you together, drift apart as they slow, and wander.
      for (let n = 0; n < STRANDS; n++) {
        const o = (n / (STRANDS - 1)) * 2 - 1;
        const wander = (q: number, at: number): number => (o * (0.1 + (1 - q) * 0.5) + 0.09 * Math.sin(at * 1.3 + n * 2.1)) * (0.5 + 0.5 * k);
        const wa = wander(u, i - 1);
        const wb = wander(v, i);
        s.cord(
          a.x + a.nx * wa, a.y + a.ny * wa, b.x + b.nx * wb, b.y + b.ny * wb, 0.02 + 0.018 * u, 0.02 + 0.018 * v,
          n % 2 ? c : PALE, 0.62 * u * k, 0.55, far + n, 6, 0, v / Math.max(u, 0.01)
        );
      }
      far += APART;
    }
  }
}
