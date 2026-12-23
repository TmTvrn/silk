/** Nursery: papered with stars, padded with silk, a night light every so often. */
import { cradle, sheet, shine, star } from "../paint/ornaments.ts";
import { clutch, hole, perch } from "../paint/homes.ts";
import type { Pad } from "../paint/pad.ts";
import { BLUING, SHELL, SOOT, ZINC } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp, room, under } from "../paint/stage.ts";
import { ledge, round } from "../paint/surfaces.ts";
import { dormitory, shelves } from "../shaft/rooms.ts";
import type { BackWall, Decor } from "./decor.ts";

/** Nursery: twenty-five cradles. One has been climbed out of. */
const picture: Picture = (p) => {
  room(p, { h: 0.3, a: 0.24 }, { h: 0.4, a: 0.26 });
  for (let i = 0; i < 16; i++) star(p, p.rng.range(-3.5, 3.5), p.rng.range(-10.8, -8.2), 0.16, { h: 0.6, a: 0.44 });
  // Four rows of six, nearest last.
  for (let r = 0; r < 4; r++) {
    const k = 0.62 + r * 0.13;
    const y = -8 + r * 1.62 + r * r * 0.06;
    for (let c = 0; c < 6; c++) {
      const x = (c - 2.5) * 1.62 * k;
      for (const o of [-1, 1]) p.line([[x + o * 0.66 * k, y], [x + o * 0.1, y - 1.5 * k]], 0.03, { h: 1, a: 0.6 }, 0.8);
      p.line([[x, y - 1.5 * k], [x, -12]], 0.025, { h: 1, a: 0.5 }, 0.45);
      cradle(p, x, y, 0.68 * k, 0.52 + r * 0.09);
      p.oval(x, y + 0.04, 0.42 * k, 0.12 * k, { h: 0.9, a: 0.7 });
    }
  }
  lamp(p, -3.9, -3, 3.4, 0.7);
  p.rect(-4.02, -3, 0.24, 1, { h: 0.9, a: 0.8 });
  p.rect(-4.4, -2, 1, 1.5, { h: 0.7, a: 0.3 });
  // Number twenty-five.
  under(p, 2.9, -0.35, 1.9);
  const blanket = new Path2D();
  blanket.moveTo(2.9, -1);
  blanket.bezierCurveTo(2, -0.2, 1.7, -0.6, 1.1, -0.2);
  blanket.lineTo(0.6, 0.2);
  blanket.lineTo(2.2, 0.2);
  blanket.bezierCurveTo(3.5, -0.3, 3.6, -0.8, 2.9, -1);
  p.fill(blanket, { h: 0.7, a: 0.9 });
  p.line([[2.6, -0.5], [1.7, 0], [1.2, 0.2]], 0.1, { h: 0.4, a: 0.62 });
  cradle(p, 3.05, -1.35, 1.35, 0.9, 2.5);
  for (const o of [0, 0.5]) p.line([[4.1, -2.1 + o * 0.2], [4.4 + o, -3.4], [4.1 + o, -4.4]], 0.04, { h: 1, a: 0.9 });
  p.wash("E", 2.7, -1, 2.6, 1.8, 1, 0.16);
};

/** Its blanket did not stop at the door. */
function spill(p: Pad): void {
  const q = new Path2D();
  q.moveTo(0.62, -0.2);
  q.bezierCurveTo(0.5, 0.5, 0.75, 1, 0.3, 1.5);
  q.lineTo(1.55, 1.5);
  q.bezierCurveTo(1.5, 1, 2, 0.4, 2.2, -0.2);
  q.closePath();
  p.fill(q, { h: 0.95, a: 0.9 });
  p.line([[1.1, -0.1], [1.2, 0.6], [0.85, 1.5]], 0.09, { h: 0.5, a: 0.6 });
  p.line([[1.7, -0.1], [1.5, 0.6], [1.3, 1.5]], 0.09, { h: 0.5, a: 0.6 });
}

