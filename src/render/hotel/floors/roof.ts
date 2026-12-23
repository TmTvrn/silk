/** Roof: the walls have stopped. Girders, wheels, and the sky getting ready. */
import { distance } from "../../../shared/math.ts";
import { winding as picture } from "../doorways/roof.ts";
import { roof as life, WHEELS } from "../life/roof.ts";
import { clutch, perch } from "../paint/homes.ts";
import { wheel } from "../paint/ornaments.ts";
import type { Ink, Pad, Pts } from "../paint/pad.ts";
import { DAMP, DAY, IRON, RUST, SHELL, SLATE, SOOT, WALNUT, ZINC } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import { suitcase } from "../paint/traces.ts";
import { loft } from "../rooms/parlours.ts";
import { spoolStore } from "../rooms/stores.ts";
import type { BackWall, Decor } from "./decor.ts";

/** Bracing with the weather coming through it. */
function hang(p: Pad, cx: number): void {
  const g = (a: Pts, w: number): void => {
    p.line(a, w, { h: 0.6, a: 0.34, t: IRON });
    p.line(a.map(([x, y]) => [x, y - w * 0.36] as const), w * 0.18, { h: 1, a: 0.34 });
  };
  g([[cx - 8.8, 3], [cx + 8.8, 9]], 0.5);
  g([[cx + 8.8, 2.6], [cx + 1, 6]], 0.36);
  g([[cx - 8.8, 17], [cx - 2.2, 14.6]], 0.44);
  p.line([[cx - 2.4, 14.8], [cx - 2.1, 16.6]], 0.12, { h: 0.6, a: 0.2 });
  for (const [x, y, t] of [[-6, 4.2, 1.6], [3.4, 7.1, 2], [6.6, 3.6, 1.2], [-5.4, 15.8, 1.4]] as const) p.stain(cx + x, y, t, 0.9, RUST, 0.9);
  for (const x of [-7.4, -7, 6.2]) p.line([[cx + x, -1], [cx + x, 41]], 0.14, { h: 0.7, a: 0.2 });
}

/** The sign, from behind: it was only ever meant for people out there. Strokes of each letter, already the wrong way round. */
const LETTERS: readonly (readonly Pts[])[] = [
  [[[1, 0], [1, 2], [0, 2]]],
  [[[0, 0], [1, 0], [1, 2], [0, 2]], [[1, 1], [0.3, 1]]],
  [[[0, 0], [1, 0]], [[0.5, 0], [0.5, 2]]],
  [[[0.5, 0], [0.05, 0.4], [0, 1], [0.05, 1.6], [0.5, 2], [0.95, 1.6], [1, 1], [0.95, 0.4], [0.5, 0]]],
  [[[0, 0], [0, 2]], [[1, 0], [1, 2]], [[0, 1], [1, 1]]]
];
function sign(p: Pad, top: number): void {
  const [w, k] = [1.75, 2.1];
  LETTERS.forEach((letter, i) => {
    // The second one has slipped.
    const [x, y] = [CX - 6.5 + i * 2.75, top + 4 + (i === 1 ? 0.5 : 0)];
    p.at(x, y, () => {
      for (const part of letter) {
        const at = part.map(([u, v]) => [u * w, v * k] as const);
        p.line(at, 0.62, { h: 0.5, a: 0.4, e: 0, t: SOOT });
        p.line(at, 0.38, { h: 0.3, a: 0.34, t: IRON });
        p.line(at.map(([u, v]) => [u, v - 0.26] as const), 0.06, { h: 1, a: 0.62 });
        for (const [u, v] of at) p.oval(u, v, 0.1, 0.1, { h: 1, a: 0.6 });
      }
      for (const u of [0.2, 0.8]) p.line([[u * w, 2 * k], [u * w, 2 * k + 5]], 0.12, { h: 0.6, a: 0.36, t: IRON });
    }, i === 1 ? 0.12 : 0);
  });
  for (const v of [3.4, 8.9]) p.line([[CX - 7, top + v], [CX + 7, top + v]], 0.16, { h: 0.7, a: 0.36, t: IRON });
}

