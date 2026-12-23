/** The end of the silk on her back, come undone, and trailing. There is more of it the more legs she has lost. */
import { clamp } from "../../shared/math.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE } from "../palette.ts";
import type { Spring } from "./spring.ts";
import { pull, springAt } from "./spring.ts";

const LINKS = 6;

export class LooseEnd {
  /** How far each link of it is swung from hanging straight, each following the one above. */
  private readonly links: readonly Spring[] = Array.from({ length: LINKS }, () => springAt());

  update(movedX: number, rise: number, dt: number): void {
    let to = clamp(-movedX / Math.max(dt, 1e-3) * 0.09, -1.2, 1.2);
    this.links.forEach((l, i) => {
      to = clamp(pull(l, to, 9 - i, 0.42, dt), -1.3, 1.3);
    });
    // Going up fast, it streams straight; falling, it flies.
    const last = this.links[LINKS - 1] as Spring;
    if (rise < -8) last.v += Math.sin(rise) * dt * 30;
  }

  /** From this point on the spool, `long` in all, `out` the side of her it falls on; thrown up over her when she drops. */
  draw(s: ShapeBatch, x: number, y: number, long: number, out: number, up: number): void {
    const step = long / LINKS;
    let px = x;
    let py = y;
    for (let i = 0; i < LINKS; i++) {
      // It has been wound so long that it keeps the curl.
      const a = (this.links[i] as Spring).x + out * (0.62 - i * 0.3);
      const qx = px + Math.sin(a) * step;
      const qy = py - Math.cos(a) * step * (1 - 2 * up);
      const w = 0.038 * (1 - i / LINKS) + 0.012;
      s.line(px, py, qx, qy, w, w * 0.85, BONE, 0.8 - i * 0.07);
      px = qx;
      py = qy;
    }
  }
}
