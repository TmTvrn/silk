/** Linen: whitewashed boards and washing, storey after storey of it. */
import { cupboard as picture, sock as spill } from "../doorways/linen.ts";
import { linen as life } from "../life/linen.ts";
import { sheet } from "../paint/ornaments.ts";
import { clutch, darn, hole, perch } from "../paint/homes.ts";
import type { Pad, Pts } from "../paint/pad.ts";
import { BLUING, IRON, LIME, LINEN, OAK, SHELL, SLATE, SOOT, ZINC } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import { knotted } from "../paint/traces.ts";
import { bedroom } from "../rooms/bedrooms.ts";
import { laundry, shelves } from "../rooms/stores.ts";
import type { BackWall, Decor } from "./decor.ts";

/** Sheets, pegged right across like sails. */
function hang(p: Pad, cx: number): void {
  p.line([[cx - 8.6, 2.2], [cx, 3.6], [cx + 8.6, 2.6]], 0.07, { h: 0.95, a: 0.6, t: LINEN });
  sheet(p, cx - 8, 2.4, 5.4, 6.4, 0.54, { lift: 0.6, alpha: 0.94, stripe: BLUING });
  sheet(p, cx + 3.4, 3.1, 4.6, 4.6, 0.48, { lift: -0.4, alpha: 0.94, t: BLUING });
  p.line([[cx - 8.6, 12.4], [cx + 1, 14.2], [cx + 8.6, 12.8]], 0.07, { h: 0.95, a: 0.6, t: LINEN });
  sheet(p, cx + 1.4, 13.8, 6.4, 7.2, 0.56, { lift: -0.7, alpha: 0.94, crest: true });
  sheet(p, cx - 7.6, 12.8, 3, 4.4, 0.46, { lift: 0.3, alpha: 0.94, t: SHELL });
}

/** Six to a customer. */
function socks(p: Pad, x: number, y: number): void {
  for (let i = 0; i < 6; i++) {
    const q = new Path2D();
    const [u, l] = [x + i * 0.52, 0.95 + ((i * 3) % 4) * 0.05];
    q.moveTo(u, y);
    q.lineTo(u + 0.3, y);
    q.lineTo(u + 0.3, y + l * 0.62);
    q.quadraticCurveTo(u + 0.66, y + l * 0.86, u + 0.6, y + l);
    q.lineTo(u + 0.16, y + l);
    q.quadraticCurveTo(u - 0.02, y + l * 0.9, u, y);
    p.slacken(q, y, y + 1, 0.9);
    p.fill(q, { h: 0.74, a: 0.6, e: 0, t: SHELL });
    p.rect(u, y, 0.3, 0.14, { h: 0.9, a: 0.72, t: LINEN });
    p.rect(u, y + 0.24, 0.3, 0.07, { a: 0.4, t: BLUING });
  }
}

/** Where each line of washing is, on each storey: how far in, and how far down. */
const LINES = [[[3.2, 1.7], [2.6, 7.4]], [[4.6, 2.2], [1.8, 7.9]], [[2.2, 1.6], [3.4, 6.9]]] as const satisfies readonly Pts[];

