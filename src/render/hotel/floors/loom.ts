/** Loom: the shaft is strung from top to bottom, and cloth is coming down it. */
import { distance } from "../../../shared/math.ts";
import { motif } from "../paint/ornaments.ts";
import { clutch, hole, perch } from "../paint/homes.ts";
import type { Pad } from "../paint/pad.ts";
import { IRON, OAK, SILK, SOOT, WALNUT } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp } from "../paint/stage.ts";
import { strand } from "../paint/surfaces.ts";
import { dormitory, spoolStore } from "../shaft/rooms.ts";
import type { BackWall, Decor } from "./decor.ts";

/** How far a woven wing reaches at each height, and where it starts: null outside it. */
function wing(y: number): [number, number] | null {
  if (y < -5) {
    const v = (y + 9.7) / 4.7;
    if (v < 0) return null;
    return [Math.max(0.42, 2.5 * (1 - v * 1.7)), 4.15 * Math.pow(Math.sin(Math.min(1, v * 1.25 + 0.12) * 1.57), 0.7) * (v < 0.1 ? 0.75 + v * 2.5 : 1) - 1.1 * Math.pow(Math.max(0, (v - 0.62) / 0.38), 2)];
  }
  const v = (y + 5) / 3.6;
  return v > 1 ? null : [0.42 + v * 0.9, 3.3 * Math.sqrt(1 - Math.pow((v - 0.28) / 0.72, 2))];
}

/** Loom: a moth with no body yet. You hang where it would go. */
const picture: Picture = (p) => {
  p.rect(-5, -12, 10, 12.2, { h: 0.1, a: 0.16, e: 0 });
  p.poly([[-5, 0], [-3.8, -1.3], [3.8, -1.3], [5, 0]], { h: 0.4, a: 0.24 });
  for (let i = 0; i <= 78; i++) p.line([[-4.3 + i * 0.11, -11.4], [-4.3 + i * 0.11, -0.9]], 0.032, { h: 0.7, a: i % 6 ? 0.42 : 0.62 }, 0.8);
  // Weft picked in row by row: whole on the left, still going on the right.
  for (let i = 0; i < 88; i++) {
    const y = -9.7 + i * 0.095;
    const reach = wing(y);
    if (!reach) continue;
    const [inn, out] = reach;
    const [ex, ey, er] = y < -5 ? [2.75, -6.7, 0.62] : [2.05, -3.75, 0.5];
    for (const s of [-1, 1]) {
      const done = s < 0 || i < 60 ? 1 : Math.max(0, 1 - (i - 60) / 16);
      const end = inn + (out - inn) * done;
      let from = inn;
      let was = -1;
      const pick = (to: number): void => {
        if (was >= 0 && to - from > 0.05) p.line([[s * from, y], [s * to, y]], 0.075, { h: 0.9, a: was });
        from = to;
      };
      for (let x = inn; x <= end; x += 0.11) {
        const d = distance(x - ex, y - ey);
        const hem = out - x;
        const tone = d < er * 0.45 ? 0.2 : d < er ? 1 : d < er * 1.35 ? 0.3 : hem < 0.24 ? 0.95 : hem < 0.6 ? 0.42 : hem < 0.76 ? 0.9 : 0.68;
        if (tone === was) continue;
        pick(x);
        was = tone;
      }
      pick(end);
      if (done < 1 && done > 0 && i % 2) p.line([[s * end, y], [s * (end + 0.3), y + 0.5]], 0.03, { h: 1, a: 0.9 });
    }
  }
  p.wash("E", 0, -6, 4.4, 4.6, 1, 0.24);
  for (const [y, w] of [[-11.1, 0.7], [-0.9, 0.6]] as const) {
    p.rect(-5, y - w / 2, 10, w, { h: 0.7, a: 0.3, e: 0 });
    p.rect(-5, y - w / 2, 10, 0.1, { h: 1, a: 0.5, e: 0 });
  }
  for (const s of [-1, 1]) {
    p.rect(s * 4.68 - 0.3, -12, 0.6, 12, { h: 0.75, a: 0.32, e: 0 });
    p.rect(s * 4.68 - 0.3, -12, 0.1, 12, { h: 1, a: 0.5, e: 0 });
  }
  // Her shuttle, where she put it down.
  p.at(3.1, -1.35, () => {
    p.poly([[-1, 0], [-0.5, -0.24], [0.5, -0.24], [1, 0], [0.5, 0.24], [-0.5, 0.24]], { h: 0.85, a: 0.5, e: 0 });
    p.oval(0, 0, 0.45, 0.14, { h: 1, a: 1 });
  }, 0.12);
  strand(p, 2.7, -1.35, 2.2, -3, 0.3, 0.04, 0.95);
  lamp(p, -4.3, -0.9, 2.2, 0.5);
};

