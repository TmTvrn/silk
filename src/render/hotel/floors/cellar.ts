/** Cellar: the vaults it all stands on. A boiler to most of them, coal, wine, whatever nobody came back for, and all the thread that ever fell down the shaft. */
import { mending as spill, stokehole as picture } from "../doorways/cellar.ts";
import { BOILERS, cellar as life } from "../life/cellar.ts";
import { run } from "../paint/age.ts";
import { boiler, coals, fallen, heap, pipe, wine } from "../paint/cellarage.ts";
import { clutch, hole, perch } from "../paint/homes.ts";
import { horn, slipper, umbrella } from "../paint/lost.ts";
import type { Pad } from "../paint/pad.ts";
import { BRASS, COPPER, DAMP, IRON, OAK, RUST, SHELL, SILK, SLATE, SOOT, TERRACOTTA, VERDIGRIS, WALNUT } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import { ledge, masonry, strand } from "../paint/surfaces.ts";
import { hatbox, suitcase, tally } from "../paint/traces.ts";
import { bins, coalHole, lostProperty } from "../rooms/cellars.ts";
import type { BackWall, Decor } from "./decor.ts";

/** The hoist the coal came down on; and a pipe, on which somebody hangs what guests leave behind. */
function hang(p: Pad, cx: number): void {
  const link = (x: number, y0: number, y1: number): void => {
    for (let y = y0, i = 0; y < y1; y += 0.34, i++) {
      if (i % 2) p.line([[x, y], [x, y + 0.3]], 0.09, { h: 0.7, a: 0.3, t: RUST });
      else p.hoop(x, y + 0.16, 0.1, 0.2, 0.07, { h: 0.9, a: 0.36, t: IRON });
    }
  };
  link(cx - 6.2, -0.4, 10.6);
  p.poly([[cx - 7.1, 11.4], [cx - 5.3, 11.4], [cx - 5.6, 13.2], [cx - 6.8, 13.2]], { h: 0.75, a: 0.26, t: IRON });
  p.hoop(cx - 6.2, 11.3, 0.82, 0.8, 0.08, { h: 0.9, a: 0.36, t: IRON });
  p.rect(cx - 7.2, 11.3, 2, 0.2, { h: 1, a: 0.42, t: RUST });
  coals(p, cx - 6.2, 11.36, 0.78, 0.5, 9);
  pipe(p, [[cx - 8.8, 5.2], [cx + 8.8, 6]], 0.5, IRON, 0.27);
  for (const [i, x] of [2.9, 4.1, 6.6].entries()) umbrella(p, cx + x, 5.7 + i * 0.12, 1.5 + (i % 2) * 0.24, [WALNUT, SLATE, SHELL][i] ?? SOOT, 0.42);
  p.line([[cx + 5.4, 5.9], [cx + 5.4, 7.2]], 0.03, { h: 1, a: 0.6, t: SILK });
  slipper(p, cx + 5.4, 7.9, 0.62, SHELL, 0.42, 1.3);
}

/** The vault: a ring of brick on edge, blacker inside than out, and the piers that have it on their shoulders. */
function vault(p: Pad, foot: number): void {
  const [y, rx, ry] = [foot - 4.6, 7.6, 7];
  const arch = (g: number): Path2D => {
    const q = new Path2D();
    q.moveTo(CX - rx - g, foot);
    q.lineTo(CX - rx - g, y);
    q.ellipse(CX, y, rx + g, ry + g, 0, Math.PI, 0);
    q.lineTo(CX + rx + g, foot);
    q.closePath();
    return q;
  };
  p.fill(arch(1.05), { h: 0.3, a: 0.09, t: SOOT });
  for (let i = 0; i < 44; i++) {
    const [a, b] = [Math.PI * (1 + (i + 0.07) / 44), Math.PI * (1 + (i + 0.93) / 44)];
    const at = (r: number, k: number): [number, number] => [CX + Math.cos(k) * (rx + r), y + Math.sin(k) * (ry + r)];
    p.poly([at(0.1, a), at(0.98, a), at(0.98, b), at(0.1, b)], { h: 0.7 + p.rng.next() * 0.14, a: 0.24 + p.rng.next() * 0.09, t: p.rng.pick([TERRACOTTA, SOOT, WALNUT]) });
  }
  for (const s of [-1, 1]) for (let v = y; v < foot; v += 0.55) p.rect(CX + s * (rx + 0.54) - 0.44, v + 0.04, 0.88, 0.47, { h: 0.7, a: 0.23 + p.rng.next() * 0.08, t: p.rng.pick([TERRACOTTA, SOOT]) });
  p.fill(arch(0), { a: 0.02, h: 0.24 }, 0.62, false);
  p.fade("C", CX - rx, y - ry, rx * 2, 6, 0, 0.6, 0);
  for (const s of [-1, 1]) {
    p.rect(CX + s * 10.9 - 1.7, y - 0.5, 3.4, 0.7, { h: 0.85, a: 0.32, t: SLATE });
    p.rect(CX + s * 10.9 - 1.5, y + 0.2, 3, 0.22, { h: 0.7, a: 0.24, t: SLATE });
    run(p, CX + s * 9.8, y + 0.4, 3.6, 0.3, DAMP, 0.7);
  }
}

