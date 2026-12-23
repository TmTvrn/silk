/** Winter Garden: iron and glass, and what the tree did before it died. */
import { conservatory as picture, root as spill } from "../doorways/garden.ts";
import { garden as life } from "../life/garden.ts";
import { clutch, darn, hole, perch } from "../paint/homes.ts";
import { branch } from "../paint/ornaments.ts";
import type { Ink, Pad } from "../paint/pad.ts";
import { BRASS, DAMP, DAY, GLASS, LINEN, MOSS, SHELL, SILK, SLATE, SOOT, TERRACOTTA, VERDIGRIS, WALNUT } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import { strand, tendril } from "../paint/surfaces.ts";
import { claws, wateringCan } from "../paint/traces.ts";
import { bedroom } from "../rooms/bedrooms.ts";
import { glasshouse } from "../rooms/stores.ts";
import type { BackWall, Decor } from "./decor.ts";

/** The tree got this far. */
function hang(p: Pad, cx: number): void {
  branch(p, cx - 9.4, 9, -0.25, 9, 0.62, 0.7);
  branch(p, cx + 9.4, 17, Math.PI + 0.2, 7.6, 0.55, 0.7);
  branch(p, cx + 9.2, 4, Math.PI - 0.3, 5, 0.34, 0.6);
  strand(p, cx - 4, 7, cx + 7.5, 3.6, 0.9, 0.04, 0.7);
  strand(p, cx - 6, 8.4, cx + 4, 16.4, 0.8, 0.04, 0.6);
}

/** One pane of the wall: a sheet of its own, with its own weather on it. */
function pane(p: Pad, x: number, y: number, w: number, h: number, near: number): void {
  const v = p.rng.next();
  const out = v < 0.06;
  p.rect(x, y, w, h, { h: 0.4 + v * 0.06, a: out ? 0.24 : 0.46 + v * 0.09 + near * 0.08, e: out ? 0 : 0.1 + near * 0.08 * v, t: out ? SOOT : v > 0.84 ? DAY : v < 0.16 ? SLATE : GLASS });
  if (out) return;
  // Condensation: paler toward the top, and it has run.
  p.fade("C", x, y, w, h * 0.55, 1, 0.12 + 0.12 * near, 0);
  for (let i = 0; i < 3; i++) if (p.rng.next() < 0.6) {
    const u = x + p.rng.range(0.2, w - 0.2);
    p.line([[u, y + p.rng.range(0.3, 1.2)], [u + 0.04, y + p.rng.range(1.6, h)]], 0.035, { h: 0.5, a: 0.3 }, 0.5, false);
  }
  if (v > 0.8) p.line([[x + 0.2, y + 3], [x + 1.1, y + 1.4], [x + 1.8, y + 0.3]], 0.04, { h: 0.8, a: 0.86 }, 1, false);
  // Moss creeping up from every sill.
  const k = 0.9 + v * 0.8 + (1 - near) * 0.7;
  p.wash("C", x + 1, y + h, 1.1, k, 0.1, 0.72);
  p.wash("E", x + 1, y + h, 1.1, k, 0, 0.85);
  p.stain(x + 1, y + h, 1.2, k * 1.1, MOSS, 0.9);
}