/** Somebody's umbrella, blown inside out. It did get them this far. */
function umbrella(p: Pad, x: number, y: number, k: number): void {
  p.at(x, y, () => {
    const q = new Path2D();
    q.moveTo(-1.3 * k, -0.5 * k);
    q.quadraticCurveTo(-0.7 * k, 0.3 * k, 0, 0.36 * k);
    q.quadraticCurveTo(0.7 * k, 0.3 * k, 1.3 * k, -0.5 * k);
    q.quadraticCurveTo(0.95 * k, -0.3 * k, 0.62 * k, -0.62 * k);
    q.quadraticCurveTo(0.3 * k, -0.2 * k, 0, -0.66 * k);
    q.quadraticCurveTo(-0.3 * k, -0.2 * k, -0.62 * k, -0.62 * k);
    q.quadraticCurveTo(-0.95 * k, -0.3 * k, -1.3 * k, -0.5 * k);
    p.fill(q, { h: 0.7, a: 0.2, e: 0, t: SLATE });
    for (const u of [-0.62, 0, 0.62]) p.line([[0, 0.36 * k], [u * k, -0.62 * k]], 0.04 * k, { h: 1, a: 0.42 });
    p.line([[0, -0.8 * k], [0, 1.7 * k], [0.16 * k, 1.9 * k], [0.34 * k, 1.72 * k]], 0.07 * k, { h: 0.9, a: 0.24, t: WALNUT });
  }, 0.5);
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.5, a: 0.6, e: 0.05, t: DAY });
    // Long flat cloud: a dark belly, a lit back, and a warm edge to it on the side the day is coming from.
    for (let i = 0; i < 34; i++) {
      const [x, y, w] = [p.rng.range(-2, BACK_WIDTH), p.rng.range(0, p.uh), p.rng.range(3, 8)];
      const dark = p.rng.next() < 0.45;
      p.wrap(() => {
        p.wash("C", x, y, w, w * 0.16, dark ? 0.46 : 0.78, 0.5);
        p.stain(x + 1, y + w * 0.1, w, w * 0.13, dark ? SLATE : SHELL, 0.9);
        if (!dark) p.wash("E", x, y + 0.4, w, w * 0.12, 1, 0.14);
      });
    }
  },
  storey: (p, top, foot, f) => {
    if (f === 1) sign(p, top);
    const iron: Ink = { h: 0.55, a: 0.13, e: 0, t: IRON };
    const edge: Ink = { h: 1, a: 0.32, e: 0 };
    const girder = (ax: number, ay: number, bx: number, by: number, w: number): void => {
      p.line([[ax, ay], [bx, by]], w, iron);
      const d = distance(bx - ax, by - ay);
      const [nx, ny] = [(by - ay) / d, -(bx - ax) / d];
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
        p.oval(CX + s * 8.6, y + 2.17, 0.3, 0.3, { h: 0.8, a: 0.17, t: RUST });
        p.stain(CX + s * 6.8, y + 1, 0.4, 1.6, RUST, 0.9);
      }
      // What is left of the cladding.
      for (let k = 0; k < 9; k++) if (p.rng.next() < 0.62) p.rect(CX + s * 12.6 - 1.6, top + k * 1.45, 3.2, 1.5, { h: 0.4 + (k % 2) * 0.12, a: 0.2, e: 0, t: k % 3 ? ZINC : RUST });
    }
    // Old winding gear, too heavy to carry off. The spokes are in life/, and turn.
    const gear = WHEELS[f];
    if (gear) wheel(p, CX + gear.x, top + 6.8, gear.r, iron, edge, 0);
    else {
      girder(CX - 7, top + 9.6, CX + 7, top + 4, 0.4);
      girder(CX - 7, top + 3.2, CX - 0.6, top + 7, 0.3);
    }
    girder(0, top, BACK_WIDTH, top, 0.9);
    for (let x = 0.6; x < BACK_WIDTH; x += 1.2) p.oval(x, top + 0.02, 0.1, 0.1, edge);
    for (let x = 3; x < BACK_WIDTH; x += 5.3) p.stain(x + f, top + 0.4, 1.4, 0.7, RUST, 0.85);
    if (f === 0) umbrella(p, 19.7, top + 4.3, 1.1);
    else if (f === 2) suitcase(p, 9.4, top - 0.45, 1.7, 1.1, SLATE, 0.22);
  },
  weather: { stains: 0, cracks: 0 }
};

export const roof: Decor = {
  silk: 0.35, doorSilk: 0.4, quiet: 0.35, cables: false, parcels: false,
  picture, hang, back,
  rooms: [loft(false), spoolStore(4), loft(true)],
  course: { of: [IRON, ZINC, RUST, DAMP], rows: 27, bite: 1.1, tone: 0.3, height: 0.62, uneven: 0.2, rivets: true },
  iron: IRON,
  frame: [ZINC, RUST],
  homes: [
    clutch(22.4, 27.3, 0.5),
    perch(10, 0), perch(18, 13), perch(14, 26)
  ],
  life
};
