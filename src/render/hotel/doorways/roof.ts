import { wheel } from "../paint/ornaments.ts";
import type { Ink } from "../paint/pad.ts";
import { DAY, IRON, RUST, SHELL, SILK, SOOT, ZINC } from "../paint/pigments.ts";
import type { Picture } from "../paint/stage.ts";
import { under } from "../paint/stage.ts";
import { strand } from "../paint/surfaces.ts";

/** The big wheel, from the middle of the sill. Its spokes are in life/, because it is not quite finished turning. */
export const WINDER = { x: -1.4, y: 5.4, r: 3.35 } as const;

/** Roof: the wheel that used to do her job, and the day. */
export const winding: Picture = (p) => {
  const { x: X, r: R } = WINDER;
  const Y = -WINDER.y;
  p.rect(-5, -12, 10, 12.2, { h: 0.2, a: 0.15, t: IRON });
  for (let r = 0; r < 10; r++) {
    p.rect(-5, -12 + r * 1.2, 10, 0.07, { h: 0.1, a: 0.07 });
    p.rect(-5, -11.93 + r * 1.2, 10, 0.04, { h: 0.8, a: 0.24 });
    for (let c = 0; c < 6; c++) p.oval(-4.6 + c * 1.1, -11.6 + r * 1.2, 0.05, 0.05, { h: 1, a: 0.26 });
  }
  for (const [x, y] of [[-3.8, -9], [-0.4, -11], [4.4, -7]] as const) p.stain(x, y, 1.2, 2.6, RUST, 0.8);
  // Two doors that do not quite meet.
  const crack = new Path2D("M1.6 -12 L2.9 -12 L3.5 -0.9 L1.5 -0.9 Z");
  p.fill(crack, { h: 0.5, a: 0.72, e: 0.55, t: DAY });
  // Low sun: it comes in at the foot, and the top of the crack is only sky.
  p.within(crack, () => {
    p.fade("E", 1.4, -12, 2.2, 8, 0, 0.7, 0);
    p.fade("C", 1.4, -12, 2.2, 8, 0, 0.3, 0);
  });
  p.poly([[1.52, -4.4], [3.3, -4.4], [3.5, -0.9], [1.5, -0.9]], { a: 0.76, t: SHELL }, 0.5);
  p.wash("E", 2.3, -6, 4.4, 7, 1, 0.42);
  p.poly([[1.5, -0.9], [3.5, -0.9], [2.3, 0], [-3.4, 0]], { h: 0.5, a: 0.7, e: 0.38, t: SHELL });
  for (const s of [-1, 1]) p.line([[s < 0 ? 1.56 : 2.95, -12], [s < 0 ? 1.46 : 3.55, -0.9]], 0.16, { h: 1, a: 0.5, e: 0.4, t: ZINC });
  const body: Ink = { h: 0.7, a: 0.12, e: 0, t: IRON };
  const edge: Ink = { h: 1, a: 0.46, e: 0.16, t: ZINC };
  under(p, -1.5, -0.2, 3);
  wheel(p, X, Y, R, body, edge, 0);
  for (const s of [-1, 1]) {
    p.line([[X, Y], [X + s * 2.5, -0.2]], 0.42, body);
    p.line([[X + s * 0.1 + 0.12, Y], [X + s * 2.5 + 0.14, -0.2]], 0.07, edge);
    p.rect(X + s * 2.5 - 0.5, -0.4, 1, 0.3, { h: 0.9, a: 0.2, t: IRON });
  }
  p.line([[-4.75, -5.4], [-4.75, 0]], 0.13, { h: 0.9, a: 0.3, e: 0, t: IRON });
  // Silk where the cable was.
  for (let i = 0; i < 7; i++) p.hoop(X, Y, R + 0.09 + i * 0.05, R + 0.09 + i * 0.05, 0.035, { h: 1, a: 0.76, t: SILK }, 0.7);
  strand(p, X, Y - R - 0.15, 3.4, -11.6, 0.6, 0.05, 0.9);
  strand(p, X, Y - R - 0.15, 4.6, -11.2, 0.9, 0.03, 0.6);
  // The operator's cap, on the lever. She let him finish his shift.
  p.line([[4.2, -0.9], [4.5, -3.2]], 0.14, { h: 0.9, a: 0.22, t: IRON });
  p.oval(4.52, -3.3, 0.5, 0.22, { h: 0.9, a: 0.16, t: SOOT }, 1, 0.12);
  p.poly([[4.05, -3.2], [4.9, -3.1], [5, -2.98], [3.86, -3.06]], { h: 1, a: 0.3, t: SOOT });
};
