/** One of the small ones does the bedrooms. There is a picture in each of them that will not hang straight. */
import type { Rgb } from "../../engine/colour.ts";
import { habit, ring } from "../life/life.ts";
import { beat, blink, during, little } from "../life/little.ts";
import type { Beyond } from "./room.ts";

const GILT: Rgb = [0.13, 0.11, 0.08];
const CARD: Rgb = [0.03, 0.026, 0.026];
const FACE: Rgb = [0.075, 0.072, 0.07];
const THREAD: Rgb = [0.3, 0.3, 0.32];
/** How far it leans when it is left alone. */
const CROOKED = -0.2;
/** Half as wide, and as tall, as it is. */
const [W, H] = [0.95, 0.72];

/** A picture on a nail at (u, v), and whoever has come to see to it. */
export function valet(b: Beyond, u: number, v: number): void {
  const { s, t, calm, id, x, foot } = b;
  const every = 23;
  const LONG = 11;
  const p = habit(t, every, LONG, 0.3 + id * 0.37);
  const now = p < 0 ? -1 : p * LONG;
  const way = x(1) > x(0) ? 1 : -1;
  // Down; a push, and it goes past, and comes back; a good look at it; up again, content. And then.
  const push = beat(now, 2.2, 3);
  const slips = now > 8.2 ? now - 8.2 : -1;
  const lean = CROOKED * (1 - push) + push * 0.05 * ring(now - 3, 9, 3) * calm + (slips > 0 ? CROOKED * (1 - Math.exp(-5 * slips) * Math.cos(slips * 11 * calm)) : 0);

  const [nx, ny] = [x(u), foot + v + 0.6];
  const [c, k] = [Math.cos(lean * way), Math.sin(lean * way)];
  const at = (px: number, py: number): [number, number] => [nx + px * c - py * k, ny + px * k + py * c];
  const bar = (x0: number, y0: number, x1: number, y1: number, r: number, colour: Rgb, rim = 0.5): void => {
    const [ax, ay] = at(x0, y0);
    const [bx, by] = at(x1, y1);
    s.limb(ax, ay, bx, by, r, r, colour, rim, rim * 0.6);
  };
  const [top, low] = [-0.6, -0.6 - H * 2];
  for (const o of [-1, 1]) s.line(nx, ny, ...at(o * W * 0.6, top), 0.02, 0.02, THREAD, 0.6);
  bar(-W * 0.5, (top + low) / 2, W * 0.5, (top + low) / 2, H * 0.78, CARD, 0);
  bar(0, low + 0.42, 0, low + 0.5, 0.3, FACE, 0);
  bar(0, low + 0.94, 0, low + 0.96, 0.19, FACE, 0);
  for (const o of [-1, 1]) bar(o * W, top, o * W, low, 0.085, GILT);
  for (const y of [top, low]) bar(-W, y, W, y, 0.085, GILT);
  if (now < 0) return;

  const drop = beat(now, 0.2, 1.6) - beat(now, 6.2, 7.6);
  if (drop < 0.01) return;
  const back = during(now, 3.7, 5, 0.4);
  const nod = during(now, 5.2, 5.5, 0.16) + during(now, 5.75, 5.95, 0.16);
  const side = u + 1.75 + back * 0.6;
  const y = foot + v + 3.2 - drop * 4.4;
  const reach = during(now, 1.8, 3.2, 0.25);
  s.line(x(u + 1.9), foot + 11.4, x(side), y + 1, 0.02, 0.02, THREAD, 0.5);
  const [hx, hy] = at(W * way, (top + low) / 2);
  little(s, {
    x: x(side), y, k: 1.05, dir: way * (nod > 0.1 ? 0 : -0.8), tilt: way * (back * -0.24 + reach * 0.1), low: nod * 0.4, wide: blink(t, id) * (1 - back * 0.35),
    hands: reach > 0.05 ? [x(side - 0.4) + (hx - x(side - 0.4)) * reach, y + 0.5 + (hy + 0.2 - y - 0.5) * reach, x(side - 0.4) + (hx - x(side - 0.4)) * reach, y + 0.4 + (hy - 0.2 - y - 0.4) * reach] : undefined
  });
}
