/** Roof: the walls have stopped. Girders, wheels, and the sky getting ready. */
import { distance } from "../../../shared/math.ts";
import { wheel } from "../paint/ornaments.ts";
import { clutch, perch } from "../paint/homes.ts";
import type { Ink, Pad, Pts } from "../paint/pad.ts";
import { IRON, RUST, ZINC } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import type { Picture } from "../paint/stage.ts";
import { under } from "../paint/stage.ts";
import { strand } from "../paint/surfaces.ts";
import { loft, spoolStore } from "../shaft/rooms.ts";
import type { BackWall, Decor } from "./decor.ts";

/** Roof: the wheel that used to do her job, and the day. */
const picture: Picture = (p) => {
  p.rect(-5, -12, 10, 12.2, { h: 0.2, a: 0.14 });
  for (let r = 0; r < 10; r++) p.rect(-5, -12 + r * 1.2, 10, 0.07, { h: 0.1, a: 0.07 });
  // Two doors that do not quite meet.
  p.poly([[1.6, -12], [2.9, -12], [3.5, -0.9], [1.5, -0.9]], { h: 0.5, a: 1, e: 1 });
  p.wash("E", 2.3, -6, 4.4, 7, 1, 0.5);
  p.poly([[1.5, -0.9], [3.5, -0.9], [2.3, 0], [-3.4, 0]], { h: 0.5, a: 0.9, e: 0.62 });
  const body: Ink = { h: 0.7, a: 0.13, e: 0 };
  const edge: Ink = { h: 1, a: 0.5, e: 0.16 };
  under(p, -1.5, -0.2, 3);
  wheel(p, -1.4, -5.4, 3.35, body, edge, 6);
  for (const s of [-1, 1]) p.line([[-1.4, -5.4], [-1.4 + s * 2.5, -0.2]], 0.42, body);
  p.line([[-1.4, -5.6], [1, -0.4]], 0.07, edge);
  p.line([[-4.75, -5.4], [-4.75, 0]], 0.13, { h: 0.9, a: 0.3, e: 0 });
  // Silk where the cable was.
  for (let i = 0; i < 7; i++) p.hoop(-1.4, -5.4, 3.44 + i * 0.05, 3.44 + i * 0.05, 0.035, { h: 1, a: 0.8 }, 0.7);
  strand(p, -1.4, -8.9, 3.4, -11.6, 0.6, 0.05, 0.9);
};

/** Bracing with the weather coming through it. */
function hang(p: Pad, cx: number): void {
  const g = (a: Pts, w: number): void => {
    p.line(a, w, { h: 0.6, a: 0.16 });
    p.line(a.map(([x, y]) => [x, y - w * 0.36] as const), w * 0.18, { h: 1, a: 0.34 });
  };
  g([[cx - 8.8, 3], [cx + 8.8, 9]], 0.5);
  g([[cx + 8.8, 2.6], [cx + 1, 6]], 0.36);
  g([[cx - 8.8, 17], [cx - 2.2, 14.6]], 0.44);
  p.line([[cx - 2.4, 14.8], [cx - 2.1, 16.6]], 0.12, { h: 0.6, a: 0.2 });
  for (const x of [-7.4, -7, 6.2]) p.line([[cx + x, -1], [cx + x, 41]], 0.14, { h: 0.7, a: 0.2 });
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.5, a: 0.66, e: 0.05 });
    for (let i = 0; i < 30; i++) {
      const x = p.rng.range(-2, BACK_WIDTH);
      const y = p.rng.range(0, p.uh);
      const w = p.rng.range(3, 8);
      const d = p.rng.next() < 0.5;
      p.wrap(() => {
        p.wash("C", x, y, w, w * 0.16, d ? 0.42 : 0.86, 0.55);
        if (!d) p.wash("E", x, y + 0.4, w, w * 0.14, 1, 0.16);
      });
    }
  },
  storey: (p, top, foot, f) => {
    const iron: Ink = { h: 0.55, a: 0.13, e: 0 };
    const edge: Ink = { h: 1, a: 0.3, e: 0 };
    const girder = (ax: number, ay: number, bx: number, by: number, w: number): void => {
      p.line([[ax, ay], [bx, by]], w, iron);
      const d = distance(bx - ax, by - ay);
      const nx = (by - ay) / d;
      const ny = -(bx - ax) / d;
      const o = w * 0.4 * (ny > 0 ? -1 : 1);
      p.line([[ax + nx * o, ay + ny * o], [bx + nx * o, by + ny * o]], w * 0.16, edge);
    };
    for (const s of [-1, 1]) {
      girder(CX + s * 10.4, top - 1, CX + s * 10.4, foot + 1, 1.3);
      girder(CX + s * 6.8, top - 1, CX + s * 6.8, foot + 1, 0.36);
      for (let k = 0; k < 3; k++) {
        const y = top + k * 4.333;
        girder(CX + s * 10.4, y, CX + s * 6.8, y + 4.333, 0.2);
        girder(CX + s * 6.8, y, CX + s * 10.4, y + 4.333, 0.2);
      }
      // What is left of the cladding.
      for (let k = 0; k < 9; k++) if (p.rng.next() < 0.62) p.rect(CX + s * 12.6 - 1.6, top + k * 1.45, 3.2, 1.5, { h: 0.4 + (k % 2) * 0.12, a: 0.2, e: 0 });
    }
    // Old winding gear, too heavy to carry off.
    if (f !== 1) wheel(p, CX + (f ? 2.6 : -2.8), top + 6.8, f ? 3 : 3.7, iron, edge);
    else {
      girder(CX - 7, top + 9.6, CX + 7, top + 4, 0.4);
      girder(CX - 7, top + 3.2, CX - 0.6, top + 7, 0.3);
    }
    girder(0, top, BACK_WIDTH, top, 0.9);
    for (let x = 0.6; x < BACK_WIDTH; x += 1.2) p.oval(x, top + 0.02, 0.1, 0.1, edge);
  },
  weather: { stains: 0, cracks: 0, of: RUST }
};

export const roof: Decor = {
  silk: 0.35, doorSilk: 0.4, cables: false, parcels: false,
  picture, hang, back,
  rooms: [loft, spoolStore, loft],
  course: { of: [IRON, ZINC, RUST], rows: 27, bite: 1.1, tone: 0.3, height: 0.62, uneven: 0.2, rivets: true },
  iron: IRON,
  frame: [ZINC, RUST],
  homes: [
    clutch(22.4, 27.3, 0.5),
    perch(10, 0), perch(18, 13), perch(14, 26)
  ],
  life: {}
};