/** Mobiles, turning over nobody. */
function hang(p: Pad, cx: number): void {
  for (const [x, y, s] of [[-5.4, 4, 1], [5, 9.6, 0.9], [-4.6, 15.6, 0.7]] as const) {
    p.line([[cx + x, -1], [cx + x, y]], 0.05, { h: 0.9, a: 0.7 });
    p.line([[cx + x - 2 * s, y + 0.25], [cx + x, y], [cx + x + 2 * s, y - 0.2]], 0.1, { h: 0.9, a: 0.42 });
    for (let i = -2; i <= 2; i++) {
      const l = 1.1 + ((i * i * 3) % 4) * 0.42;
      const mx = cx + x + i * s;
      p.line([[mx, y], [mx, y + l]], 0.035, { h: 0.9, a: 0.66 });
      if (i % 2) {
        const q = new Path2D();
        q.arc(mx, y + l + 0.4, 0.46 * s, 0.7, 5.2);
        q.quadraticCurveTo(mx - 0.1, y + l + 0.4, mx + 0.36 * s, y + l + 0.7);
        p.fill(q, { h: 0.85, a: 0.72 });
      } else star(p, mx, y + l + 0.4, 0.42 * s, { h: 0.85, a: 0.76 });
    }
  }
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.4, a: 0.34 });
    for (let x = 0; x < BACK_WIDTH; x += 1.4) p.rect(x, -1, 0.7, p.uh + 2, { h: 0.42, a: 0.37 });
    for (let i = 0; i < 90; i++) star(p, p.rng.range(0, BACK_WIDTH), p.rng.range(0.3, p.uh - 0.3), p.rng.range(0.1, 0.24), { h: 0.6, a: 0.62 }, 0.9);
  },
  storey: (p, top, foot, f) => {
    p.rect(0, foot - 3.4, BACK_WIDTH, 3.4, { h: 0.5, a: 0.3 });
    for (let x = 0; x < BACK_WIDTH; x += 1.1) p.rect(x, foot - 3.2, 0.1, 3, { h: 0.2, a: 0.16 });
    p.rect(0, foot - 3.55, BACK_WIDTH, 0.24, { h: 0.85, a: 0.46 });
    for (let k = -1; k <= 1; k++) {
      const x = CX + k * 5.6;
      const q = round(x, top + 2.4, foot - 3.6, 2);
      p.fill(round(x, top + 2.1, foot - 3.6, 2.3), { h: 0.75, a: 0.42 });
      p.fill(q, { h: 0.05, a: 0.09 });
      const lit = (k + f + 4) % 3 === 0;
      p.within(q, () => {
        if (lit) shine(p, q, x, foot - 4.6, 2.6, 4.4, 0.62);
        for (const o of [-1.2, 1.2]) p.line([[x + o, foot - 5], [x, top + 3]], 0.035, { h: 1, a: 0.8 }, 0.8);
        cradle(p, x, foot - 5, 1.25, 0.6);
        if (lit) p.wash("E", x, foot - 5.3, 0.9, 0.5, 1, 0.6);
      });
    }
    ledge(p, top, BLUING);
    // Paper stars on a string.
    p.line([[0, top + 1], [CX * 0.5, top + 1.9], [CX, top + 1.2], [CX * 1.5, top + 2], [BACK_WIDTH, top + 1.1]], 0.04, { h: 0.9, a: 0.7 });
    for (let i = 0; i < 11; i++) star(p, 1.2 + i * 2.6, top + 2 + Math.sin(i * 2.1) * 0.4, 0.32, { h: 0.9, a: 0.72 });
    // Quilted silk, coming down over the paper.
    for (const s of [-1, 1]) sheet(p, s < 0 ? -0.5 : BACK_WIDTH - 5, top + 0.5, 5.5, 11.6, 0.42, s * 0.5, 0.85);
  },
  weather: { stains: 10, cracks: 2, of: SOOT }
};

export const nursery: Decor = {
  silk: 0.8, doorSilk: 0.8, cables: true, parcels: true,
  picture, spill, hang, back,
  rooms: [dormitory, shelves(true), dormitory],
  course: { of: [BLUING, SHELL, BLUING], rows: 39, bite: 0.4, tone: 0.38, height: 0.6, uneven: 0.1 },
  iron: ZINC,
  frame: [BLUING, SHELL],
  homes: [
    hole(5.6, 11.4, 0.5), hole(22.4, 24.6, 0.5), hole(11.2, 37.4, 0.45),
    clutch(4.9, 14.4, 0.7), clutch(23.1, 1.5, 0.7), clutch(16.8, 27.5, 0.6),
    perch(14, 0), perch(14, 26)
  ],
  life: {}
};
