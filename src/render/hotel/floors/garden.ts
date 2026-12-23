/** Winter Garden: iron and glass, and what the tree did before it died. */
import { branch } from "../paint/ornaments.ts";
import { clutch, hole, perch } from "../paint/homes.ts";
import type { Ink, Pad } from "../paint/pad.ts";
import { BRASS, DAMP, MOSS, SLATE, VERDIGRIS } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import type { Picture } from "../paint/stage.ts";
import { room, under } from "../paint/stage.ts";
import { strand } from "../paint/surfaces.ts";
import { bedroom, glasshouse } from "../shaft/rooms.ts";
import type { BackWall, Decor } from "./decor.ts";

/** Winter Garden: one dead tree, on its feet because every twig of it is tied up. */
const picture: Picture = (p) => {
  room(p, { h: 0.3, a: 0.6, e: 0.24 }, { h: 0.4, a: 0.34, e: 0 });
  for (let i = 0; i <= 5; i++) p.rect(-3.86 + i * 1.52, -11, 0.13, 9.1, { h: 0.9, a: 0.16, e: 0 });
  for (let i = 0; i < 5; i++) p.rect(-3.8, -10.4 + i * 1.9, 7.6, 0.1, { h: 0.9, a: 0.16, e: 0 });
  p.wash("E", 0.6, -7, 4.4, 5, 1, 0.42);
  under(p, -1.9, -0.6, 2.6);
  p.oval(-1.9, -0.75, 2.1, 0.36, { h: 0.6, a: 0.2, e: 0 });
  const twigs: [number, number][] = [];
  const grow = (x: number, y: number, a: number, len: number, w: number, d: number): void => {
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len;
    const mx = (x + ex) / 2 + p.rng.range(-0.12, 0.12);
    const my = (y + ey) / 2;
    p.line([[x, y], [mx, my], [ex, ey]], w, { h: 0.6, a: 0.13, e: 0 });
    p.line([[x - w * 0.2, y], [mx - w * 0.2, my], [ex, ey]], w * 0.24, { h: 0.95, a: 0.3, e: 0 });
    if (d === 0) {
      twigs.push([ex, ey]);
      return;
    }
    // Bound at every joint.
    for (let i = -2; i <= 2; i++) p.line([[ex - w * 0.62, ey + i * 0.07], [ex + w * 0.62, ey + i * 0.07 - 0.05]], 0.05, { h: 1, a: 1 });
    const n = d > 2 ? 3 : 2;
    for (let i = 0; i < n; i++) grow(ex, ey, a + (i - (n - 1) / 2) * p.rng.range(0.55, 0.85) + p.rng.range(-0.1, 0.1), len * p.rng.range(0.62, 0.8), w * 0.6, d - 1);
  };
  grow(-1.9, -0.7, -1.45, 3.1, 0.62, 4);
  // And the threads that hold it up.
  twigs.forEach(([x, y], i) => {
    if (i % 2 === 0) p.line([[x, y], [x + (x + 1.6) * 0.16, -12]], 0.035, { h: 1, a: 0.95, e: 0.1 }, 0.9);
    p.oval(x, y, 0.12, 0.14, { h: 1, a: 0.95 });
  });
  for (let i = 0; i < 12; i++) p.oval(p.rng.range(-4, 3), p.rng.range(-1, -0.2), 0.2, 0.09, { h: 0.7, a: 0.3, e: 0 }, 1, p.rng.range(-0.5, 0.5));
  p.poly([[3, -1.9], [4.3, -1.9], [4.05, -0.5], [3.25, -0.5]], { h: 0.8, a: 0.34, e: 0 });
  branch(p, 3.6, -1.9, -1.5, 1.9, 0.12, 0);
};

/** The tree got this far. */
function hang(p: Pad, cx: number): void {
  branch(p, cx - 9.4, 9, -0.25, 9, 0.62, 0.7);
  branch(p, cx + 9.4, 17, Math.PI + 0.2, 7.6, 0.55, 0.7);
  branch(p, cx + 9.2, 4, Math.PI - 0.3, 5, 0.34, 0.6);
  strand(p, cx - 4, 7, cx + 7.5, 3.6, 0.9, 0.04, 0.7);
  strand(p, cx - 6, 8.4, cx + 4, 16.4, 0.8, 0.04, 0.6);
}