/** A louvred shutter. Some of the slats have been taken out, for the use of the staff. */
function louvre(p: Pad, x: number, top: number, gone: number): void {
  p.rect(x - 1.3, top + 2, 2.6, 8.6, { h: 0.7, a: 0.46, t: BLUING });
  p.rect(x - 1.05, top + 2.25, 2.1, 8.1, { h: 0.12, a: 0.13, t: SOOT });
  for (let i = 0, y = top + 2.7; y < top + 10; y += 0.62, i++) {
    if (i === gone || i === gone + 1) continue;
    const askew = i === gone + 2 ? 0.22 : 0;
    p.poly([[x - 1.05, y], [x + 1.05, y + askew], [x + 1.05, y + askew + 0.36], [x - 1.05, y + 0.36]], { h: 0.6, a: 0.38, t: BLUING });
    p.poly([[x - 1.05, y], [x + 1.05, y + askew], [x + 1.05, y + askew + 0.07], [x - 1.05, y + 0.07]], { h: 0.95, a: 0.56 });
  }
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.5, a: 0.46, t: LIME });
    for (let x = 0, i = 0; x < BACK_WIDTH; x += 0.62, i++) {
      p.rect(x, -1, 0.62, p.uh + 2, { h: 0.5 + ((i * 7) % 5) * 0.012, a: 0.42 + ((i * 5) % 7) * 0.013, t: i % 5 === 2 ? SLATE : i % 3 ? LIME : BLUING });
      p.rect(x, -1, 0.07, p.uh + 2, { h: 0.2, a: 0.22 });
    }
    for (let i = 0; i < 40; i++) {
      const [x, y] = [Math.floor(p.rng.next() * 45) * 0.62 + 0.36, p.rng.next() * p.uh];
      p.oval(x, y, 0.09, 0.13, { h: 0.3, a: 0.28, t: OAK });
    }
  },
  storey: (p, top, foot, f) => {
    louvre(p, CX - 6.6, top, f === 0 ? 9 : -9);
    louvre(p, CX + 6.6, top, f === 1 ? 11 : f === 2 ? 3 : -9);
    p.rect(0, top - 0.3, BACK_WIDTH, 0.6, { h: 0.7, a: 0.42, t: LIME });
    p.rect(0, top - 0.42, BACK_WIDTH, 0.18, { h: 0.95, a: 0.54 });
    p.fade("C", 0, top + 0.3, BACK_WIDTH, 1.2, 0, 0.4, 0);
    p.rect(CX - 12.6, top - 0.5, 1.5, 14, { h: 0.8, a: 0.36, t: IRON });
    p.rect(CX - 12.8, foot - 6, 1.9, 0.5, { h: 1, a: 0.44 });
    (LINES[f] ?? []).forEach(([dx, dy], k) => {
      const y = top + dy;
      p.line([[0, y - 0.6], [CX, y + 0.35], [BACK_WIDTH, y - 0.4]], 0.05, { h: 0.9, a: 0.6, t: LINEN });
      let x = dx + k;
      let i = f + k * 2;
      while (x < BACK_WIDTH - 3) {
        const w = p.rng.range(2.6, 5.2);
        const wash = [{ t: LINEN }, { t: BLUING }, { stripe: BLUING }, { t: SHELL }, { crest: true }][i++ % 5];
        sheet(p, x, y, w, p.rng.range(3.2, 4.9), p.rng.range(0.51, 0.59), { lift: p.rng.range(-0.25, 0.25), ...wash });
        x += w + p.rng.range(0.3, 1.7);
      }
    });
    if (f === 1) {
      p.line([[8.6, top + 6.2], [13, top + 6.5], [17, top + 6.1]], 0.04, { h: 0.9, a: 0.6, t: LINEN });
      socks(p, 11.2, top + 6.45);
    }
    if (f === 0) darn(p, 17.4, top + 4.2, 0.9, 0.7, 0.1);
    // Somebody had a plan, and one sheet too few.
    if (f === 2) knotted(p, CX + 6.5, top + 4.9, 5, 0.9, 0.62);
  },
  weather: { stains: 14, cracks: 0, of: SLATE }
};

export const linen: Decor = {
  silk: 0.22, doorSilk: 0.1, quiet: 0.45, cables: true, parcels: false,
  picture, spill, hang, back,
  rooms: [laundry, shelves(false), bedroom],
  course: { of: [LIME, BLUING, LIME], rows: 60, bite: 0.7, tone: 0.46, height: 0.6, uneven: 0.1 },
  iron: ZINC,
  frame: [LIME, BLUING],
  homes: [
    hole(7.4, 8.9, 0.7), hole(20.6, 22.6, 0.7), hole(20.6, 30.2, 0.6),
    clutch(4.9, 14, 0.6), clutch(23, 27, 0.6),
    perch(14, 0), perch(10, 26)
  ],
  life
};
