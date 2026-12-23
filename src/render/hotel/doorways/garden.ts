import { branch } from "../paint/ornaments.ts";
import { DAY, GLASS, LEAF, LINEN, MOSS, OAK, SILK, SLATE, VERDIGRIS, WALNUT } from "../paint/pigments.ts";
import type { Pad, Pts } from "../paint/pad.ts";
import type { Picture } from "../paint/stage.ts";
import { room, under } from "../paint/stage.ts";
import { wateringCan } from "../paint/traces.ts";

/** Winter Garden: one dead tree, on its feet because every twig of it is tied up. */
export const conservatory: Picture = (p) => {
  room(p, { h: 0.3, a: 0.6, e: 0.24, t: GLASS }, { h: 0.4, a: 0.32, e: 0, t: SLATE });
  // The moon is behind this wall, and some of the panes are older than others.
  for (let c = 0; c < 5; c++) for (let r = 0; r < 5; r++) {
    const v = p.rng.next();
    p.rect(-3.8 + c * 1.52, -10.9 + r * 1.9, 1.52, 1.9, { h: 0.3 + v * 0.04, a: 0.44 + v * 0.26, e: 0.13 + v * 0.16, t: v > 0.7 ? DAY : GLASS });
    p.fade("C", -3.8 + c * 1.52, -9.9 + r * 1.9, 1.52, 0.9, 0.1, 0, 0.4);
  }
  const iron = { h: 0.9, a: 0.15, e: 0, t: VERDIGRIS };
  for (let i = 0; i <= 5; i++) p.rect(-3.86 + i * 1.52, -11, 0.13, 9.1, iron);
  for (let i = 0; i < 5; i++) p.rect(-3.8, -10.4 + i * 1.9, 7.6, 0.1, iron);
  p.hoop(0, -8.1, 3.2, 2.9, 0.12, iron, 0.9);
  p.wash("E", 0.6, -7, 4.4, 5, 1, 0.42);
  under(p, -1.9, -0.6, 2.6);
  p.oval(-1.9, -0.75, 2.1, 0.36, { h: 0.6, a: 0.18, e: 0, t: MOSS });
  const twigs: [number, number][] = [];
  const bark = { h: 0.6, a: 0.1, e: 0, t: WALNUT };
  const grow = (x: number, y: number, a: number, len: number, w: number, d: number): void => {
    const [ex, ey] = [x + Math.cos(a) * len, y + Math.sin(a) * len];
    const [mx, my] = [(x + ex) / 2 + p.rng.range(-0.12, 0.12), (y + ey) / 2];
    p.line([[x, y], [mx, my], [ex, ey]], w, bark);
    p.line([[x - w * 0.2, y], [mx - w * 0.2, my], [ex, ey]], w * 0.24, { h: 0.95, a: 0.3, e: 0 });
    if (d === 0) {
      twigs.push([ex, ey]);
      return;
    }
    // Bound at every joint.
    for (let i = -2; i <= 2; i++) p.line([[ex - w * 0.62, ey + i * 0.07], [ex + w * 0.62, ey + i * 0.07 - 0.05]], 0.05, { h: 1, a: 0.95, t: SILK });
    const n = d > 2 ? 3 : 2;
    for (let i = 0; i < n; i++) grow(ex, ey, a + (i - (n - 1) / 2) * p.rng.range(0.55, 0.8), len * p.rng.range(0.66, 0.8), w * 0.6, d - 1);
  };
  grow(-1.9, -0.7, -1.5, 2.3, 0.62, 4);
  for (const s of [-1, 1]) p.line([[-1.9, -1.1], [-1.9 + s * 0.8, -0.72]], 0.24, bark);
  twigs.forEach(([x, y], i) => {
    if (i % 2 === 0) p.line([[x, y], [x + (x + 1.6) * 0.16, -12]], 0.035, { h: 1, a: 0.9, e: 0.1, t: SILK }, 0.9);
    p.oval(x, y, 0.12, 0.14, { h: 1, a: 0.95, t: SILK });
  });
  for (let i = 0; i < 14; i++) p.oval(p.rng.range(-4, 3), p.rng.range(-1, -0.2), 0.2, 0.09, { h: 0.7, a: 0.3, e: 0, t: LEAF }, 1, p.rng.range(-0.5, 0.5));
  // A bench for two, with somebody's paper still on it.
  under(p, 2.5, -0.5, 1.6);
  p.wash("C", 2.6, -1.9, 1.9, 1.7, 0.62, 0.34);
  for (const y of [-1.35, -2.1, -2.5]) p.rect(1.4, y, 2.5, 0.16, { h: 0.85, a: 0.3, e: 0, t: OAK });
  for (const x of [1.5, 3.7]) p.line([[x, -2.7], [x, -1.3], [x + 0.06, -0.55]], 0.12, { ...iron, a: 0.2 });
  p.poly([[1.8, -1.36], [2.5, -1.36], [2.6, -1.56], [1.9, -1.54]], { h: 1, a: 0.62, e: 0, t: LINEN });
  p.poly([[3.5, -1.9], [4.6, -1.9], [4.4, -0.35], [3.72, -0.35]], { h: 0.8, a: 0.32, e: 0, t: OAK });
  branch(p, 4, -1.9, -1.5, 1.9, 0.12, 0);
  wateringCan(p, 0.5, -0.35, 0.72, VERDIGRIS, 0.3);
};

/** It got as far as the lift. */
export const root = (p: Pad): void => {
  const reach = (pts: Pts, w: number): void => {
    p.line(pts.map(([x, y]) => [x + 0.06, y + 0.12] as const), w, { a: 0.06 }, 0.5);
    p.line(pts, w, { h: 0.95, a: 0.17, t: WALNUT });
    p.line(pts.map(([x, y]) => [x - w * 0.14, y - w * 0.26] as const), w * 0.24, { h: 1, a: 0.36 });
  };
  reach([[-3.1, -0.4], [-2.4, -0.02], [-1.7, 0.04], [-1.3, 0.4], [-1.4, 0.95], [-1.1, 1.4]], 0.2);
  reach([[-2.3, 0], [-2.5, 0.44], [-2.3, 0.9]], 0.12);
  reach([[-1.32, 0.5], [-0.8, 0.62], [-0.66, 1]], 0.09);
  for (const [x, y, a] of [[0.7, 0.04, 0.3], [2.4, 0.02, -0.4], [2.9, 0.1, 0.8]] as const) p.oval(x, y, 0.22, 0.09, { h: 1, a: 0.3, t: LEAF }, 1, a);
};
