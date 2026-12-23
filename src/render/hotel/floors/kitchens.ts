/** Kitchens: greasy tile, extractor fans with the ranges still lit behind them, copper. */
import { pot, sheet, shine } from "../paint/ornaments.ts";
import { clutch, hole, perch } from "../paint/homes.ts";
import type { Pad } from "../paint/pad.ts";
import { COPPER, IRON, RUST, SOOT, VERDIGRIS, ZINC } from "../paint/pigments.ts";
import { BACK_WIDTH, CX, DARK } from "../paint/sizes.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp, room, under } from "../paint/stage.ts";
import { scullery, shelves } from "../shaft/rooms.ts";
import type { BackWall, Decor } from "./decor.ts";

/** Kitchens: laid for one. */
const picture: Picture = (p) => {
  room(p, { h: 0.3, a: 0.34 }, { h: 0.4, a: 0.34 });
  for (let r = 0; r < 12; r++) for (let c = 0; c < 9; c++) p.rect(-3.76 + c * 0.86 - (r % 2) * 0.4, -10.9 + r * 0.74, 0.8, 0.68, { h: 0.5, a: 0.36 + ((r * 5 + c * 3) % 4) * 0.02 });
  // The range, banked down.
  p.rect(-4.9, -5, 3.4, 4.4, { h: 0.7, a: 0.2 });
  p.rect(-5, -5.3, 3.7, 0.34, { h: 0.95, a: 0.34 });
  const q = new Path2D();
  q.roundRect(-4.4, -4.1, 2.4, 1.7, 0.2);
  p.fill(q, { h: 0.1, a: 0.08 });
  shine(p, q, -3.2, -2.3, 2, 1.7, 0.95);
  for (let i = 0; i < 6; i++) p.rect(-4.3 + i * 0.42, -4.1, 0.09, 1.7, { h: 0.9, a: 0.2, e: 0 });
  lamp(p, -3.2, -3, 2.4, 0.5);
  p.line([[-4.9, -9.6], [4.9, -9.6]], 0.13, { h: 0.95, a: 0.5 });
  for (const [x, r, k] of [[-4, 0.7, 1], [-2.5, 0.56, 0], [-1.2, 0.6, 1], [1.3, 0.52, 1], [2.7, 0.7, 0], [4.2, 0.6, 1]] as const) pot(p, x, -9.6, r, k === 1);
  // A table, a cloth, one chair, one plate.
  under(p, 2.6, -0.1, 3);
  p.rect(4.4, -5.6, 0.22, 5.3, { h: 0.8, a: 0.36 });
  p.rect(3.4, -5.7, 1.4, 0.3, { h: 0.9, a: 0.42 });
  for (let i = 0; i < 3; i++) p.rect(3.55 + i * 0.4, -5.5, 0.12, 2.4, { h: 0.8, a: 0.3 });
  sheet(p, 0.65, -3.1, 3.9, 2.3, 0.86);
  p.oval(2.55, -3.12, 2.02, 0.34, { h: 0.95, a: 0.96 });
  p.oval(2.7, -3.2, 1.12, 0.2, { h: 0.7, a: 0.7 });
  // Leaves, long dry, and the silver cover tipped off them.
  for (let i = 0; i < 5; i++) {
    const x = 2 + i * 0.27;
    p.poly([[x - 0.26, -3.24], [x, -3.62 - (i % 2) * 0.12], [x + 0.3, -3.28], [x, -3.14]], { h: 0.85, a: 0.34 });
  }
  p.at(3.45, -3.7, () => {
    const d = new Path2D();
    d.arc(0, 0, 0.92, Math.PI, 0);
    d.closePath();
    p.fill(d, { h: 0.9, a: 0.8 });
    p.oval(-0.32, -0.42, 0.14, 0.3, { h: 1, a: 1 }, 1, 0.5);
    p.oval(0, -1, 0.14, 0.14, { h: 1, a: 0.95 });
  }, 0.62);
  p.rect(1.02, -4.2, 0.2, 1, { h: 0.9, a: 0.9 });
  lamp(p, 1.12, -4.5, 2.6, 0.9);
};