const back: BackWall = {
  ground: (p) => p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.45, a: 0.6 }),
  storey: (p, top, foot, f) => {
    const w = 2;
    for (let c = 0; c < BACK_WIDTH / w; c++) {
      const near = 1 - Math.abs(c * w + 1 - CX) / 16;
      for (let r = 0; r < 4; r++) {
        const x = c * w;
        const y = top + r * 3.25;
        const v = p.rng.next();
        p.rect(x, y, w, 3.25, { h: 0.4 + v * 0.06, a: v < 0.07 ? 0.16 : 0.42 + v * 0.16 + near * 0.14, e: v < 0.07 ? 0 : 0.1 + near * 0.16 * v });
        if (v > 0.8) p.line([[x + 0.2, y + 3], [x + 1.1, y + 1.4], [x + 1.8, y + 0.3]], 0.04, { h: 0.8, a: 0.9 }, 1, false);
        // Moss creeping up from every sill.
        p.wash("C", x + 1, y + 3.2, 1.1, 0.9 + v * 0.8, 0.1, 0.7);
        p.wash("E", x + 1, y + 3.2, 1.1, 0.9 + v * 0.8, 0, 0.8);
      }
    }
    const iron = (a: number): Ink => ({ h: 0.9, a, e: 0 });
    for (let c = 0; c <= BACK_WIDTH / w; c++) p.rect(c * w - 0.09, top - 1, 0.18, 15, iron(0.14));
    for (let r = 0; r < 4; r++) p.rect(0, top + r * 3.25 - 0.07, BACK_WIDTH, 0.14, iron(0.14));
    // The great ribs meet over your head, again and again.
    for (const g of [0, 0.7]) {
      const q = new Path2D();
      q.moveTo(CX - 9.2 + g, foot + 1);
      q.lineTo(CX - 9.2 + g, top + 6);
      q.quadraticCurveTo(CX - 8 + g, top + 0.7 + g, CX, top - 0.2 + g);
      q.quadraticCurveTo(CX + 8 - g, top + 0.7 + g, CX + 9.2 - g, top + 6);
      q.lineTo(CX + 9.2 - g, foot + 1);
      p.stroke(q, g ? 0.12 : 0.42, iron(0.17));
    }
    for (let i = 0; i < 7; i++) p.hoop(CX - 7.2 + i * 2.4, top + 0.1, 0.34, 0.34, 0.1, iron(0.17));
    p.rect(0, top - 0.3, BACK_WIDTH, 0.34, iron(0.16));
    const s = f % 2 ? 1 : -1;
    branch(p, CX + s * 13, top + 9 + f, s > 0 ? Math.PI + 0.3 : -0.3, 8.6, 0.5, 0.3);
    if (f === 2) branch(p, CX - 12, foot - 1, -1.2, 7, 0.4, 0.3);
    // Pots on the sill, with sticks in them.
    for (let i = 0; i < 5; i++) {
      const x = 2 + i * 5.7 + p.rng.range(-1, 1);
      p.poly([[x - 0.55, foot - 1.4], [x + 0.55, foot - 1.4], [x + 0.38, foot - 0.3], [x - 0.38, foot - 0.3]], { h: 0.7, a: 0.2, e: 0 });
      for (let k = 0; k < 4; k++) p.line([[x, foot - 1.4], [x + p.rng.range(-0.7, 0.7), foot - p.rng.range(2, 3.4)]], 0.05, { h: 0.6, a: 0.14, e: 0 });
    }
  },
  weather: { stains: 10, cracks: 0, of: MOSS }
};

export const garden: Decor = {
  silk: 0.55, doorSilk: 0.5, cables: true, parcels: true,
  picture, hang, back,
  rooms: [glasshouse, bedroom, glasshouse],
  course: { of: [SLATE, MOSS, DAMP], rows: 45, bite: 1, tone: 0.32, height: 0.55, uneven: 0.3 },
  iron: VERDIGRIS,
  frame: [VERDIGRIS, BRASS],
  homes: [
    hole(7, 8.1, 0.8), hole(21, 17.9, 0.8), hole(9, 30.9, 0.8),
    clutch(5.4, 5.2, 0.8), clutch(22.8, 31.4, 0.9), clutch(6.2, 22.4, 0.8), clutch(21.6, 9.6, 0.7),
    perch(14, 0), perch(14, 13)
  ],
  life: {}
};