const back: BackWall = {
  ground: (p) => {
    masonry(p, 0, BACK_WIDTH, 1.5, 0.65, 0.42, 0.2, [SOOT, SOOT, TERRACOTTA, WALNUT, DAMP]);
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { a: 0 }, 0.42, false);
  },
  storey: (p, top, foot, f) => {
    vault(p, foot);
    const fire = BOILERS[f];
    // Where there is no boiler, the pipes only go by, close under the vault.
    const { r, y: up, lit } = fire ?? { r: 3.5, y: 9.4, lit: 0 };
    const y = foot - up;
    // What comes out of the top of it goes to every room there is.
    for (const [o, w, t] of [[-1.7, 0.7, IRON], [0, 0.95, COPPER], [1.75, 0.55, VERDIGRIS]] as const) pipe(p, [[CX + o, y - r * 0.8], [CX + o, top - 0.4]], w, t, 0.25);
    pipe(p, [[CX - r + 0.4, y + 1], [CX - 6.4, y + 1], [CX - 6.4, top + 2.2], [0, top + 2.2]], 0.62, RUST, 0.26);
    pipe(p, [[CX + r - 0.4, y + 1.6], [CX + 6.6, y + 1.6], [CX + 6.6, top + 1.7], [BACK_WIDTH, top + 1.7]], 0.46, COPPER, 0.28);
    if (fire) boiler(p, CX, y, r, lit);
    else {
      pipe(p, [[CX - r, y + 1], [CX + r, y + 1.6]], 0.8, RUST, 0.24);
      heap(p, CX, foot - 0.7, 7, 7.2);
      umbrella(p, CX - 3.6, foot - 4.1, 1.7, WALNUT, 0.42);
      slipper(p, CX + 3.9, foot - 2.6, 0.72, SHELL, 0.44, 0.5);
    }
    ledge(p, top, SLATE);
    p.rect(0, top - 1.1, BACK_WIDTH, 2, { a: 0 }, 0.3, false);
    if (f === 0) {
      // Down the chute, once a week, whether or not there was anybody to be kept warm.
      p.poly([[24, foot - 8.4], [28, foot - 9.6], [28, foot - 7.4], [24.4, foot - 6.4]], { h: 0.8, a: 0.26, t: IRON });
      coals(p, 23.4, foot - 0.7, 3, 4.6, 90);
      coals(p, 6.6, foot - 0.7, 2.1, 1.5, 26);
      p.line([[4.6, foot - 0.8], [6, foot - 5.4]], 0.17, { h: 0.95, a: 0.34, t: OAK });
      p.poly([[4, foot - 1.1], [4.9, foot - 1.9], [5.3, foot - 1.4], [4.8, foot - 0.5]], { h: 1, a: 0.36, t: IRON });
    } else if (f === 1) {
      wine(p, 3.4, foot - 7.6, 4, 6.9);
      wine(p, 20.7, foot - 7.6, 4, 6.9);
      tally(p, 21, foot - 8.7, 0.62, 33);
    } else {
      // Handed in. Nobody has asked.
      p.rect(2.6, foot - 5, 4.6, 0.24, { h: 0.9, a: 0.36, t: OAK });
      suitcase(p, 4.2, foot - 5, 1.8, 1.1, WALNUT, 0.34);
      hatbox(p, 6.2, foot - 5, 0.6, SHELL, 0.36);
      horn(p, 5, foot - 0.7, 1.7);
      for (let i = 0; i < 4; i++) umbrella(p, 21 + i * 0.95, foot - 5.4, 1.7 + (i % 2) * 0.3, [SLATE, WALNUT, SHELL, SOOT][i] ?? SOOT, 0.4);
      p.rect(20.4, foot - 5.5, 4.2, 0.16, { h: 0.95, a: 0.4, t: BRASS });
      slipper(p, 22.4, foot - 0.72, 0.8, SHELL, 0.42);
    }
    // It has been coming down for as long as she has been up there.
    for (const s of [-1, 1]) {
      fallen(p, CX + s * 7.4, foot - 0.7, 1.6, 1.3);
      for (let i = 0; i < 5; i++) strand(p, CX + s * p.rng.range(5, 11), top + 0.8, CX + s * p.rng.range(5, 11.5), top + p.rng.range(3, 7), p.rng.range(0.4, 1.2), 0.05, 0.42);
    }
  },
  weather: { stains: 30, cracks: 7, of: DAMP }
};

export const cellar: Decor = {
  silk: 0.36, doorSilk: 0.4, quiet: 0.34, cables: true, parcels: false,
  picture, spill, hang, back,
  rooms: [coalHole, bins, lostProperty],
  course: { of: [SOOT, SOOT, WALNUT, TERRACOTTA], rows: 60, bite: 1.1, tone: 0.3, height: 0.62, uneven: 0.24 },
  iron: RUST,
  frame: [SOOT, COPPER],
  homes: [
    hole(5.4, 5.6, 0.5), hole(22.4, 18.2, 0.45), hole(8.2, 28.4, 0.5), hole(20.4, 29.2, 0.4),
    clutch(4.7, 16.6, 0.6), clutch(23.4, 31, 0.6),
    perch(9, 13), perch(19, 26)
  ],
  life
};
