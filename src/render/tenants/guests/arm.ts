import { clamp01, damp, distance, vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Watch } from "../watch.ts";
import type { Guest } from "./guest.ts";

/** How long the two bones of it are, in sizes of whoever's it is. */
const UPPER = 0.75;
const FORE = 0.85;

/** The one arm they have worked loose. It feels about for something to hold; and then you come by. */
export class Arm {
  private readonly id: number;
  /** How much of it is out, 0 to 1. */
  private out = 0;
  private handX = 0;
  private handY = 0;
  private open = 0;

  constructor(id: number) {
    this.id = id;
  }

  update(w: Watch, g: Guest): void {
    const near = clamp01(1.5 - distance(w.youX - g.x, w.youY - g.y) / 8);
    const want = g.effort > 0.12 || near > 0.2 ? 1 : 0.28;
    this.out += (want - this.out) * damp(want > this.out ? 1.6 : 0.9, w.dt);
    const side = w.youX > g.x ? 1 : -1;
    // Feeling along the wall, or straight at you.
    const grope = g.clock * 1.3 + vary(this.id, 5) * 6;
    const wx = side * (0.9 + 0.35 * Math.sin(grope)) * (1 - near) + near * (w.youX - g.x) * 0.3;
    const wy = (0.1 + 0.5 * Math.sin(grope * 0.7 + 1)) * (1 - near) + near * (w.youY - g.y + g.size) * 0.3;
    const d = distance(wx, wy) || 1;
    const far = Math.min(d, (UPPER + FORE) * 0.94) / d;
    const k = damp(4.5, w.dt);
    this.handX += (wx * far * this.out - this.handX) * k;
    this.handY += (wy * far * this.out - this.handY) * k;
    this.open += (clamp01(near * 1.6) - this.open) * damp(5, w.dt);
  }

  draw(s: ShapeBatch, w: Watch, g: Guest): void {
    if (this.out < 0.05) return;
    const k = g.size;
    const x0 = g.x + Math.sin(g.angle) * k * 0.6;
    const y0 = g.y - k * 0.6;
    const { handX, handY } = this;
    const d = Math.max(0.1, Math.min(distance(handX, handY), UPPER + FORE - 0.02));
    const a = Math.atan2(handY, handX);
    const bend = Math.acos(Math.max(-1, Math.min(1, (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d)))) * (handX > 0 ? 1 : -1);
    const ex = x0 + Math.cos(a + bend) * UPPER * k;
    const ey = y0 + Math.sin(a + bend) * UPPER * k;
    const hx = x0 + Math.cos(a) * d * k;
    const hy = y0 + Math.sin(a) * d * k;
    s.limb(x0, y0, ex, ey, 0.085 * k, 0.07 * k, w.ink, 0.7, 0.3);
    s.limb(ex, ey, hx, hy, 0.065 * k, 0.04 * k, w.ink, 0.7, 0.3);
    const to = Math.atan2(hy - ey, hx - ex);
    for (let i = -1; i <= 1; i++) {
      const f = to + i * (0.2 + 0.6 * this.open) + Math.sin(g.clock * 5 + i) * 0.1 * g.effort;
      s.limb(hx, hy, hx + Math.cos(f) * 0.24 * k, hy + Math.sin(f) * 0.24 * k, 0.034 * k, 0.012 * k, w.ink, 0.7, 0.3);
    }
    // A scrap of what it came through.
    s.line(ex, ey, ex + 0.05, ey - 0.4 * k, 0.026, 0.01, w.silk, 0.7);
  }
}
