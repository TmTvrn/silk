/** Nursery: papered with stars, padded with silk, a night light every so often. */
import { blanket as spill, cradles as picture } from "../doorways/nursery.ts";
import { nursery as life } from "../life/nursery.ts";
import { flake } from "../paint/age.ts";
import { parcel } from "../paint/guests.ts";
import { clutch, darn, hole, perch } from "../paint/homes.ts";
import { cradle, sheet, shine, star } from "../paint/ornaments.ts";
import type { Pad } from "../paint/pad.ts";
import { BLUING, LINEN, SHELL, SILK, SLATE, SOOT, ZINC } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import { ledge, round } from "../paint/surfaces.ts";
import { growth, hanger, shoes } from "../paint/traces.ts";
import { dormitory } from "../rooms/bedrooms.ts";
import { shelves } from "../rooms/stores.ts";
import type { BackWall, Decor } from "./decor.ts";

/** A square of quilt for every one of them, and every square sewn by the same hand. */
function quilt(p: Pad, x: number, y: number, w: number, h: number, lift: number): void {
  sheet(p, x, y, w, h, 0.44, { lift, alpha: 0.94, t: SHELL, slack: 0.4 });
  const all = new Path2D();
  all.rect(x, y + 0.6, w, h * 0.86);
  p.within(all, () => {
    for (let r = 0; r * 1.1 < h; r++) for (let c = 0; c * 1.1 < w; c++) {
      const [u, v] = [x + c * 1.1, y + 0.6 + r * 1.1 + (lift * c * 1.1) / w];
      const v0 = p.rng.next();
      if ((r + c) % 2) p.rect(u, v, 1.1, 1.1, { a: 0.34 + v0 * 0.06, t: v0 > 0.5 ? BLUING : SLATE }, 0.62, false);
      for (const a of [u, u + 1.1]) p.line([[a, v], [u + 0.55, v + 0.55], [a, v + 1.1]], 0.03, { h: 0.3, a: 0.26 }, 0.45, false);
      p.wash("H", u + 0.55, v + 0.55, 0.5, 0.5, 0.95, 0.4);
    }
  });
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.4, a: 0.36, t: BLUING });
    for (let x = 0; x < BACK_WIDTH; x += 1.4) {
      p.rect(x, -1, 0.7, p.uh + 2, { h: 0.42, a: 0.41, t: SLATE });
      p.rect(x + 0.32, -1, 0.05, p.uh + 2, { a: 0.5, t: SHELL });
    }
    for (let i = 0; i < 70; i++) star(p, p.rng.range(0, BACK_WIDTH), p.rng.range(0.3, p.uh - 0.3), p.rng.range(0.1, 0.24), { h: 0.5, a: 0.5, t: i % 4 ? LINEN : SHELL }, 0.9);
    for (const [x, y, r] of [[11.1, 5.6, 0.5], [17, 17.8, 0.7], [11.3, 19.6, 0.4], [16.8, 31.4, 0.6], [5.6, 34, 0.5]] as const) flake(p, x, y, r, 0.22);
  },
  storey: (p, top, foot, f) => {
    // Boarding, to the height of a small person's hands, and worn pale just there.
    p.rect(0, foot - 3.4, BACK_WIDTH, 3.4, { h: 0.5, a: 0.34, t: SLATE });
    for (let x = 0; x < BACK_WIDTH; x += 1.1) {
      p.rect(x, foot - 3.2, 0.1, 3, { h: 0.2, a: 0.18 });
      p.rect(x + 0.1, foot - 3.2, 0.04, 3, { h: 0.7, a: 0.46 });
    }
    p.fade("C", 0, foot - 3.2, BACK_WIDTH, 1, 1, 0.12, 0);
    p.rect(0, foot - 3.55, BACK_WIDTH, 0.24, { h: 0.85, a: 0.5, t: SHELL });
    for (let k = -1; k <= 1; k++) {
      const x = CX + k * 5.6;
      const q = round(x, top + 2.4, foot - 3.6, 2);
      p.fill(round(x, top + 2.1, foot - 3.6, 2.3), { h: 0.75, a: 0.46, t: BLUING });
      p.stroke(round(x, top + 2.16, foot - 3.6, 2.24), 0.08, { h: 1, a: 0.62 });
      p.fill(q, { h: 0.05, a: 0.13, t: BLUING });
      const lit = (k + f + 4) % 3 === 0;
      p.within(q, () => {
        p.fade("C", x - 2, top + 2.4, 4, 3, 0, 0.7, 0);
        p.fade("C", x - 2, top + 2.4, 1, 8, 0, 0.6, 0, true);
        for (let i = 0; i < 5; i++) star(p, x + p.rng.range(-1.6, 1.6), top + p.rng.range(3.2, 7), 0.12, { a: 0.3, t: SHELL }, 0.9);
        if (lit) shine(p, q, x, foot - 4.6, 2.6, 4.4, 0.46);
        for (const o of [-1.2, 1.2]) p.line([[x + o, foot - 5], [x, top + 3]], 0.035, { h: 1, a: 0.7, t: SILK }, 0.8);
        cradle(p, x, foot - 5, 1.25, 0.54);
        p.oval(x, foot - 4.86, 0.8, 0.16, { h: 0.9, a: 0.5, t: SHELL });
        if (lit) p.wash("E", x, foot - 5.3, 0.9, 0.5, 1, 0.3);
      });
      // Its number, on a card.
      p.rect(x - 0.3, foot - 3.2, 0.6, 0.4, { h: 0.9, a: 0.6, t: LINEN });
      p.rect(x - 0.16, foot - 3.04, 0.32, 0.06, { a: 0.24 });
    }
    ledge(p, top, BLUING);
    // Paper stars on a string.
    p.line([[0, top + 1], [CX * 0.5, top + 1.9], [CX, top + 1.2], [CX * 1.5, top + 2], [BACK_WIDTH, top + 1.1]], 0.04, { h: 0.9, a: 0.6, t: LINEN });
    for (let i = 0; i < 11; i++) star(p, 1.2 + i * 2.6, top + 2 + Math.sin(i * 2.1) * 0.4, 0.32, { h: 0.9, a: 0.58, t: i % 2 ? SHELL : LINEN });
    // Quilted silk, coming down over the paper.
    for (const s of [-1, 1]) quilt(p, s < 0 ? -0.5 : BACK_WIDTH - 5, top + 0.5, 5.5, f === 1 ? 7.4 : 9.6, s * 0.5);
    if (f === 1) {
      growth(p, 16.5, foot - 3.7, 7, { h: 0.5, a: 0.6 });
      shoes(p, 8.9, foot - 0.02, 0.4, 6, 0.4);
    } else if (f === 2) {
      hanger(p, 11, foot - 5.4, 0.75, -0.1);
      parcel(p, 19.6, foot - 1.3, 0.62, 0.52, "pair");
      darn(p, 11.2, top + 4.6, 0.8, 1, 0.1);
    } else shoes(p, 19.2, top - 0.95, 0.42, 6, 0.4);
  },
  weather: { stains: 9, cracks: 2, of: SOOT }
};

export const nursery: Decor = {
  silk: 0.8, doorSilk: 0.8, quiet: 0.5, cables: true, parcels: true,
  picture, spill, hang: () => undefined, back,
  rooms: [dormitory(1), shelves(true), dormitory(2)],
  course: { of: [BLUING, SHELL, BLUING], rows: 39, bite: 0.4, tone: 0.38, height: 0.6, uneven: 0.1 },
  iron: ZINC,
  frame: [BLUING, SHELL],
  homes: [
    hole(5.6, 11.4, 0.5), hole(22.4, 24.6, 0.5), hole(11.2, 37.4, 0.45),
    clutch(4.9, 14.4, 0.7), clutch(23.1, 1.5, 0.7), clutch(16.8, 27.5, 0.6),
    perch(14, 0), perch(14, 26)
  ],
  life
};
