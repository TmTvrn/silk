import { sheet } from "../paint/ornaments.ts";
import type { Pad } from "../paint/pad.ts";
import { BLUING, IRON, LIME, LINEN, OAK, SHELL, SILK, SLATE, SOOT } from "../paint/pigments.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp, room, under } from "../paint/stage.ts";

/** A stack of folded silk: every edge is square, because she squared it. */
function folded(p: Pad, x: number, y: number, n: number, seed: number): void {
  for (let k = 0; k < n; k++) {
    const w = 1.42 - ((k * 7 + seed) % 3) * 0.07;
    const q = new Path2D();
    q.roundRect(x, y - 0.42 - k * 0.38, w, 0.34, 0.15);
    p.fill(q, { h: 0.85, a: 0.76 - k * 0.03, t: [LINEN, LINEN, BLUING, SHELL][(seed + k) % 4] ?? LINEN });
    p.line([[x + 0.1, y - 0.18 - k * 0.38], [x + w - 0.1, y - 0.18 - k * 0.38]], 0.035, { h: 0.4, a: 0.4 }, 0.8);
    if ((seed + k) % 4 === 2) p.line([[x + w * 0.5, y - 0.4 - k * 0.38], [x + w * 0.5, y - 0.1 - k * 0.38]], 0.12, { a: 0.5, t: SHELL }, 0.8);
  }
}

/** Linen: silk folded to the ceiling, an ironing board, somebody tucked into a drawer. */
export const cupboard: Picture = (p) => {
  room(p, { h: 0.3, a: 0.42, t: BLUING }, { h: 0.4, a: 0.44, t: OAK });
  for (let i = 0; i < 9; i++) p.rect(-1.5 + i * 0.36, -11, 0.05, 9.1, { h: 0.2, a: 0.26 });
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -4.9 : 1.5;
    p.rect(x0, -11.6, 3.4, 11.3, { h: 0.6, a: 0.26, t: SLATE });
    // The side of the press that you can see, going away from you.
    p.rect(s < 0 ? -1.5 : 1.32, -11.6, 0.18, 9.9, { h: 0.42, a: 0.36 });
    for (let r = 0; r < 5; r++) {
      const y = -9.6 + r * 1.9;
      p.rect(x0 + 0.1, y - 1.75, 3.2, 1.75, { h: 0.12, a: 0.13 });
      p.fade("C", x0 + 0.1, y - 1.75, 3.2, 0.8, 0, 0.7, 0);
      if (s < 0 && r > 3) continue;
      for (let c = 0; c < 2; c++) folded(p, x0 + 0.17 + c * 1.6, y, 3 + ((r * 3 + c * 2 + s) & 1), r * 5 + c * 3 + s + 1);
      p.rect(x0, y, 3.4, 0.14, { h: 0.95, a: 0.46 });
      p.rect(x0 + 1.4, y + 0.02, 0.5, 0.1, { h: 1, a: 0.62, t: LINEN });
    }
  }
  // The drawer, pulled out. Whoever is in it is in life/: they breathe.
  under(p, -3, -0.1, 2.4);
  p.rect(-4.95, -1.95, 3.6, 1.6, { h: 0.8, a: 0.42, t: OAK });
  p.rect(-4.75, -1.75, 3.2, 1.2, { h: 0.6, a: 0.34 });
  p.oval(-3.15, -1.15, 0.2, 0.12, { h: 1, a: 0.8, t: IRON });
  p.poly([[-4.8, -2], [-1.5, -2], [-1.7, -2.4], [-4.6, -2.4]], { h: 0.1, a: 0.08, t: SOOT });
  // The board and the iron.
  under(p, 2.9, -0.2, 2);
  for (const s of [-1, 1]) p.line([[2.8 - s * 1.1, -0.3], [2.8 + s * 1.1, -3.1]], 0.12, { h: 0.9, a: 0.5, t: OAK });
  const board = new Path2D();
  board.roundRect(0.9, -3.5, 4, 0.4, 0.2);
  p.fill(board, { h: 0.95, a: 0.8, t: LINEN });
  p.at(0, 0.24, () => p.fill(board, { h: 0.4, a: 0.3 }, 0.35));
  sheet(p, 3.1, -3.3, 1.6, 2.1, 0.7, { t: SILK, slack: 0.7 });
  const iron = new Path2D();
  iron.moveTo(1.1, -3.5);
  iron.quadraticCurveTo(1.5, -4.05, 2.2, -4.06);
  iron.lineTo(2.62, -4.02);
  iron.lineTo(2.7, -3.5);
  iron.closePath();
  p.fill(iron, { h: 0.9, a: 0.3, t: IRON });
  p.line([[1.14, -3.52], [2.7, -3.52]], 0.08, { h: 1, a: 0.7, t: IRON });
  p.line([[1.8, -4.05], [1.95, -4.42], [2.55, -4.38], [2.5, -4.02]], 0.12, { h: 0.9, a: 0.34, t: OAK });
  // One slip of paper, pinned where the maid would see it.
  p.rect(-0.7, -7.3, 0.7, 0.9, { h: 0.7, a: 0.62, t: LIME });
  for (let i = 0; i < 4; i++) p.rect(-0.6, -7.1 + i * 0.16, 0.5 - (i % 3) * 0.08, 0.035, { a: 0.24 });
  p.fade("E", -1.5, -11, 3, 9.1, 1, 0.12, 0.2);
  lamp(p, 0.2, -8.6, 3.6, 0.7);
};

/** One sock. There ought to be five more. */
export const sock = (p: Pad): void => {
  p.at(1.9, 0.1, () => {
    p.line([[-0.8, -0.06], [0, 0], [0.24, 0.12]], 0.34, { h: 0.9, a: 0.4, t: BLUING });
    p.line([[0.2, 0.06], [0.36, 0.5], [0.44, 0.86]], 0.32, { h: 0.95, a: 0.5, t: SHELL });
    p.line([[-0.86, -0.2], [-0.84, 0.1]], 0.12, { h: 1, a: 0.66, t: LINEN });
    p.line([[0.24, 0.3], [0.5, 0.26]], 0.07, { a: 0.36, t: BLUING });
  });
};
