import { shine } from "../paint/ornaments.ts";
import type { Pad } from "../paint/pad.ts";
import { BRASS, DAMP, LINEN, MARBLE, OAK, SHELL, SOOT, VERDIGRIS, WALNUT } from "../paint/pigments.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp, room, under } from "../paint/stage.ts";
import { cobweb, tendril } from "../paint/surfaces.ts";
import { suitcase } from "../paint/traces.ts";

/** Where the hooks are: seven across, four down. */
export const hookAt = (row: number, col: number): [number, number] => [-2.64 + col * 0.88, -9.01 + row * 1.2];

/** Reception: a wall of keys with one hook empty, a bell, a book under a web. */
export const reception: Picture = (p) => {
  room(p, { h: 0.3, a: 0.44, t: VERDIGRIS }, { h: 0.4, a: 0.42, t: MARBLE });
  // Marble squares, running away under the desk.
  for (let i = 0; i < 10; i++) if (i % 2) p.poly([[-5 + i, 0], [-4 + i, 0], [-3.04 + i * 0.76, -1.9], [-3.8 + i * 0.76, -1.9]], { h: 0.44, a: 0.26, t: DAMP }, 0.9);
  for (const s of [-1, 1]) tendril(p, s * 3.6, -7.6, 2.1, -s, { h: 0.5, a: 0.56, t: BRASS });
  p.rect(-3.36, -9.66, 6.72, 5.42, { h: 0.78, a: 0.34, t: OAK });
  p.rect(-3.1, -9.4, 6.2, 4.9, { h: 0.14, a: 0.18, t: WALNUT });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
    const [x, y] = hookAt(r, c);
    p.rect(x - 0.4, y - 0.14, 0.8, 1.08, { h: 0.34, a: 0.3, t: WALNUT });
    p.rect(x - 0.4, y - 0.14, 0.8, 0.2, { h: 0.24, a: 0.16 });
    p.rect(x - 0.12, y - 0.1, 0.24, 0.08, { h: 0.9, a: 0.62, t: LINEN });
    p.oval(x, y + 0.06, 0.055, 0.055, { h: 1, a: 0.8, t: BRASS });
    // Yours.
    if (r === 1 && c === 5) p.wash("E", x, y + 0.45, 0.6, 0.7, 1, 0.46);
  }
  under(p, 0, -0.3, 5);
  p.rect(-4.7, -3.4, 9.4, 3.1, { h: 0.6, a: 0.34, t: WALNUT });
  for (let i = 0; i < 6; i++) {
    const x = -4.45 + i * 1.52;
    p.rect(x, -2.85, 1.3, 2.15, { h: 0.78, a: 0.4 });
    p.rect(x + 0.12, -2.73, 1.06, 1.91, { h: 0.4, a: 0.25 });
    p.poly([[x + 0.65, -2.6], [x + 1.02, -1.78], [x + 0.65, -0.95], [x + 0.28, -1.78]], { h: 0.62, a: 0.31 });
  }
  p.fade("C", -4.7, -3.4, 9.4, 0.7, 0, 0.55, 0);
  p.rect(-5, -3.75, 10, 0.42, { h: 0.95, a: 0.6, t: MARBLE });
  p.rect(-5, -3.75, 10, 0.07, { h: 1, a: 0.86 });
  // The bell's foot. The bell is in life/, because it is not quite still.
  p.poly([[-3.1, -3.75], [-1.9, -3.75], [-2, -3.95], [-3, -3.95]], { h: 0.8, a: 0.36, t: WALNUT });
  // The guest book: everybody signed in.
  for (const s of [-1, 1]) p.poly([[2.7, -3.85], [2.7 + s * 1.3, -4.05], [2.7 + s * 1.12, -4.5], [2.7, -4.3]], { h: 0.9, a: 0.84, t: LINEN });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) p.line([[2.7 + s * 0.2, -3.98 - i * 0.1], [2.7 + s * (0.7 + ((i * 3) % 4) * 0.1), -4.1 - i * 0.1]], 0.035, { h: 0.5, a: 0.3, t: SOOT });
  cobweb(p, 4.2, -5.7, 2.2, 1.5, 3, 0.9);
  // A bag nobody took up.
  suitcase(p, 3.5, -0.15, 1.5, 1.05, SHELL, 0.4);
  // A shaded lamp, still on.
  p.rect(-4.3, -5.1, 0.12, 1.4, { h: 0.9, a: 0.7, t: BRASS });
  const shade = new Path2D();
  shade.moveTo(-5.05, -4.86);
  shade.quadraticCurveTo(-4.2, -5.02, -3.4, -4.86);
  shade.quadraticCurveTo(-3.62, -5.6, -3.96, -5.76);
  shade.lineTo(-4.5, -5.76);
  shade.quadraticCurveTo(-4.84, -5.6, -5.05, -4.86);
  p.fill(shade, { h: 0.8, a: 0.5, e: 0.5, t: SHELL });
  shine(p, shade, -4.2, -5, 1, 0.7, 0.6);
  lamp(p, -4.2, -4.6, 3.8, 0.8);
};

/** The luggage label came off, at last. */
export const label = (p: Pad): void => {
  p.at(-2.5, 0.2, () => {
    p.poly([[-0.5, -0.24], [0.4, -0.24], [0.62, 0], [0.4, 0.24], [-0.5, 0.24]], { h: 1, a: 0.6, t: LINEN });
    p.oval(0.42, 0, 0.06, 0.06, { h: 0.3, a: 0.1 });
    for (const v of [-0.08, 0.06]) p.rect(-0.4, v, 0.56, 0.04, { a: 0.24 });
    p.line([[0.42, 0], [0.8, -0.16], [0.9, 0.3], [1.1, 0.7]], 0.04, { h: 1, a: 0.6 });
  }, 0.24);
};