/** More warp, nearer. A shuttle left halfway. */
function hang(p: Pad, cx: number): void {
  for (let i = 0; i < 46; i++) {
    const x = cx - 8.2 + i * 0.365;
    if (Math.abs(x - cx) < 3.2 && i % 3) continue;
    p.line([[x, -1], [x, 41]], 0.035, { h: 0.9, a: 0.72 }, 0.5);
  }
  p.line([[cx - 8.8, 6], [cx + 8.8, 6]], 0.7, { h: 0.65, a: 0.28 });
  p.line([[cx - 8.8, 5.74], [cx + 8.8, 5.74]], 0.12, { h: 1, a: 0.42 });
  for (let x = -8.2; x < 8.4; x += 0.73) p.line([[cx + x, 6.2], [cx + x, 9]], 0.07, { h: 0.9, a: 0.4 });
  p.line([[cx - 8.8, 9.2], [cx + 8.8, 9.2]], 0.34, { h: 0.65, a: 0.28 });
  p.at(cx + 4.4, 16, () => {
    p.poly([[-1.7, 0], [-0.9, -0.36], [0.9, -0.36], [1.7, 0], [0.9, 0.36], [-0.9, 0.36]], { h: 0.8, a: 0.4 });
    p.oval(0, 0, 0.72, 0.2, { h: 0.95, a: 0.84 });
  }, -0.08);
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.12, a: 0.12 });
    for (let x = 0.4; x < BACK_WIDTH; x += 1.75) {
      p.rect(x, -1, 1.5, p.uh + 2, { h: 0.3, a: 0.2 });
      p.line([[x + 0.5, -1], [x + 0.7, 14], [x + 0.4, 28], [x + 0.5, 41]], 0.05, { h: 0.1, a: 0.12 });
    }
  },
  storey: (p, top, foot, f) => {
    // Finished cloth on one side: row on row of moths, each the same.
    const s = f % 2 ? 1 : -1;
    const x0 = f === 2 ? CX - 7.4 : s < 0 ? CX - 12 : CX + 3.4;
    const x1 = x0 + (f === 2 ? 14.8 : 8.6);
    const y0 = top + (f === 2 ? 5.4 : 2.4);
    const cloth = new Path2D();
    cloth.rect(x0, y0, x1 - x0, foot - 1.2 - y0);
    p.fill(cloth, { h: 0.5, a: 0.4 });
    p.within(cloth, () => {
      for (let y = y0; y < foot - 1; y += 0.16) p.rect(x0, y, x1 - x0, 0.07, { h: 0.7, a: 0.48 }, 0.7);
      for (let y = y0 + 1.2; y < foot - 1.2; y += 1.9) {
        p.rect(x0, y - 0.98, x1 - x0, 0.1, { h: 0.8, a: 0.2 });
        for (let x = x0 + 0.9; x < x1; x += 1.7) motif(p, x, y, 0.72, { h: 0.8, a: 0.7 });
      }
    });
    // The warp: hundreds of threads.
    for (let i = 0; i < 110; i++) {
      const x = i * 0.26 + p.rng.range(-0.05, 0.05);
      const end = x > x0 && x < x1 ? y0 + 0.1 : foot + 0.2;
      p.line([[x, top - 0.2], [x + p.rng.range(-0.05, 0.05), end]], 0.045, { h: 0.85, a: i % 7 === 0 ? 0.82 : 0.56 }, 0.75);
    }
    for (const [y, w] of [[top + 1.6, 0.9], [foot - 0.7, 0.62]] as const) {
      p.rect(0, y - w / 2, BACK_WIDTH, w, { h: 0.7, a: 0.24 });
      p.rect(0, y - w / 2, BACK_WIDTH, 0.13, { h: 0.98, a: 0.38 });
      for (let x = 0.8; x < BACK_WIDTH; x += 1.3) p.rect(x, y - w / 2 - 0.16, 0.12, w + 0.32, { h: 0.95, a: 0.36 });
    }
    for (let i = 0; i < 6; i++) {
      const x = 2.4 + i * 4.7;
      p.rect(x - 0.12, top + 2, 0.24, 1.7, { h: 0.5, a: 0.24 });
      p.oval(x, top + 3, 0.34, 0.72, { h: 0.8, a: 0.72 });
      p.line([[x - 0.3, top + 2.8], [x + 0.3, top + 3]], 0.04, { h: 0.4, a: 0.4 });
    }
  },
  weather: { stains: 6, cracks: 0, of: SOOT }
};

export const loom: Decor = {
  silk: 1, doorSilk: 1, cables: true, parcels: true,
  picture, hang, back,
  rooms: [spoolStore, dormitory, spoolStore],
  course: { of: [OAK, SOOT, WALNUT], rows: 20, bite: 0.4, tone: 0.32, height: 0.6, uneven: 0.2, planks: true },
  iron: IRON,
  frame: [OAK, SILK],
  homes: [
    hole(17.2, 9, 0.45), hole(8, 21.5, 0.5), hole(20.9, 29.6, 0.5),
    clutch(23.2, 2.9, 0.6), clutch(4.9, 15.9, 0.7), clutch(23, 37, 0.6),
    perch(14, 1.2), perch(14, 14.2)
  ],
  life: {}
};
