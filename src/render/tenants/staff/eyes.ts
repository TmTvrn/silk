import { clamp, clamp01, damp, distance, vary } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";

/** Two that look and four that only watch, as she has. */
type Look = readonly [u: number, v: number, r: number];
const FACE: readonly Look[] = [[-0.16, 0, 0.115], [0.16, 0, 0.115], [-0.4, 0.11, 0.06], [0.4, 0.11, 0.06], [-0.24, 0.27, 0.05], [0.24, 0.27, 0.05]];
const PUPIL: Rgb = [0.01, 0.01, 0.015];

/** Somebody in a gap in the wall. They look out when you come by, and are not there when you look back. */
export class Eyes implements Tenant {
  private readonly id: number;
  private readonly x: number;
  private readonly y: number;
  private readonly size: number;
  private open = 0;
  private gazeX = 0;
  private gazeY = 0;
  /** Seconds it goes on hiding. */
  private shy: number;
  private blink = 0;

  constructor(id: number, x: number, y: number, size: number) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.size = size;
    this.shy = 0.6 + vary(id, 1) * 2;
  }

  update(w: Watch): void {
    const dx = w.youX - this.x;
    const dy = w.youY - this.y;
    const d = distance(dx, dy) || 1;
    this.shy -= w.dt;
    // Too near, or too loud.
    if (d < 2.4 || w.jolt > 0.3) this.shy = 1.1 + vary(this.id, 2) * 1.6;
    // With the lights out they are all asleep; and when she is listening, not one of them is.
    const want = w.dark ? (w.hark ? 1 : 0) : this.shy > 0 || d > 15 ? 0 : 1;
    this.open += (want - this.open) * damp(want ? (w.dark ? 9 : 2.4) : 26, w.dt);
    // Its look gets to you a little after you do.
    const k = damp(3.4, w.dt);
    this.gazeX += (clamp(dx / d, -1, 1) - this.gazeX) * k;
    this.gazeY += (clamp(dy / d, -1, 1) - this.gazeY) * k;
    this.blink = (w.time * 0.31 + vary(this.id, 3) * 9) % (1.3 + vary(this.id, 4));
  }

  draw(s: ShapeBatch, w: Watch): void {
    const { size: k, x, y } = this;
    if (!w.shows(x, y, 1.3 * k)) return;
    s.shade(x, y + 0.05 * k, 1.15 * k, 0.86);
    const lid = this.open * (w.dark ? 1 : clamp01(Math.abs(this.blink - 0.04) * 28));
    if (lid < 0.03) return;
    for (let i = 0; i < FACE.length; i++) {
      const [u, v, r] = FACE[i] as Look;
      const lag = i < 2 ? 0.06 : 0.035;
      const ex = x + (u + this.gazeX * lag) * k;
      const ey = y + (v + this.gazeY * lag) * k;
      // It opens the ones that look first.
      const o = clamp01(lid * 1.6 - (i >> 1) * 0.3);
      if (o < 0.05) break;
      const wide = r * k;
      s.limb(ex - wide * 0.35 * (1 - o), ey, ex + wide * 0.35 * (1 - o), ey, wide * o, wide * o, w.eye, 0, 0, w.dark ? 1.5 : 0.5);
      if (i < 2) s.ball(ex + this.gazeX * wide * 0.4, ey + this.gazeY * wide * 0.4, wide * 0.46 * o, PUPIL, 0, 0.4);
    }
  }
}
