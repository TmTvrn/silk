/** Linen: whitewashed boards and washing, storey after storey of it. */
import { sheet } from "../paint/ornaments.ts";
import { clutch, hole, perch } from "../paint/homes.ts";
import type { Pad, Pts } from "../paint/pad.ts";
import { BLUING, LIME, ZINC } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp, room, under } from "../paint/stage.ts";
import { bedroom, laundry, shelves } from "../shaft/rooms.ts";
import type { BackWall, Decor } from "./decor.ts";

/** Linen: silk folded to the ceiling, an ironing board, somebody tucked into a drawer. */
const picture: Picture = (p) => {
  room(p, { h: 0.3, a: 0.4 }, { h: 0.4, a: 0.42 });
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -4.9 : 1.5;
    p.rect(x0, -11.6, 3.4, 11.3, { h: 0.6, a: 0.24 });
    for (let r = 0; r < 5; r++) {
      const y = -9.6 + r * 1.9;
      p.rect(x0 + 0.1, y - 1.75, 3.2, 1.75, { h: 0.12, a: 0.14 });
      if (s < 0 && r > 3) continue;
      for (let c = 0; c < 2; c++) {
        const n = 3 + ((r * 3 + c * 2 + s) & 1);
        for (let k = 0; k < n; k++) {
          const q = new Path2D();
          q.roundRect(x0 + 0.17 + c * 1.6, y - 0.42 - k * 0.38, 1.42 - ((k * 7 + c + r) % 3) * 0.07, 0.34, 0.15);
          p.fill(q, { h: 0.85, a: 0.8 - k * 0.03 });
        }
      }
      p.rect(x0, y, 3.4, 0.14, { h: 0.95, a: 0.44 });
    }
  }
  // The drawer, pulled out, and who is in it.
  under(p, -3, -0.1, 2.4);
  p.rect(-4.95, -1.95, 3.6, 1.6, { h: 0.8, a: 0.42 });
  p.rect(-4.75, -1.75, 3.2, 1.2, { h: 0.6, a: 0.34 });
  p.oval(-3.15, -1.15, 0.2, 0.12, { h: 1, a: 0.95 });
  p.poly([[-4.8, -2], [-1.5, -2], [-1.7, -2.4], [-4.6, -2.4]], { h: 0.1, a: 0.1 });
  p.oval(-3.1, -2.4, 1.35, 0.42, { h: 0.8, a: 0.85 });
  p.oval(-3.9, -2.75, 0.46, 0.44, { h: 0.95, a: 1 });
  for (const o of [-0.16, 0.12]) p.line([[-3.98 + o, -2.72], [-3.86 + o, -2.7]], 0.06, { h: 0.1, a: 0.05 });
  p.poly([[-3.5, -2.9], [-1.7, -2.7], [-1.5, -1.6], [-2.6, -1.4], [-3.6, -1.9]], { h: 0.7, a: 0.7 });
  // The board and the iron.
  under(p, 2.9, -0.2, 2);
  p.line([[1.7, -0.3], [3.9, -3.1]], 0.12, { h: 0.9, a: 0.62 });
  p.line([[3.9, -0.3], [1.7, -3.1]], 0.12, { h: 0.9, a: 0.62 });
  const board = new Path2D();
  board.roundRect(0.9, -3.5, 4, 0.4, 0.2);
  p.fill(board, { h: 0.95, a: 0.86 });
  sheet(p, 3.1, -3.3, 1.6, 2.1, 0.7);
  p.poly([[1.2, -3.5], [2.7, -3.5], [2.6, -3.95], [1.9, -4.1]], { h: 0.9, a: 0.36 });
  p.line([[1.9, -4.15], [2.1, -4.45], [2.6, -4.4], [2.55, -3.95]], 0.11, { h: 0.9, a: 0.3 });
  p.line([[0, -12], [0.2, -9.4]], 0.05, { h: 0.9, a: 0.5 });
  lamp(p, 0.2, -9.1, 3.4);
};

/** Sheets, pegged right across like sails. */
function hang(p: Pad, cx: number): void {
  p.line([[cx - 8.6, 2.2], [cx, 3.6], [cx + 8.6, 2.6]], 0.07, { h: 0.95, a: 0.6 });
  sheet(p, cx - 8, 2.4, 5.4, 6.4, 0.56, 0.6, 0.94);
  sheet(p, cx + 3.4, 3.1, 4.6, 4.6, 0.5, -0.4, 0.94);
  p.line([[cx - 8.6, 12.4], [cx + 1, 14.2], [cx + 8.6, 12.8]], 0.07, { h: 0.95, a: 0.6 });
  sheet(p, cx + 1.4, 13.8, 6.4, 7.2, 0.58, -0.7, 0.94);
  sheet(p, cx - 7.6, 12.8, 3, 4.4, 0.48, 0.3, 0.94);
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.5, a: 0.44 });
    for (let x = 0; x < BACK_WIDTH; x += 0.62) p.rect(x, -1, 0.07, p.uh + 2, { h: 0.2, a: 0.24 });
  },
  storey: (p, top, foot, f) => {
    for (const s of [-1, 1]) {
      const x = CX + s * 6.6;
      p.rect(x - 1.3, top + 2, 2.6, 8.6, { h: 0.7, a: 0.5 });
      p.rect(x - 1.05, top + 2.25, 2.1, 8.1, { h: 0.12, a: 0.13 });
      for (let y = top + 2.7; y < top + 10; y += 0.62) p.rect(x - 1.05, y, 2.1, 0.36, { h: 0.6, a: 0.36 });
    }
    p.rect(0, top - 0.3, BACK_WIDTH, 0.6, { h: 0.7, a: 0.42 });
    p.rect(0, top - 0.42, BACK_WIDTH, 0.18, { h: 0.95, a: 0.54 });
    p.rect(CX - 12.6, top - 0.5, 1.5, 14, { h: 0.8, a: 0.36 });
    p.rect(CX - 12.8, foot - 6, 1.9, 0.5, { h: 1, a: 0.44 });
    const lines = ([[[3.2, 1.7], [2.6, 7.4]], [[4.6, 2.2], [1.8, 7.9]], [[2.2, 1.6], [3.4, 6.9]]] as const satisfies readonly Pts[])[f] ?? [];
    lines.forEach(([dx, dy], k) => {
      const y = top + dy;
      p.line([[0, y - 0.6], [CX, y + 0.35], [BACK_WIDTH, y - 0.4]], 0.05, { h: 0.9, a: 0.6 });
      let x = dx + k;
      while (x < BACK_WIDTH - 3) {
        const w = p.rng.range(2.6, 5.2);
        sheet(p, x, y, w, p.rng.range(3.2, 4.9), p.rng.range(0.5, 0.64), p.rng.range(-0.25, 0.25));
        x += w + p.rng.range(0.3, 1.7);
      }
    });
  },
  weather: { stains: 12, cracks: 4, of: BLUING }
};

export const linen: Decor = {
  silk: 0.22, doorSilk: 0.1, cables: true, parcels: false,
  picture, hang, back,
  rooms: [laundry, shelves(false), bedroom],
  course: { of: [LIME, BLUING, LIME], rows: 60, bite: 0.7, tone: 0.46, height: 0.6, uneven: 0.1 },
  iron: ZINC,
  frame: [LIME, BLUING],
  homes: [
    hole(7.4, 8.9, 0.7), hole(20.6, 22.6, 0.7), hole(20.6, 30.2, 0.6),
    clutch(4.9, 14, 0.6), clutch(23, 27, 0.6),
    perch(14, 0), perch(10, 26)
  ],
  life: {}
};
