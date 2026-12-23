/** The end of the silk on her back, come undone, and trailing. There is more of it the more legs she has lost. */
import { clamp } from "../../shared/math.ts";
import { Spring } from "../../shared/spring.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE } from "../palette.ts";

const LINKS = 9;
const PIECES = 16;
const NIB: Rgb = [0.0035, 0.0035, 0.006];

export class LooseEnd {
  /** How far each link of it is swung from hanging straight, each following the one above. */
  private readonly links: readonly Spring[] = Array.from({ length: LINKS }, () => new Spring());

  update(movedX: number, rise: number, dt: number): void {
    let to = clamp(-movedX / Math.max(dt, 1e-3) * 0.09, -1.2, 1.2);
    this.links.forEach((l, i) => {
      to = clamp(l.to(to, dt, 9 - i * 0.65, 0.42), -1.3, 1.3);
    });
    // Going up fast, it streams straight; falling, it flies.
    const last = this.links[LINKS - 1] as Spring;
    if (rise < -8) last.speed += Math.sin(rise) * dt * 30;
  }

  /** From this point on the spool, `long` in all, `out` the side of her it falls on; thrown up over her when she drops. */
  draw(s: ShapeBatch, x: number, y: number, long: number, out: number, up: number): void {
    const step = long / LINKS;
    const pts: [number, number][] = [[x, y]];
    this.links.forEach((l, i) => {
      // It has been wound so long that it keeps the curl.
      const a = l.at + out * (0.75 * Math.cos(i * 0.62) + 0.12 * Math.sin(i * 2.7));
      const [px, py] = pts[i] as [number, number];
      pts.push([px + Math.sin(a) * step, py - Math.cos(a) * step * (1 - 2 * up)]);
    });
    // Silk has no corners: go from the middle of each link to the middle of the next, by way of the end between them.
    const round = (k: number): [number, number] => {
      const i = Math.min(LINKS - 1, Math.max(1, Math.round(k)));
      const f = k - i + 0.5;
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]] as [[number, number], [number, number], [number, number]];
      const [u, v, w] = [(1 - f) * (1 - f) * 0.5, 0.5 + f * (1 - f), f * f * 0.5];
      return [a[0] * u + b[0] * v + c[0] * w, a[1] * u + b[1] * v + c[1] * w];
    };
    for (const ink of [true, false]) {
      for (let i = 1; i <= PIECES; i++) {
        const [px, py] = round(((i - 1) / PIECES) * LINKS);
        const [qx, qy] = round((i / PIECES) * LINKS);
        const w = 0.036 * Math.min(1, i / 3) * (1 - i / PIECES) + 0.016 + 0.009 * Math.sin(i * 1.3);
        s.line(px, py, qx, qy, ink ? w + 0.03 : w, ink ? w + 0.026 : w * 0.9, ink ? NIB : BONE, 1);
      }
    }
    // It has split at the end.
    const [ex, ey] = round(LINKS);
    for (const o of [-1, 1]) s.line(ex, ey, ex + o * 0.1, ey - 0.17 * (1 - 2 * up), 0.018, 0.008, BONE, 0.9);
  }
}
