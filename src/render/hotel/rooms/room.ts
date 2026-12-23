/** The rooms you can see into through the shaft wall, if your window is wide enough. */
import type { Rgb } from "../../engine/colour.ts";
import type { Moment } from "../life/life.ts";
import type { Ink, Pad } from "../paint/pad.ts";
import { BRASS, DAY, LINEN, SHELL, WALNUT } from "../paint/pigments.ts";

/** Looking into one of them: `x` measures from the shaft wall, on whichever side it is. */
export interface Beyond extends Moment {
  x: (u: number) => number;
  /** World height of its floor. The ceiling is 11.5 above. */
  foot: number;
  /** Which of all the rooms it is. */
  id: number;
  /** How far above your middle its floor is: they notice you. */
  above: number;
}
export interface Room {
  paint: (p: Pad, x0: number, ceil: number, floor: number) => void;
  /** Who is in, and what they do about it. */
  stir?: (b: Beyond) => void;
}

/** Nobody in there is any darker than this, or any brighter than their eyes. */
export const SHADOW: Rgb = [0.012, 0.012, 0.018];
export const EYES: Rgb = [0.5, 0.52, 0.5];

export const WOOD: Ink = { h: 0.55, a: 0.16, t: WALNUT };
export const EDGE: Ink = { h: 0.85, a: 0.26, t: WALNUT };
export const METAL: Ink = { h: 0.95, a: 0.4, t: BRASS };

/** A tall window with the moon in it, and what is left of its curtains. */
export function pane(p: Pad, x: number, ceil: number, w: number, light: number): void {
  p.rect(x - 0.25, ceil + 2.4, w + 0.5, 6, EDGE);
  p.rect(x, ceil + 2.65, w, 5.5, { h: 0.05, a: 0.46, e: 0, t: DAY });
  p.wash("C", x + w / 2, ceil + 5, w * 0.8, 4, 1, light);
  for (let i = 1; i < 3; i++) p.rect(x + (w * i) / 3 - 0.05, ceil + 2.65, 0.1, 5.5, EDGE);
  p.rect(x, ceil + 5, w, 0.1, EDGE);
  p.line([[x - 0.6, ceil + 2.2], [x + w + 0.6, ceil + 2.2]], 0.12, METAL);
  for (const s of [0, 1]) for (let i = 0; i < 3; i++) {
    const u = s ? x + w + 0.35 - i * 0.22 : x - 0.35 + i * 0.22;
    p.line([[u, ceil + 2.3], [u + (s ? 0.1 : -0.1), ceil + 6], [u + (s ? 0.34 : -0.34), ceil + 9]], 0.24, { h: 0.6 + (i % 2) * 0.2, a: 0.17 + (i % 2) * 0.07, e: 0, t: SHELL });
  }
  // What it lets in, on the floor.
  p.poly([[x + 0.2, ceil + 10.3], [x + w, ceil + 10.3], [x + w - 0.8, ceil + 11.1], [x - 0.6, ceil + 11.1]], { a: 0.4, t: DAY }, 0.6, false);
}

/** A picture on a nail, a little crooked. */
export function frame(p: Pad, x: number, y: number, w: number, h: number, a = 0): void {
  p.at(x + w / 2, y, () => {
    p.line([[-w * 0.3, 0], [0, -0.6], [w * 0.3, 0]], 0.04, { h: 0.9, a: 0.3 });
    p.rect(-w / 2, 0, w, h, { ...METAL, a: 0.3 });
    p.rect(-w / 2 + 0.16, 0.16, w - 0.32, h - 0.32, { h: 0.4, a: 0.1, t: WALNUT });
    p.oval(0, h * 0.44, w * 0.17, h * 0.17, { h: 0.5, a: 0.17, t: LINEN });
    p.oval(0, h * 0.86, w * 0.3, h * 0.26, { h: 0.5, a: 0.14 });
  }, a);
}

/** A table lamp: its foot, and its shade. Whether it is lit is a matter for `lamplight`. */
export function tableLamp(p: Pad, x: number, y: number): void {
  p.rect(x - 0.08, y - 1.3, 0.16, 1.3, METAL);
  p.oval(x, y - 0.06, 0.34, 0.1, METAL);
  p.poly([[x - 0.5, y - 2.3], [x + 0.5, y - 2.3], [x + 0.85, y - 1.15], [x - 0.85, y - 1.15]], { h: 0.7, a: 0.4, e: 0, t: SHELL });
}
