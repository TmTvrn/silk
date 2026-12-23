/** Kitchens: greasy tile, extractor fans with the ranges still lit behind them, copper. */
import { kitchen as picture } from "../doorways/kitchens.ts";
import { FANS, kitchens as life } from "../life/kitchens.ts";
import type { Guest } from "../paint/guests.ts";
import { parcel } from "../paint/guests.ts";
import { clutch, hole, perch } from "../paint/homes.ts";
import { motif, pot, shine } from "../paint/ornaments.ts";
import type { Pad } from "../paint/pad.ts";
import { COPPER, DAMP, GLAZE, IRON, LIME, LINEN, OAK, RUST, SLATE, SOOT, TERRACOTTA, VERDIGRIS, WALNUT, ZINC } from "../paint/pigments.ts";
import { BACK_WIDTH, CX, DARK } from "../paint/sizes.ts";
import { suitcase, tally } from "../paint/traces.ts";
import { scullery, shelves } from "../rooms/stores.ts";
import type { BackWall, Decor } from "./decor.ts";

/** A duct that has come down at one end, and pans on hooks. */
function hang(p: Pad, cx: number): void {
  p.line([[cx - 8.8, 6.8], [cx + 1.4, 5.2]], 1.1, { h: 0.65, a: 0.3, t: ZINC });
  p.line([[cx - 8.8, 7.18], [cx + 1.4, 5.58]], 0.3, { h: 0.4, a: 0.19 });
  p.line([[cx - 8.8, 6.45], [cx + 1.4, 4.85]], 0.18, { h: 1, a: 0.44 });
  for (let i = 0; i < 5; i++) {
    const [x, y] = [cx - 8 + i * 2.1, 6.1 - i * 0.33];
    p.line([[x, y], [x + 0.1, y + 1.1]], 0.15, { h: 0.95, a: 0.38 });
    for (const v of [0.2, 0.55, 0.9]) p.oval(x + v * 0.1, y + v, 0.07, 0.07, { h: 1, a: 0.56 });
  }
  p.oval(cx + 1.5, 5.2, 0.2, 0.55, { h: 0.1, a: 0.08, t: SOOT });
  p.line([[cx - 8.6, 13], [cx + 8.6, 13]], 0.2, { h: 0.9, a: 0.4, t: COPPER });
  for (const [x, r, k] of [[-7, 0.9, 1], [-5.2, 0.7, 0], [-3.7, 0.6, 1], [3.4, 0.7, 1], [5, 0.95, 0], [6.9, 0.8, 1]] as const) pot(p, cx + x, 13.1, r, k === 1);
}

/** Whoever ordered in. Hung by size, each with its ticket. */
const LARDER = ["nobody", "beetle", "nobody", "cricket", "snail", "nobody", "moth"] as const satisfies readonly Guest[];
function larder(p: Pad, top: number): void {
  LARDER.forEach((who, i) => {
    const x = 8.7 + i * 2.05;
    const r = 0.8 + ((i * 3) % 7) * 0.025;
    const y = top + 2.75;
    p.line([[x, top + 1.05], [x + 0.13, top + 1.4], [x, top + 1.62], [x, y - r]], 0.06, { h: 1, a: 0.5, t: IRON });
    parcel(p, x, y, r, 0.5, who);
    const q = new Path2D();
    q.rect(x - r, y - r * 1.2, r * 2, r * 2.5);
    // The fifth has more give in it than the others.
    p.slacken(q, top + 1.2, y + r, i === 4 ? 1 : 0.35);
    p.line([[x + 0.2, y - r * 0.8], [x + 0.42, y - r * 0.5]], 0.025, { h: 1, a: 0.7 });
    p.rect(x + 0.3, y - r * 0.55, 0.34, 0.46, { h: 1, a: 0.64, t: LIME });
    p.rect(x + 0.36, y - r * 0.4, 0.2, 0.04, { a: 0.24 });
  });
}