/** A duct that has come down at one end, and pans on hooks. */
function hang(p: Pad, cx: number): void {
  p.line([[cx - 8.8, 6.8], [cx + 1.4, 5.2]], 1.5, { h: 0.65, a: 0.3 });
  p.line([[cx - 8.8, 6.3], [cx + 1.4, 4.7]], 0.22, { h: 1, a: 0.44 });
  for (let i = 0; i < 5; i++) p.line([[cx - 8 + i * 2.1, 5.9 - i * 0.33], [cx - 7.86 + i * 2.1, 7.4 - i * 0.33]], 0.16, { h: 0.95, a: 0.38 });
  p.oval(cx + 1.5, 5.2, 0.26, 0.74, { h: 0.1, a: 0.08 });
  p.line([[cx - 8.6, 13], [cx + 8.6, 13]], 0.2, { h: 0.9, a: 0.4 });
  for (const [x, r, k] of [[-7, 0.9, 1], [-5.2, 0.7, 0], [-3.7, 0.6, 1], [3.4, 0.7, 1], [5, 0.95, 0], [6.9, 0.8, 1]] as const) pot(p, cx + x, 13.1, r, k === 1);
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.18, a: 0.16 });
    for (let r = 0; r < p.uh / 0.75; r++) {
      for (let x = (r % 2) * 0.62 - 0.62; x < BACK_WIDTH; x += 1.24) {
        if (p.rng.next() < 0.035) continue;
        const v = p.rng.next();
        p.rect(x + 0.04, r * 0.75 + 0.04, 1.16, 0.67, { h: 0.55 + v * 0.1, a: 0.4 + v * 0.1 });
      }
    }
  },
  storey: (p, top, foot, f) => {
    // A flue the height of the building.
    p.rect(CX + 8.2, top - 0.5, 2.6, 14, { h: 0.75, a: 0.3 });
    for (let y = top + 1; y < foot; y += 2.6) p.rect(CX + 8, y, 3, 0.26, { h: 0.95, a: 0.38 });
    const x = CX + ([-1.6, 1.8, -2.4][f] as number);
    const y = top + 6.6;
    const R = f === 1 ? 2.5 : 3.1;
    p.oval(x, y, R + 0.55, R + 0.55, { h: 0.8, a: 0.36 });
    for (let i = 0; i < 16; i++) p.oval(x + Math.cos(i * 0.3927) * (R + 0.28), y + Math.sin(i * 0.3927) * (R + 0.28), 0.1, 0.1, { h: 1, a: 0.5 });
    const hole = new Path2D();
    hole.arc(x, y, R, 0, 7);
    p.fill(hole, DARK);
    shine(p, hole, x + 0.6, y + 1.5, R * 1.7, R * 1.5, [0.78, 0.3, 0.6][f] as number);
    p.within(hole, () => {
      for (let i = 0; i < 5; i++) {
        const a = i * 1.2566 + f;
        p.poly([[x, y], [x + Math.cos(a - 0.12) * R, y + Math.sin(a - 0.12) * R], [x + Math.cos(a + 0.5) * R, y + Math.sin(a + 0.5) * R]], { h: 0.6 - i * 0.04, a: 0.2, e: 0 });
      }
      for (const k of [0.36, 0.7]) p.hoop(x, y, R * k, R * k, 0.07, { h: 0.9, a: 0.3, e: 0 });
    });
    p.oval(x, y, 0.5, 0.5, { h: 0.95, a: 0.4, e: 0 });
    // Pipes, going everywhere except where they should.
    for (const [k, w] of [[1.4, 0.34], [2.1, 0.22], [11.4, 0.4]] as const) {
      p.line([[0, top + k], [CX - 7.6, top + k], [CX - 7, top + k + 0.6], [CX - 7, foot + 1]], w, { h: 0.7, a: 0.32 });
      p.line([[0, top + k - w * 0.2], [CX - 7.6, top + k - w * 0.2]], w * 0.3, { h: 1, a: 0.46 });
    }
    p.rect(0, top - 0.5, BACK_WIDTH, 0.75, { h: 0.7, a: 0.3 });
    p.rect(0, top - 0.6, BACK_WIDTH, 0.16, { h: 0.95, a: 0.4 });
    p.line([[1, top + 1.1], [BACK_WIDTH - 1, top + 1.1]], 0.12, { h: 0.95, a: 0.4 });
    for (let i = 0; i < 9; i++) {
      const px = 2 + i * 2.9 + p.rng.range(-0.5, 0.5);
      const r = p.rng.range(0.5, 0.95);
      const pan = p.rng.next() < 0.5;
      if (Math.abs(px - x) > 1.6) pot(p, px, top + 1.2, r, pan);
    }
  },
  weather: { stains: 40, cracks: 3, of: RUST }
};

export const kitchens: Decor = {
  silk: 0.26, doorSilk: 0.15, cables: true, parcels: false,
  picture, hang, back,
  rooms: [scullery, shelves(true), scullery],
  course: { of: [SOOT, COPPER, VERDIGRIS], rows: 52, bite: 0.6, tone: 0.42, height: 0.66, uneven: 0.12 },
  iron: IRON,
  frame: [ZINC, COPPER],
  homes: [
    hole(18.9, 8.6, 0.55), hole(9.2, 17.6, 0.5), hole(18.2, 35.4, 0.6), hole(20.4, 22.6, 0.4),
    clutch(21.3, 3.3, 0.6), clutch(6, 37.2, 0.6),
    perch(17, 13), perch(14, 26)
  ],
  life: {}
};
