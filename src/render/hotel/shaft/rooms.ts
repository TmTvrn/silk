import { GUESTS, parcel } from "../paint/guests.ts";
import { branch, cradle, pot, sheet, shine, star } from "../paint/ornaments.ts";
import type { Ink, Pad } from "../paint/pad.ts";
import { cobweb, strand } from "../paint/surfaces.ts";

/** The rooms you can see into through the shaft wall. */
export type Room = (p: Pad, x0: number, ceil: number, floor: number) => void;

const WOOD: Ink = { h: 0.55, a: 0.13 };
const EDGE: Ink = { h: 0.85, a: 0.22 };

/** A tall window with the moon in it. */
const pane = (p: Pad, x: number, ceil: number, w: number, light: number): void => {
  p.rect(x - 0.25, ceil + 2.4, w + 0.5, 6, EDGE);
  p.rect(x, ceil + 2.65, w, 5.5, { h: 0.05, a: 0.5, e: 0 });
  p.wash("C", x + w / 2, ceil + 5, w * 0.8, 4, 1, light);
  for (let i = 1; i < 3; i++) p.rect(x + (w * i) / 3 - 0.05, ceil + 2.65, 0.1, 5.5, EDGE);
  p.rect(x, ceil + 5, w, 0.1, EDGE);
};

