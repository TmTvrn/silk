import { pot, sheet, shine } from "../paint/ornaments.ts";
import { COPPER, GLAZE, IRON, LEAF, LINEN, OAK, SOOT, TERRACOTTA, WALNUT, ZINC } from "../paint/pigments.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp, room, under } from "../paint/stage.ts";
import { run } from "../paint/age.ts";

/** Kitchens: laid for one. */
export const kitchen: Picture = (p) => {
  room(p, { h: 0.3, a: 0.3, t: SOOT }, { h: 0.4, a: 0.34, t: TERRACOTTA });
  for (let r = 0; r < 12; r++) for (let c = 0; c < 10; c++) {
    const x = -3.76 + c * 0.86 - (r % 2) * 0.43;
    const l = Math.max(-3.76, x);
    const w = Math.min(3.76, x + 0.8) - l;
    if (w > 0.05) p.rect(l, -10.9 + r * 0.74, w, 0.68, { h: 0.5, a: 0.36 + ((r * 5 + c * 3) % 4) * 0.025, t: r === 5 ? COPPER : (r * 3 + c) % 7 ? GLAZE : LINEN });
  }
  p.fade("C", -3.8, -11, 7.6, 4, 0, 0.45, 0);
  for (const [x, l] of [[-2.9, 3.4], [-1.9, 2.2], [1.7, 2.6]] as const) run(p, x, -9.4, l, 0.24, SOOT, 0.7);
  // The hood over the range has kept every dinner there ever was.
  p.poly([[-5, -8.3], [-1.6, -8.3], [-1.1, -7.1], [-5, -7.1]], { h: 0.72, a: 0.28, t: ZINC });
  p.rect(-5, -7.2, 4, 0.22, { h: 0.95, a: 0.46, t: COPPER });
  for (let i = 0; i < 4; i++) run(p, -4.4 + i * 0.95, -7, 0.9 + (i % 2) * 0.5, 0.12, SOOT, 0.9);
  // The range, banked down.
  under(p, -3.2, -0.2, 2.6);
  p.rect(-4.9, -5, 3.4, 4.7, { h: 0.7, a: 0.2, t: IRON });
  p.rect(-4.75, -1.9, 3.1, 1.2, { h: 0.86, a: 0.25 });
  p.oval(-3.2, -1.62, 0.7, 0.07, { h: 1, a: 0.5, t: ZINC });
  p.rect(-5, -5.3, 3.7, 0.34, { h: 0.95, a: 0.34, t: IRON });
  p.rect(-5, -5.32, 3.7, 0.07, { h: 1, a: 0.6 });
  const q = new Path2D();
  q.roundRect(-4.4, -4.1, 2.4, 1.7, 0.2);
  p.fill(q, { h: 0.1, a: 0.08, t: TERRACOTTA });
  shine(p, q, -3.2, -2.3, 2, 1.7, 0.95);
  for (let i = 0; i < 6; i++) p.rect(-4.3 + i * 0.42, -4.1, 0.09, 1.7, { h: 0.9, a: 0.2, e: 0, t: IRON });
  p.stroke(q, 0.12, { h: 1, a: 0.42, t: COPPER });
  lamp(p, -3.2, -3, 2.4, 0.5);
  p.line([[-4.9, -9.6], [4.9, -9.6]], 0.13, { h: 0.95, a: 0.5, t: COPPER });
  for (const [x, r, k] of [[-4, 0.6, 1], [-2.5, 0.5, 0], [-1.1, 0.6, 1], [1.3, 0.52, 1], [2.7, 0.7, 0], [4.1, 0.6, 1]] as const) pot(p, x, -9.6, r, k === 1);
  // A table, a cloth, one chair, one plate.
  under(p, 2.6, -0.1, 3);
  const chair = { h: 0.8, a: 0.36, t: WALNUT };
  p.rect(4.4, -5.6, 0.22, 5.3, chair);
  p.rect(3.4, -5.7, 1.4, 0.3, { ...chair, h: 0.9, a: 0.42 });
  for (let i = 0; i < 3; i++) p.rect(3.55 + i * 0.4, -5.5, 0.12, 2.4, chair);
  sheet(p, 0.65, -3.1, 3.9, 2.3, 0.82, { t: LINEN, slack: 0.5 });
  p.oval(2.55, -3.12, 2.02, 0.34, { h: 0.95, a: 0.94, t: LINEN });
  p.oval(2.7, -3.2, 1.12, 0.2, { h: 0.7, a: 0.66, t: ZINC });
  p.oval(2.7, -3.23, 0.8, 0.13, { h: 0.4, a: 0.8 });
  // Leaves, long dry, and the silver cover tipped off them.
  for (let i = 0; i < 5; i++) {
    const x = 2 + i * 0.27;
    p.poly([[x - 0.26, -3.24], [x, -3.62 - (i % 2) * 0.12], [x + 0.3, -3.28], [x, -3.14]], { h: 0.85, a: 0.34, t: LEAF });
  }
  p.at(3.45, -3.7, () => {
    const d = new Path2D();
    d.arc(0, 0, 0.92, Math.PI, 0);
    d.closePath();
    p.fill(d, { h: 0.9, a: 0.62, t: ZINC });
    p.within(d, () => p.fade("C", -0.92, -0.92, 1.84, 0.92, 0, 0, 0.4));
    p.oval(-0.32, -0.42, 0.14, 0.3, { h: 1, a: 1 }, 1, 0.5);
    p.oval(0, -1, 0.14, 0.14, { h: 1, a: 0.9 });
  }, 0.62);
  // Knife, fork, and another fork: it was that sort of place.
  for (const x of [1.42, 1.56, 3.98]) p.line([[x, -3.26], [x - 0.1, -3.05]], 0.05, { h: 1, a: 0.5, t: ZINC });
  p.rect(1.02, -4.2, 0.2, 1, { h: 0.9, a: 0.86, t: LINEN });
  p.oval(1.12, -3.2, 0.28, 0.08, { h: 1, a: 0.6, t: COPPER });
  p.poly([[0.98, -4.2], [1.05, -3.6], [1.1, -4.2]], { h: 1, a: 1 });
  lamp(p, 1.12, -4.5, 2.6, 0.8);
  // A stool, for the shorter staff.
  p.rect(-0.75, -1.62, 1.1, 0.16, { h: 0.9, a: 0.44, t: OAK });
  for (const x of [-0.6, 0.12]) p.line([[x, -1.5], [x + (x < 0 ? -0.12 : 0.12), -0.5]], 0.1, { h: 0.8, a: 0.3, t: OAK });
};
