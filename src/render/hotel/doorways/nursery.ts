import { cradle, star } from "../paint/ornaments.ts";
import type { Pad } from "../paint/pad.ts";
import { BLUING, LINEN, SHELL, SILK, SLATE, WALNUT } from "../paint/pigments.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp, room, under } from "../paint/stage.ts";

/** The other twenty-four: across, down, and how big. Four rows of six, nearest last. */
export const CRADLES = Array.from({ length: 24 }, (_, i) => {
  const r = Math.floor(i / 6);
  const k = 0.62 + r * 0.13;
  return [((i % 6) - 2.5) * 1.62 * k, -8 + r * 1.62 + r * r * 0.06, k] as const;
});

/** Nursery: twenty-five cradles. One has been climbed out of. */
export const cradles: Picture = (p) => {
  room(p, { h: 0.3, a: 0.26, t: BLUING }, { h: 0.4, a: 0.28, t: WALNUT });
  for (let i = 0; i < 10; i++) p.rect(-3.7 + i * 0.76, -11, 0.36, 9.1, { a: 0.29 }, 0.6, false);
  for (let i = 0; i < 22; i++) star(p, p.rng.range(-3.5, 3.5), p.rng.range(-10.8, -7.4), p.rng.range(0.09, 0.2), { h: 0.6, a: 0.46, t: i % 3 ? LINEN : SHELL });
  CRADLES.forEach(([x, y, k], i) => {
    const r = Math.floor(i / 6);
    p.wash("C", x, y + 0.7 * k, 0.8 * k, 0.6 * k, 0, 0.4);
    for (const o of [-1, 1]) p.line([[x + o * 0.66 * k, y], [x + o * 0.1, y - 1.5 * k]], 0.03, { h: 1, a: 0.6, t: SILK }, 0.8);
    p.line([[x, y - 1.5 * k], [x, -12]], 0.025, { h: 1, a: 0.5, t: SILK }, 0.45);
    cradle(p, x, y, 0.68 * k, 0.46 + r * 0.09);
    p.oval(x, y + 0.04, 0.42 * k, 0.12 * k, { h: 0.9, a: 0.6, t: (r + (i % 6)) % 3 ? SHELL : BLUING });
  });
  lamp(p, -4.1, -3, 3.4, 0.3);
  p.rect(-4.22, -3, 0.24, 1, { h: 0.9, a: 0.7, t: LINEN });
  p.rect(-4.7, -2, 1.2, 1.7, { h: 0.7, a: 0.32, t: SHELL });
  p.rect(-4.8, -2.1, 1.4, 0.16, { h: 0.95, a: 0.5 });
  p.oval(-4.1, -1.3, 0.09, 0.09, { h: 1, a: 0.6 });
  // A rug, a ball, and what the one that could crawl was given to play with.
  p.oval(-0.6, -0.62, 2.4, 0.4, { h: 0.5, a: 0.34, t: SHELL });
  p.hoop(-0.6, -0.62, 2.1, 0.32, 0.08, { h: 0.55, a: 0.5, t: BLUING });
  under(p, 0.3, -0.4, 0.5);
  p.oval(0.3, -0.62, 0.3, 0.3, { h: 0.9, a: 0.46, t: SHELL });
  p.line([[0.02, -0.7], [0.3, -0.56], [0.58, -0.7]], 0.06, { h: 1, a: 0.7, t: SLATE });
  // Number twenty-five.
  under(p, 2.9, -0.35, 1.9);
  const blanket = new Path2D();
  blanket.moveTo(2.9, -1);
  blanket.bezierCurveTo(2, -0.2, 1.7, -0.6, 1.1, -0.2);
  blanket.lineTo(0.6, 0.2);
  blanket.lineTo(2.2, 0.2);
  blanket.bezierCurveTo(3.5, -0.3, 3.6, -0.8, 2.9, -1);
  p.fill(blanket, { h: 0.7, a: 0.8, t: SHELL });
  p.line([[2.6, -0.5], [1.7, 0], [1.2, 0.2]], 0.1, { h: 0.4, a: 0.56 });
  cradle(p, 3.05, -1.35, 1.35, 0.82, 2.5);
  for (const o of [0, 0.5]) p.line([[4.1, -2.1 + o * 0.2], [4.4 + o, -3.4], [4.1 + o, -4.4]], 0.04, { h: 1, a: 0.9, t: SILK });
  p.wash("E", 2.7, -1, 2.6, 1.8, 1, 0.12);
};

/** Its blanket did not stop at the door. */
export function blanket(p: Pad): void {
  const q = new Path2D();
  q.moveTo(0.62, -0.2);
  q.bezierCurveTo(0.5, 0.5, 0.75, 1, 0.3, 1.5);
  q.lineTo(1.55, 1.5);
  q.bezierCurveTo(1.5, 1, 2, 0.4, 2.2, -0.2);
  q.closePath();
  p.at(0.1, 0.06, () => p.stroke(q, 0.2, { a: 0.1 }, 0.4, false));
  p.fill(q, { h: 0.95, a: 0.8, t: SHELL });
  p.line([[1.1, -0.1], [1.2, 0.6], [0.85, 1.5]], 0.09, { h: 0.5, a: 0.54 });
  p.line([[1.7, -0.1], [1.5, 0.6], [1.3, 1.5]], 0.09, { h: 0.5, a: 0.54 });
  p.line([[0.36, 1.36], [1.5, 1.36]], 0.07, { h: 1, a: 0.9, t: SILK });
  star(p, 1.4, 0.5, 0.16, { h: 1, a: 0.9, t: SILK });
}
