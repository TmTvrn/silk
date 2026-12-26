/** Left behind, and handed in. There is a ticket for each of them, upstairs, in a drawer. Everything stands on `y` or hangs from it. */
import type { Pad } from "./pad.ts";
import type { Pigment } from "./pigments.ts";
import { BRASS, LINEN, OAK, SOOT, WALNUT } from "./pigments.ts";

/** One. It is always one. */
export function slipper(p: Pad, x: number, y: number, k: number, t: Pigment, a: number, turn = 0): void {
  p.at(x, y, () => {
    const q = new Path2D();
    q.moveTo(-0.9 * k, 0);
    q.quadraticCurveTo(-0.95 * k, -0.4 * k, -0.6 * k, -0.42 * k);
    q.quadraticCurveTo(-0.2 * k, -0.4 * k, 0.05 * k, -0.62 * k);
    q.quadraticCurveTo(0.7 * k, -0.66 * k, 0.95 * k, -0.2 * k);
    q.lineTo(0.95 * k, 0);
    q.closePath();
    p.fill(q, { h: 0.8, a, e: 0, t });
    p.oval(-0.38 * k, -0.42 * k, 0.4 * k, 0.12 * k, { h: 0.15, a: 0.07, t: SOOT });
    p.line([[-0.92 * k, -0.02 * k], [0.95 * k, -0.02 * k]], 0.09 * k, { h: 0.6, a: 0.2, t: WALNUT });
    // A pompon, or it might be a very small guest.
    for (let i = 0; i < 7; i++) p.oval((0.42 + Math.cos(i) * 0.12) * k, (-0.7 + Math.sin(i) * 0.1) * k, 0.12 * k, 0.12 * k, { h: 1, a: a * 1.5, t: LINEN });
  }, turn);
}

/** Furled, on its hook. It has not rained down here yet. */
export function umbrella(p: Pad, x: number, y: number, k: number, t: Pigment, a: number): void {
  const q = new Path2D();
  q.arc(x + 0.14 * k, y + 0.02 * k, 0.14 * k, Math.PI, Math.PI * 2.1);
  p.line([[x, y], [x, y + 0.5 * k]], 0.075 * k, { h: 0.95, a: 0.4, t: OAK });
  p.stroke(q, 0.08 * k, { h: 0.95, a: 0.42, t: OAK });
  p.poly([[x - 0.07 * k, y + 0.44 * k], [x + 0.07 * k, y + 0.44 * k], [x + 0.24 * k, y + 1.7 * k], [x + 0.03 * k, y + 2.1 * k], [x - 0.03 * k, y + 2.1 * k], [x - 0.24 * k, y + 1.7 * k]], { h: 0.75, a, e: 0, t });
  for (const o of [-0.1, 0.02, 0.13]) p.line([[x + o * 0.4 * k, y + 0.5 * k], [x + o * 1.2 * k, y + 1.68 * k], [x, y + 2.05 * k]], 0.035 * k, { h: 0.95, a: a * 1.7 }, 0.75);
  p.line([[x - 0.15 * k, y + 1.1 * k], [x + 0.15 * k, y + 1.04 * k]], 0.06 * k, { h: 1, a: a * 1.3 });
  p.line([[x, y + 2.05 * k], [x, y + 2.3 * k]], 0.045 * k, { h: 1, a: 0.5, t: BRASS });
}

/** The horn off a gramophone. Whatever was on it is upstairs, still going round. */
export function horn(p: Pad, x: number, y: number, k: number): void {
  p.wash("C", x, y, k * 1.3, 0.3, 0, 0.7);
  p.at(x, y - 0.95 * k, () => {
    const q = new Path2D();
    q.moveTo(1.3 * k, 0.72 * k);
    q.quadraticCurveTo(0.5 * k, 0.66 * k, 0.16 * k, 0.92 * k);
    q.lineTo(-0.9 * k, 0.5 * k);
    q.lineTo(-0.2 * k, -0.86 * k);
    q.quadraticCurveTo(0.3 * k, 0.24 * k, 1.36 * k, 0.56 * k);
    q.closePath();
    p.fill(q, { h: 0.7, a: 0.34, e: 0, t: BRASS });
    p.oval(-0.42 * k, 0.02 * k, 0.44 * k, 0.98 * k, { h: 0.95, a: 0.5, t: BRASS }, 1, 0.32);
    p.oval(-0.45 * k, 0.03 * k, 0.35 * k, 0.86 * k, { h: 0.5, a: 0.24, t: BRASS }, 1, 0.32);
    p.oval(-0.38 * k, 0.05 * k, 0.17 * k, 0.4 * k, { h: 0.05, a: 0.04, t: SOOT }, 1, 0.32);
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + 0.3;
      const [u, v] = [Math.cos(a) * 0.35, Math.sin(a) * 0.86];
      p.line([[(-0.38 + u * 0.4) * k, (0.05 + v * 0.42) * k], [(-0.45 + u * Math.cos(0.32) - v * Math.sin(0.32)) * k, (0.03 + u * Math.sin(0.32) + v * Math.cos(0.32)) * k]], 0.03 * k, { h: 0.9, a: 0.44 }, 0.7);
    }
  });
}
