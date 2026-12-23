import type { Guest } from "../paint/guests.ts";
import { parcel } from "../paint/guests.ts";
import { GILT, GLASS, LINEN, MARBLE_ROSE, OAK, SHELL, SILK, SLATE, WALNUT } from "../paint/pigments.ts";
import type { Pad } from "../paint/pad.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp, room, under } from "../paint/stage.ts";

/** The candles on the lower ring: where, from the middle of the sill. */
export const CANDLES = [-2.33, 0, 2.33].map((x) => [x, 9.1 - Math.sqrt(1 - (x / 3.5) ** 2) * 0.56] as const);

const GUESTS: readonly Guest[] = ["nobody", "moth", "beetle", "pair", "nobody", "cricket", "nobody"];

/** Ballroom: the chandelier's glass has been replaced. She swept up. */
export const dance: Picture = (p) => {
  room(p, { h: 0.3, a: 0.36, t: SHELL }, { h: 0.5, a: 0.46, t: WALNUT }, 11);
  for (const y of [-0.5, -1.05, -1.5]) p.line([[-5, y], [5, y]], 0.04, { h: 0.2, a: 0.2 });
  // Somebody danced here every night. It has worn a ring in the floor.
  p.hoop(-0.3, -0.95, 2.5, 0.52, 0.36, { a: 0.6 }, 0.3);
  p.rect(-3.8, -3, 7.6, 0.1, { h: 0.9, a: 0.5, t: GILT });
  for (const x of [-2.3, 0, 2.3]) {
    const g = new Path2D();
    g.moveTo(x - 0.85, -2.4);
    g.lineTo(x - 0.85, -6.4);
    g.arc(x, -6.4, 0.85, Math.PI, 0);
    g.lineTo(x + 0.85, -2.4);
    g.closePath();
    p.fill(g, { h: 0.2, a: 0.2, t: GLASS });
    p.within(g, () => {
      p.poly([[x - 0.8, -2.4], [x - 0.2, -2.4], [x + 0.9, -6.6], [x + 0.3, -6.6]], { a: 0.32 }, 0.7, false);
      p.wash("E", x, -6.6, 0.9, 1.2, 1, 0.2);
    });
    p.stroke(g, 0.16, { h: 1, a: 0.62, t: GILT });
  }
  p.line([[0, -12], [0, -10.6]], 0.13, { h: 0.9, a: 0.6, t: GILT });
  let who = 0;
  for (const [y, r] of [[-10.2, 1.7], [-9, 3.5]] as const) {
    p.hoop(0, y + 0.05, r, r * 0.17, 0.2, { h: 0.4, a: 0.3, t: GILT });
    p.hoop(0, y, r, r * 0.17, 0.13, { h: 1, a: 0.8, t: GILT });
    for (const s of [-1, 1]) p.line([[0, y - 1.1], [s * r, y]], 0.07, { h: 1, a: 0.6, t: GILT });
    const n = r > 2 ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      const x = u * r;
      const dy = y + Math.sqrt(1 - u * u) * r * 0.16;
      const l = 0.5 + ((i * 5) % 3) * 0.32;
      p.line([[x, dy], [x, dy + l]], 0.045, { h: 1, a: 0.9, t: SILK });
      parcel(p, x, dy + l + 0.56, 0.58, 0.8, GUESTS[who++ % GUESTS.length]);
      const q = new Path2D();
      q.rect(x - 0.5, dy, 1, l + 1.2);
      p.slacken(q, dy, dy + l + 1.1, 0.75);
      if (i % 2) {
        lamp(p, x, dy - 0.3, 1.2, 0.8);
        if (r > 2) p.rect(x - 0.07, dy - 0.4, 0.14, 0.4, { h: 0.9, a: 0.9, t: LINEN });
      }
    }
  }
  // Wings, and the broom.
  under(p, 2.9, -0.2, 2.2);
  for (let i = 0; i < 40; i++) {
    const u = p.rng.range(-1, 1);
    const y = -0.35 - (1 - Math.abs(u)) * 1.7 * p.rng.next();
    const t = [SILK, MARBLE_ROSE, SHELL, SLATE, SILK][i % 5] ?? SILK;
    p.at(2.9 + u * 1.9, y, () => {
      const q = new Path2D();
      q.moveTo(0, 0);
      q.bezierCurveTo(0.2, -0.5, 0.7, -0.62, 0.86, -0.3);
      q.bezierCurveTo(0.9, 0, 0.6, 0.16, 0, 0);
      p.at(0.03, 0.07, () => p.fill(q, { a: 0.16 }, 0.5));
      p.fill(q, { h: 0.7 + (i % 3) * 0.12, a: 0.56 + (i % 5) * 0.09, t });
      for (const v of [-0.34, -0.18, -0.04]) p.line([[0, 0], [0.74, v]], 0.025, { h: 0.4, a: 0.36 });
      p.oval(0.58, -0.28, 0.09, 0.09, { a: 0.26 });
    }, p.rng.range(-0.7, 0.5), u > 0 ? 1 : -1);
  }
  p.line([[-3.9, -7.2], [-2.9, -1.7]], 0.15, { h: 0.95, a: 0.56, t: OAK });
  p.poly([[-3.1, -1.9], [-2.7, -1.96], [-2.1, -0.3], [-3.2, -0.2]], { h: 0.8, a: 0.52, t: OAK });
  for (let i = 0; i < 6; i++) p.line([[-2.95 + i * 0.05, -1.7], [-3.1 + i * 0.18, -0.25]], 0.035, { h: 0.4, a: 0.28 });
  p.line([[-3.1, -1.6], [-2.6, -1.68]], 0.08, { h: 1, a: 0.9, t: SILK });
};

/** Left at midnight, or a little after. */
export const slipper = (p: Pad): void => {
  p.wash("C", -2.2, 0.06, 0.9, 0.2, 0, 0.6);
  const q = new Path2D();
  q.moveTo(-2.9, -0.62);
  q.quadraticCurveTo(-2.5, -0.5, -2.3, -0.24);
  q.quadraticCurveTo(-1.9, -0.2, -1.5, 0.02);
  q.lineTo(-2.2, 0.04);
  q.quadraticCurveTo(-2.5, -0.06, -2.78, -0.26);
  q.lineTo(-2.84, 0.04);
  q.lineTo(-2.92, 0.04);
  q.closePath();
  p.fill(q, { h: 0.95, a: 0.6, t: SHELL });
  p.line([[-2.84, -0.58], [-2.46, -0.42], [-2.26, -0.2]], 0.045, { h: 1, a: 0.86 });
  p.oval(-1.86, -0.17, 0.09, 0.07, { h: 1, a: 0.9, t: SILK });
};