/** What was on. All of it is crossed out but one. */
function slate(p: Pad, x: number, y: number): void {
  p.rect(x - 1.5, y - 2.1, 3, 4.2, { h: 0.85, a: 0.36, t: WALNUT });
  p.rect(x - 1.28, y - 1.88, 2.56, 3.76, { h: 0.5, a: 0.13, t: SLATE });
  const chalk = { h: 0.6, a: 0.62, t: LINEN };
  p.line([[x - 0.9, y - 1.5], [x - 0.3, y - 1.62], [x + 0.1, y - 1.46], [x + 0.86, y - 1.56]], 0.07, chalk, 0.8, false);
  for (let i = 0; i < 5; i++) {
    const v = y - 0.95 + i * 0.58;
    motif(p, x - 0.86, v, 0.22, chalk);
    p.line([[x - 0.42, v + 0.05], [x, v - 0.04], [x + 0.36, v + 0.05], [x + 0.6 + (i % 3) * 0.14, v]], 0.06, chalk, 0.7, false);
    if (i < 4) p.line([[x - 1.1, v + 0.1], [x + 1, v - 0.08]], 0.06, chalk, 0.95, false);
  }
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.18, a: 0.23, t: SOOT });
    for (let r = 0; r < p.uh / 0.75; r++) {
      // Two courses in every storey were put in by somebody with ideas.
      const k = r % 17;
      const band = k === 14 || k === 16;
      for (let x = (r % 2) * 0.62 - 0.62; x < BACK_WIDTH; x += 1.24) {
        if (p.rng.next() < 0.035) continue;
        const v = p.rng.next();
        const t = band ? TERRACOTTA : k === 15 ? VERDIGRIS : v > 0.86 ? LINEN : v < 0.1 ? ZINC : GLAZE;
        p.rect(x + 0.04, r * 0.75 + 0.04, 1.16, 0.67, { h: 0.55 + v * 0.1, a: (band ? 0.36 : k === 15 ? 0.32 : 0.46) + v * 0.1, t });
        if (v > 0.93) p.line([[x + 0.2, r * 0.75 + 0.1], [x + 0.56, r * 0.75 + 0.4], [x + 0.9, r * 0.75 + 0.62]], 0.035, { h: 0.2, a: 0.2 }, 0.9);
      }
    }
  },
  storey: (p, top, foot, f) => {
    // A flue the height of the building.
    p.rect(CX + 8.2, top - 0.5, 2.6, 14, { h: 0.75, a: 0.3, t: IRON });
    p.fade("C", CX + 8.2, top - 0.5, 0.9, 14, 1, 0.22, 0, true);
    p.fade("C", CX + 9.6, top - 0.5, 1.2, 14, 0, 0, 0.6, true);
    for (let y = top + 1; y < foot; y += 2.6) p.rect(CX + 8, y, 3, 0.26, { h: 0.95, a: 0.38 });
    const { x: fx, r: R } = FANS[f] as (typeof FANS)[number];
    const x = CX + fx;
    const y = top + 6.6;
    p.wash("C", x, y, R * 1.9, R * 1.9, 0.05, 0.62);
    p.stain(x, y, R * 2.1, R * 2.1, SOOT, 0.8);
    p.oval(x, y, R + 0.55, R + 0.55, { h: 0.8, a: 0.36, t: COPPER });
    p.hoop(x, y, R + 0.5, R + 0.5, 0.08, { h: 1, a: 0.5 });
    for (let i = 0; i < 16; i++) p.oval(x + Math.cos(i * 0.3927) * (R + 0.28), y + Math.sin(i * 0.3927) * (R + 0.28), 0.1, 0.1, { h: 1, a: 0.5 });
    const mouth = new Path2D();
    mouth.arc(x, y, R, 0, 7);
    p.fill(mouth, DARK);
    // The ranges on the other side. The blades are in life/, and cross it.
    shine(p, mouth, x + 0.6, y + 1.5, R * 1.7, R * 1.5, [0.58, 0.3, 0.46][f] as number);
    p.within(mouth, () => {
      for (const k of [0.36, 0.7]) p.hoop(x, y, R * k, R * k, 0.09, { h: 0.5, a: 0.16, e: 0, t: IRON });
      for (let i = 0; i < 3; i++) p.line([[x, y], [x + Math.cos(i * 2.094 + 0.5) * R, y + Math.sin(i * 2.094 + 0.5) * R]], 0.2, { h: 0.5, a: 0.13, e: 0, t: IRON });
    });
    // Pipes, going everywhere except where they should.
    for (const [k, w, t] of [[1.4, 0.34, COPPER], [2.1, 0.22, ZINC], [11.4, 0.4, VERDIGRIS]] as const) {
      p.line([[0, top + k], [CX - 7.6, top + k], [CX - 7, top + k + 0.6], [CX - 7, foot + 1]], w, { h: 0.7, a: 0.32, t });
      p.line([[0, top + k - w * 0.2], [CX - 7.6, top + k - w * 0.2]], w * 0.3, { h: 1, a: 0.46 });
      p.line([[CX - 7 - w * 0.2, top + k + 0.6], [CX - 7 - w * 0.2, foot + 1]], w * 0.26, { h: 1, a: 0.44 });
    }
    p.rect(0, top - 0.5, BACK_WIDTH, 0.75, { h: 0.7, a: 0.34, t: ZINC });
    p.rect(0, top - 0.6, BACK_WIDTH, 0.16, { h: 0.95, a: 0.5 });
    p.fade("C", 0, top + 0.25, BACK_WIDTH, 1.4, 0, 0.45, 0);
    p.line([[1, top + 1.1], [BACK_WIDTH - 1, top + 1.1]], 0.12, { h: 0.95, a: 0.44, t: COPPER });
    if (f === 1) {
      larder(p, top);
      slate(p, 9.4, top + 8.7);
      return;
    }
    // Pot, pan, pan, and evenly, by somebody who had a system. One hook has nothing on it.
    for (let i = 0; i < 9; i++) {
      const px = 2.4 + i * 2.9;
      if (Math.abs(px - x) <= 1.6) continue;
      if (i === (f ? 1 : 7)) p.line([[px, top + 1.1], [px, top + 1.5], [px + 0.16, top + 1.62], [px + 0.26, top + 1.46]], 0.07, { h: 0.9, a: 0.4, t: IRON });
      else pot(p, px, top + 1.2, i % 3 ? 0.62 : 0.84, i % 3 > 0);
    }
    if (f === 2) suitcase(p, 19.6, top - 0.6, 1.7, 1.1, OAK, 0.36);
    else tally(p, 18, top + 11, 0.7, 23);
  },
  weather: { stains: 34, cracks: 2, of: RUST }
};

export const kitchens: Decor = {
  silk: 0.26, doorSilk: 0.15, quiet: 0.5, cables: true, parcels: false,
  picture, hang, back,
  rooms: [scullery(false), shelves(true), scullery(true)],
  course: { of: [SOOT, WALNUT, SOOT, DAMP], rows: 52, bite: 0.6, tone: 0.42, height: 0.66, uneven: 0.12 },
  iron: IRON,
  frame: [ZINC, COPPER],
  homes: [
    hole(18.9, 8.6, 0.55), hole(9.2, 17.6, 0.5), hole(18.2, 35.4, 0.6), hole(20.4, 22.6, 0.4),
    clutch(21.3, 3.3, 0.6), clutch(6, 37.2, 0.6),
    perch(17, 13), perch(14, 26)
  ],
  life
};