const back: BackWall = {
  ground: (p) => p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.45, a: 0.6, t: GLASS }),
  storey: (p, top, foot, f) => {
    const w = 2;
    for (let c = 0; c < BACK_WIDTH / w; c++) for (let r = 0; r < 4; r++) pane(p, c * w, top + r * 3.25, w, 3.25, Math.max(0, 1 - Math.abs(c * w + 1 - CX) / 12));
    const iron = (a: number): Ink => ({ h: 0.9, a, e: 0, t: VERDIGRIS });
    const bar = (x: number, y: number, bw: number, bh: number): void => {
      p.rect(x, y, bw, bh, iron(0.13));
      if (bw < bh) p.rect(x, y, bw * 0.3, bh, { h: 1, a: 0.26 });
      else p.rect(x, y, bw, bh * 0.3, { h: 1, a: 0.28 });
    };
    for (let c = 0; c <= BACK_WIDTH / w; c++) bar(c * w - 0.09, top - 1, 0.18, 15);
    for (let r = 0; r < 4; r++) bar(0, top + r * 3.25 - 0.07, BACK_WIDTH, 0.14);
    // The great ribs meet over your head, again and again.
    const rib = (g: number): Path2D => {
      const q = new Path2D();
      q.moveTo(CX - 9.2 + g, foot + 1);
      q.lineTo(CX - 9.2 + g, top + 6);
      q.quadraticCurveTo(CX - 8 + g, top + 0.7 + g, CX, top - 0.2 + g);
      q.quadraticCurveTo(CX + 8 - g, top + 0.7 + g, CX + 9.2 - g, top + 6);
      q.lineTo(CX + 9.2 - g, foot + 1);
      return q;
    };
    p.stroke(rib(0), 0.42, iron(0.16));
    p.stroke(rib(-0.14), 0.08, { h: 1, a: 0.34 });
    p.stroke(rib(0.7), 0.12, iron(0.16));
    for (const s of [-1, 1]) for (const [dx, dy, k] of [[8.7, 5.4, 1.5], [5.4, 1.5, 1.1]] as const) tendril(p, CX + s * dx, top + dy + 1.2, k, -s, iron(0.18));
    for (let i = 0; i < 7; i++) p.hoop(CX - 7.2 + i * 2.4, top + 0.1, 0.34, 0.34, 0.1, iron(0.17));
    p.rect(0, top - 0.3, BACK_WIDTH, 0.34, iron(0.16));
    p.rect(0, top - 0.32, BACK_WIDTH, 0.09, { h: 1, a: 0.4 });

    if (f === 0) darn(p, CX + 3, top + 4.9, 1.7, 2.4, 0.03);
    else if (f === 1) {
      // From the inside.
      claws(p, CX - 5.4, top + 6.9, 1, 0.9, 0.95);
    } else {
      // Glass was hard to get, toward the end. This was the notice about the glass.
      p.rect(CX - 1.9, top + 3.4, 1.8, 2.95, { h: 0.5, a: 0.5, e: 0.05, t: LINEN });
      for (let i = 0; i < 9; i++) p.rect(CX - 1.7, top + 3.8 + i * 0.26, 1.4 - ((i * 5) % 4) * 0.16, 0.07, { a: 0.32 });
    }
    const s = f % 2 ? 1 : -1;
    branch(p, CX + s * 13, top + 9 + f, s > 0 ? Math.PI + 0.3 : -0.3, 8.6, 0.5, 0.3);
    if (f === 2) branch(p, CX - 12, foot - 1, -1.2, 7, 0.4, 0.3);
    // Pots on the sill, evenly, with sticks in them, and a label in each: they were all somebody's favourite.
    for (let i = 0; i < 5; i++) {
      const x = 2.6 + i * 5.7;
      if (f === 1 && i === 3) {
        wateringCan(p, x, foot - 0.3, 1, VERDIGRIS, 0.24);
        continue;
      }
      p.poly([[x - 0.55, foot - 1.4], [x + 0.55, foot - 1.4], [x + 0.38, foot - 0.3], [x - 0.38, foot - 0.3]], { h: 0.7, a: 0.22, e: 0, t: TERRACOTTA });
      p.rect(x - 0.62, foot - 1.5, 1.24, 0.24, { h: 0.9, a: 0.28 });
      for (let k = 0; k < 4; k++) p.line([[x, foot - 1.4], [x + p.rng.range(-0.7, 0.7), foot - p.rng.range(2, 3.4)]], 0.05, { h: 0.6, a: 0.13, e: 0, t: WALNUT });
      p.rect(x + 0.14, foot - 1.95, 0.2, 0.5, { h: 1, a: 0.5, e: 0, t: i % 2 ? SHELL : SILK });
    }
  },
  weather: { stains: 8, cracks: 0, of: MOSS }
};

export const garden: Decor = {
  silk: 0.55, doorSilk: 0.5, quiet: 0.5, cables: true, parcels: true,
  picture, spill, hang, back,
  rooms: [glasshouse(false), bedroom, glasshouse(true)],
  course: { of: [SLATE, MOSS, DAMP], rows: 45, bite: 1, tone: 0.32, height: 0.55, uneven: 0.3 },
  iron: VERDIGRIS,
  frame: [VERDIGRIS, BRASS],
  homes: [
    hole(7, 8.1, 0.8), hole(21, 17.9, 0.8), hole(9, 30.9, 0.8),
    clutch(5.4, 5.2, 0.8), clutch(22.8, 31.4, 0.9), clutch(6.2, 22.4, 0.8), clutch(21.6, 9.6, 0.7),
    perch(14, 0), perch(14, 13)
  ],
  life
};