export const bedroom: Room = (p, x0, ceil, floor) => {
  p.rect(x0 + 2.4, floor - 3.9, 0.4, 2.8, WOOD);
  p.rect(x0 + 2.6, floor - 2.7, 6.2, 1.5, { h: 0.6, a: 0.2 });
  p.rect(x0 + 2.8, floor - 3.2, 1.6, 0.6, { h: 0.8, a: 0.3 });
  p.rect(x0 + 10.4, floor - 3, 1.5, 1.9, WOOD);
  p.wash("E", x0 + 11.1, floor - 4.4, 5.2, 5, 1, 0.42);
  p.poly([[x0 + 10.6, floor - 4.9], [x0 + 11.6, floor - 4.9], [x0 + 11.95, floor - 3.8], [x0 + 10.25, floor - 3.8]], { h: 0.7, a: 0.5, e: 0.75 });
  pane(p, x0 + 5, ceil, 2.6, 0.4);
};
export const windowed: Room = (p, x0, ceil) => {
  pane(p, x0 + 2, ceil, 2.2, 0.55);
  pane(p, x0 + 6.4, ceil, 2.2, 0.55);
  pane(p, x0 + 10.8, ceil, 2.2, 0.4);
};
export const musicRoom: Room = (p, x0, ceil, floor) => {
  p.rect(x0 + 3, floor - 4.4, 5, 3.3, WOOD);
  p.rect(x0 + 2.7, floor - 3, 5.6, 0.5, EDGE);
  p.rect(x0 + 3.2, floor - 2.9, 4.6, 0.18, { h: 0.9, a: 0.5 });
  sheet(p, x0 + 10, floor - 4.4, 3.4, 3.4, 0.3);
  for (const [fx, fy, w, h] of [[3.6, 3, 1.4, 1.9], [5.8, 2.7, 1.9, 1.4], [10.6, 2.8, 1.6, 2.1]] as const) {
    p.rect(x0 + fx, ceil + fy, w, h, EDGE);
    p.rect(x0 + fx + 0.16, ceil + fy + 0.16, w - 0.32, h - 0.32, { h: 0.4, a: 0.1 });
  }
  p.wash("E", x0 + 5.4, floor - 5, 3.2, 3, 1, 0.24);
};
export const shelves = (sacs: boolean): Room => (p, x0, ceil, floor) => {
  for (let y = ceil + 2.6; y < floor - 1.4; y += 2.1) {
    p.rect(x0 + 1.6, y, 9, 0.2, EDGE);
    if (sacs) continue;
    for (let x = x0 + 1.9; x < x0 + 9.6; x += p.rng.range(1.2, 1.7)) {
      const n = 1 + Math.floor(p.rng.next() * 4);
      for (let k = 0; k < n; k++) p.rect(x, y - 0.32 - k * 0.34, 1.05, 0.28, { h: 0.7, a: 0.36 - k * 0.02 });
    }
  }
  for (const x of [1.6, 4.6, 7.6, 10.5]) p.rect(x0 + x, ceil + 2, 0.2, floor - ceil - 3.1, WOOD);
  if (sacs) for (let i = 0; i < 9; i++) parcel(p, x0 + 2.3 + p.rng.next() * 8, ceil + 2.1 + Math.floor(p.rng.next() * 4) * 2.1, 0.5, 0.42, GUESTS[i]);
  else p.wash("E", x0 + 13, ceil + 3, 4, 5, 1, 0.3);
  cobweb(p, x0 + 0.2, ceil + 0.1, 3.4, 0.1, 1.45, 0.4);
};
export const laundry: Room = (p, x0, ceil, floor) => {
  p.line([[x0, ceil + 2], [x0 + 8, ceil + 2.7], [x0 + 19, ceil + 2]], 0.05, EDGE);
  for (const [x, w, h] of [[1.2, 3.4, 5], [5.2, 2.4, 4], [8.6, 4, 5.4]] as const) sheet(p, x0 + x, ceil + 2.4, w, h, 0.36);
  p.oval(x0 + 14.5, floor - 2.4, 1.5, 1.4, { h: 0.6, a: 0.2 });
  p.oval(x0 + 14.5, floor - 2.4, 1, 0.94, { h: 0.1, a: 0.06, e: 0.2 });
};
export const scullery: Room = (p, x0, ceil, floor) => {
  p.rect(x0 + 1.8, floor - 4.2, 7.2, 3.1, { h: 0.6, a: 0.14 });
  for (const x of [2.3, 5.7]) {
    const q = new Path2D();
    q.roundRect(x0 + x, floor - 3.6, 2.8, 1.8, 0.2);
    p.fill(q, { h: 0.2, a: 0.1, e: 0 });
    shine(p, q, x0 + x + 1.4, floor - 1.9, 2, 1.5, x < 3 ? 0.95 : 0.3);
    p.stroke(q, 0.1, EDGE);
  }
  p.wash("E", x0 + 4, floor - 3, 5, 4, 1, 0.22);
  p.line([[x0 + 1, ceil + 2.2], [x0 + 15, ceil + 2.2]], 0.1, EDGE);
  for (let i = 0; i < 7; i++) pot(p, x0 + 1.8 + i * 1.9, ceil + 2.2, 0.5 + p.rng.next() * 0.3, i % 2 === 0);
  p.rect(x0 + 11, floor - 3.2, 5, 0.3, EDGE);
  for (const x of [11.5, 15.2]) p.rect(x0 + x, floor - 2.9, 0.3, 1.8, WOOD);
};
export const glasshouse: Room = (p, x0, ceil, floor) => {
  for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) p.rect(x0 + 0.6 + i * 2, ceil + 0.5 + k * 2.4, 1.86, 2.26, { h: 0.3, a: 0.34 + p.rng.next() * 0.2, e: 0.1 * p.rng.next() });
  branch(p, x0 + 6, floor - 1.6, -1.6, 7, 0.44, 0.5);
  for (const x of [3.4, 6, 11]) p.poly([[x0 + x - 0.8, floor - 2.4], [x0 + x + 0.8, floor - 2.4], [x0 + x + 0.55, floor - 1.1], [x0 + x - 0.55, floor - 1.1]], { h: 0.7, a: 0.2, e: 0 });
};
export const dormitory: Room = (p, x0, ceil, floor) => {
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    const x = x0 + 2 + i * 2.8;
    const y = floor - 2.6 - r * 3.4;
    p.line([[x - 0.9, y], [x, y - 1.6], [x + 0.9, y]], 0.03, { h: 0.9, a: 0.4 });
    cradle(p, x, y, 0.95, 0.36 - r * 0.06);
  }
  p.wash("E", x0 + 9, floor - 4, 6, 4, 1, 0.2);
  for (let i = 0; i < 9; i++) star(p, x0 + 1.5 + i * 2, ceil + 1.6 + (i % 3) * 0.3, 0.2, { h: 0.8, a: 0.4 });
};
export const spoolStore: Room = (p, x0, ceil, floor) => {
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) {
    const x = x0 + 1.4 + i * 2.05;
    const y = ceil + 2.2 + r * 2.4;
    p.rect(x - 0.55, y - 0.9, 1.1, 0.16, EDGE);
    p.rect(x - 0.55, y + 0.7, 1.1, 0.16, EDGE);
    p.oval(x, y, 0.42, 0.74, { h: 0.7, a: p.rng.range(0.28, 0.5) });
    strand(p, x, y, x0 - 0.5, y + p.rng.range(-3, 3), 0.3, 0.025, 0.5);
  }
  p.wash("E", x0 + 10, floor - 6, 7, 6, 1, 0.16);
};
export const loft: Room = (p, x0, ceil, floor) => {
  p.rect(x0, ceil, 19, floor - ceil, { h: 0.4, a: 0.6, e: 0.05 });
  p.wash("E", x0 + 9, floor - 1, 12, 5, 1, 0.26);
  for (let i = 0; i < 6; i++) p.line([[x0 + i * 3.6, floor], [x0 + i * 3.6 + 5, ceil]], 0.4, { h: 0.7, a: 0.1, e: 0 });
  p.rect(x0, floor - 1.3, 19, 1.3, { h: 0.6, a: 0.12, e: 0 });
  for (const x of [5, 6.4, 13]) p.rect(x0 + x, floor - 3.6, 0.9, 2.4, { h: 0.7, a: 0.1, e: 0 });
};
