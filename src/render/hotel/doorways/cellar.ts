import { DOOR, boiler, coals, fallen, pipe, warmth } from "../paint/cellarage.ts";
import { slipper } from "../paint/lost.ts";
import type { Pad } from "../paint/pad.ts";
import { BRASS, COPPER, IRON, LINEN, OAK, SHELL, SILK, SLATE, SOOT, TERRACOTTA, VERDIGRIS, WALNUT } from "../paint/pigments.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp, room, under } from "../paint/stage.ts";
import { strand } from "../paint/surfaces.ts";

/** The boiler's own room: where its middle is and how big it is; and where the fire is, y up. */
const BIG = { x: 1.55, y: -5.1, r: 3.1 } as const;
export const FIRE = { x: BIG.x, y: 5.1 + DOOR.up * BIG.r } as const;

/** Cellar: banked and glowing. One small chair, and a basket of mending. */
export const stokehole: Picture = (p) => {
  room(p, { h: 0.3, a: 0.2, t: SOOT }, { h: 0.4, a: 0.24, t: SLATE });
  for (let r = 0; r < 15; r++) for (let c = 0; c < 8; c++) {
    const l = Math.max(-3.78, -3.9 + c * 1.04 - (r % 2) * 0.52);
    const w = Math.min(3.78, -3.9 + c * 1.04 - (r % 2) * 0.52 + 0.98) - l;
    if (w > 0.05) p.rect(l, -10.9 + r * 0.6, w, 0.54, { h: 0.5, a: 0.15 + ((r * 5 + c * 3) % 5) * 0.022, t: (r * 3 + c) % 4 ? SOOT : TERRACOTTA });
  }
  p.fade("C", -3.8, -11, 7.6, 5, 0, 0.6, 0);
  pipe(p, [[BIG.x - 1.2, -7.4], [BIG.x - 1.2, -9.4], [-5, -9.4]], 0.5, COPPER, 0.32);
  pipe(p, [[BIG.x + 0.9, -7.6], [BIG.x + 0.9, -12]], 0.7, IRON, 0.26);
  pipe(p, [[-3.4, -9.4], [-3.4, -12]], 0.3, VERDIGRIS, 0.3);
  under(p, BIG.x, -1.5, 3.6);
  boiler(p, BIG.x, BIG.y, BIG.r, 0.95);
  // What it throws on the floor, as far as the chair.
  warmth(p, BIG.x - 0.6, -0.9, 4.6);
  warmth(p, BIG.x, BIG.y + 1.2, 3.6);
  coals(p, 4.5, -0.35, 1.1, 1.2, 16);
  // A chair for somebody with very short legs; or for a good many of them, none of which has to touch the floor.
  under(p, -2.6, -0.25, 1.7);
  const wood = { h: 0.85, a: 0.42, e: 0, t: OAK };
  for (const x of [-3.35, -1.9]) p.line([[x, -1.9], [x + (x < -2.6 ? -0.12 : 0.12), -0.3]], 0.17, wood);
  for (const x of [-3.45, -3.1]) p.line([[x, -1.9], [x - 0.24, -4.5]], 0.14, wood);
  for (const y of [-2.7, -3.4, -4.1]) p.line([[-3.62 - (y + 1.9) * -0.02, y], [-3.24, y + 0.04]], 0.16, { ...wood, a: 0.36 });
  p.rect(-3.62, -2, 2, 0.24, { ...wood, h: 0.98, a: 0.5 });
  p.oval(-2.62, -2.06, 0.9, 0.16, { h: 1, a: 0.52, t: SHELL });
  // Forty pairs, and she has got as far as the third foot.
  under(p, -0.75, -0.2, 1.1);
  const basket = new Path2D();
  basket.moveTo(-1.55, -1.05);
  basket.lineTo(0.1, -1.05);
  basket.quadraticCurveTo(0, -0.3, -0.2, -0.2);
  basket.lineTo(-1.25, -0.2);
  basket.quadraticCurveTo(-1.45, -0.3, -1.55, -1.05);
  for (const [x, y, r, t, a] of [[-1.2, -1.2, 0.36, SHELL, 0.46], [-0.72, -1.36, 0.42, SLATE, 0.42], [-0.24, -1.18, 0.34, LINEN, 0.6]] as const) {
    p.oval(x, y, r, r * 0.8, { h: 0.9, a, e: 0, t });
    for (const o of [-0.4, 0, 0.4]) p.line([[x - r * 0.8, y + o * r], [x + r * 0.8, y + o * r - 0.08]], 0.04, { h: 0.5, a: a * 0.6 }, 0.8);
  }
  p.fill(basket, { h: 0.85, a: 0.36, e: 0, t: OAK });
  p.within(basket, () => {
    for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) p.oval(-1.56 + c * 0.22 + (r % 2) * 0.11, -0.96 + r * 0.18, 0.1, 0.07, { h: 1, a: 0.5 });
  });
  p.line([[-1.62, -1.05], [0.16, -1.05]], 0.13, { h: 1, a: 0.52, t: OAK });
  // A stocking over the side; and on the floor one slipper, which is waiting for the other.
  p.line([[-1.3, -1.08], [-1.42, -0.62], [-1.74, -0.52]], 0.2, { h: 0.95, a: 0.44, t: SHELL });
  slipper(p, 2.6, -0.3, 0.42, SHELL, 0.42);
  fallen(p, -4.4, -0.3, 0.9, 0.7);
  p.rect(-4.75, -5.6, 0.1, 0.7, { h: 1, a: 0.5, t: BRASS });
  p.rect(-4.96, -6.1, 0.5, 0.56, { h: 0.9, a: 0.26, t: WALNUT });
  lamp(p, -4.7, -5.9, 2.2, 0.4);
};

/** It has rolled out as far as this, unwinding. */
export function mending(p: Pad): void {
  strand(p, -0.9, -0.6, -1.9, 0.1, 0.1, 0.06, 0.95);
  strand(p, -1.9, 0.1, -3.3, 0.02, 0.12, 0.06, 0.95);
  p.oval(-3.5, -0.12, 0.3, 0.28, { h: 1, a: 0.46, t: SHELL });
  for (const o of [-0.5, 0, 0.5]) p.line([[-3.76, -0.12 + o * 0.3], [-3.24, -0.2 + o * 0.3]], 0.045, { h: 0.6, a: 0.7, t: SILK }, 0.8);
}
