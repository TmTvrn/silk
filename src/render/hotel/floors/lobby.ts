/** Lobby: cold stone and grandeur, the gates still shut. */
import { label as spill, reception as picture } from "../doorways/lobby.ts";
import { lobby as life } from "../life/lobby.ts";
import { shine } from "../paint/ornaments.ts";
import { clutch, hole, perch } from "../paint/homes.ts";
import type { Ink, Pad } from "../paint/pad.ts";
import { BLUING, BRASS, DAMP, IRON, MARBLE, OAK, SHELL, SLATE, VERDIGRIS, WALNUT } from "../paint/pigments.ts";
import { BACK_WIDTH, CX, DARK, STOREY } from "../paint/sizes.ts";
import { ledge, masonry, shoulder, tendril } from "../paint/surfaces.ts";
import { coat, hanger, hatbox, shoes, suitcase, tally } from "../paint/traces.ts";
import { bedroom, gallery } from "../rooms/bedrooms.ts";
import { musicRoom } from "../rooms/parlours.ts";
import type { BackWall, Decor } from "./decor.ts";

/** One heavy cross-frame, bent out of true, and a brace that gave way. */
function hang(p: Pad, cx: number): void {
  p.line([[cx - 8.6, 5], [cx + 8.6, 5.5]], 0.62, { h: 0.6, a: 0.32 });
  p.line([[cx - 8.6, 4.75], [cx + 8.6, 5.25]], 0.1, { h: 0.95, a: 0.44 });
  p.line([[cx - 8.6, 9.4], [cx - 5.2, 5.2]], 0.3, { h: 0.5, a: 0.28 });
  p.line([[cx + 8.6, 9.6], [cx + 5.4, 5.5]], 0.3, { h: 0.5, a: 0.28 });
  p.line([[cx - 8.6, 15], [cx - 3.1, 17.4]], 0.44, { h: 0.55, a: 0.3 });
  p.line([[cx - 3.1, 17.4], [cx - 2.5, 18.5]], 0.3, { h: 0.5, a: 0.28 });
  p.line([[cx + 8.6, 28.6], [cx + 6.9, 28.9]], 0.44, { h: 0.55, a: 0.3 });
}

/** Fluted, with something green growing out of the top of each, in brass. */
const pilasters = (p: Pad, x: number, w: number, a: number): void => {
  for (const s of [-1, 1]) {
    p.rect(CX + s * x - w / 2, -1, w, p.uh + 2, { h: 0.6, a, t: MARBLE });
    for (let i = -2; i <= 2; i++) {
      p.rect(CX + s * x + i * w * 0.176 - w * 0.048, -1, w * 0.096, p.uh + 2, { h: 0.42, a: a * 0.74 });
      p.rect(CX + s * x + i * w * 0.176 + w * 0.05, -1, w * 0.02, p.uh + 2, { h: 0.7, a: a * 1.2 });
    }
  }
};

/** A stepped lift doorway, for the floors that still have them. */
function doorway(p: Pad, top: number, foot: number, a: number, inside: (q: Path2D, dy: number) => void): void {
  const dy = top + 3.5;
  const arch = (g: number): Path2D => shoulder(CX, dy - g, foot - 0.7, 3.5 + g, 1.5 + g * 0.5);
  p.fill(arch(1.15), { h: 0.62, a, t: MARBLE });
  p.fill(arch(0.78), { h: 0.74, a: a * 1.1 });
  p.fill(arch(0.4), { h: 0.58, a: a * 0.86, t: SLATE });
  p.stroke(arch(0.2), 0.12, { h: 1, a: a * 1.1, t: BRASS });
  const q = arch(0);
  p.fill(q, { ...DARK, t: WALNUT });
  p.within(q, () => inside(q, dy));
  const half = (r: number, h: number, k: number, t = BRASS): void => {
    const d = new Path2D();
    d.arc(CX, dy - 1.35, r, Math.PI, 0);
    d.closePath();
    p.fill(d, { h, a: a * k, t });
  };
  half(1.4, 0.82, 1.1);
  half(1.14, 0.5, 0.9, MARBLE);
  for (let i = 0; i < 7; i++) p.line([[CX + Math.cos(Math.PI + i * 0.5236) * 0.8, dy - 1.4 + Math.sin(Math.PI + i * 0.5236) * 0.8], [CX + Math.cos(Math.PI + i * 0.5236) * 1.02, dy - 1.4 + Math.sin(Math.PI + i * 0.5236) * 1.02]], 0.05, { h: 0.3, a: 0.16 });
}

/** The corridor behind the gates, with its carpet still down, and the gates themselves. */
function corridor(p: Pad, q: Path2D, dy: number, base: number, lit: number, shut: number): void {
  if (lit > 0) shine(p, q, CX + 0.6, base - 1.2, 5.6, 7.4, lit);
  p.poly([[CX - 3.5, base], [CX - 1.3, base - 1.9], [CX + 1.3, base - 1.9], [CX + 3.5, base]], { h: 0.2, a: 0.16 });
  p.poly([[CX - 1.7, base], [CX - 0.7, base - 1.9], [CX + 0.7, base - 1.9], [CX + 1.7, base]], { h: 0.24, a: 0.24, t: SHELL });
  for (const s of [-1, 1]) for (const u of [0.2, 0.62]) {
    const x = CX + s * (3.5 - u * 2.2);
    p.poly([[x, base - u * 1.9], [x - s * 0.6, base - u * 1.9 - 0.52], [x - s * 0.6, base - 5.4 + u * 1.2], [x, base - 5.9 + u * 1.4]], { h: 0.3, a: 0.15 });
  }
  p.rect(CX - 1.3, dy + 1.9, 2.6, base - dy - 3.8, { h: 0.09, a: 0.14, e: lit * 0.5 });
  const step = (7 / 9) * shut;
  const bar = (h: number, a: number): Ink => ({ h, a, e: 0, t: VERDIGRIS });
  for (let i = 0; i <= 9; i++) p.rect(CX - 3.555 + i * step, dy, 0.11, base - dy, bar(0.5, 0.3));
  for (let i = 0; i < 9; i++) {
    const x = CX - 3.5 + i * step;
    for (let y = dy + 0.4; y < base - 0.8; y += 1.5) {
      p.line([[x, y], [x + step, y + 1.5]], 0.07, bar(0.44, 0.26));
      p.line([[x + step, y], [x, y + 1.5]], 0.07, bar(0.48, 0.28));
    }
  }
}

const back: BackWall = {
  ground: (p) => {
    masonry(p, 0, BACK_WIDTH, 2.1, STOREY / 12, 0.42, 0.16, [SLATE, SLATE, MARBLE, DAMP]);
    pilasters(p, 7.1, 2.5, 0.46);
  },
  storey: (p, top, foot, f) => {
    const base = foot - 0.7;
    doorway(p, top, foot, 0.5, (q, dy) => corridor(p, q, dy, base, [0.62, 0, 0.3][f] as number, [1, 0.45, 0.72][f] as number));
    for (const s of [-1, 1]) {
      p.rect(CX + s * 7.1 - 1.4, top + 2.7, 2.8, 0.26, { h: 0.86, a: 0.56, t: MARBLE });
      for (const o of [-1, 1]) tendril(p, CX + s * 7.1 + o * 0.12, top + 2.7, 1.05, o, { h: 0.9, a: 0.52, t: VERDIGRIS });
      p.rect(CX + s * 7.1 - 1.36, foot - 1.9, 2.72, 1.2, { h: 0.74, a: 0.5, t: MARBLE });
    }
    ledge(p, top, MARBLE);
    if (f === 1) {
      // Nobody came down for it.
      const y = top - 0.95;
      suitcase(p, 20.4, y, 2.2, 1.3, WALNUT, 0.36);
      suitcase(p, 20.1, y - 1.3, 1.7, 0.9, VERDIGRIS, 0.42);
      suitcase(p, 22.3, y, 1.1, 1.7, BLUING, 0.36);
      hatbox(p, 20.2, y - 2.2, 0.55, SHELL, 0.5);
      shoes(p, 11.1, base, 0.62);
    } else if (f === 2) {
      coat(p, 9, top + 4.6, 0.95, OAK, 0.34);
      hanger(p, 15.8, base - 3.4, 0.9, 0.08);
      tally(p, 5.7, top + 6.6, 0.8, 34);
    }
  },
  weather: { stains: 26, cracks: 8, of: VERDIGRIS }
};

export const lobby: Decor = {
  silk: 0.12, doorSilk: 0, quiet: 0.4, cables: true, parcels: false,
  picture, spill, hang, back,
  rooms: [bedroom, gallery(true), musicRoom],
  course: { of: [SLATE, MARBLE, DAMP], rows: 45, bite: 1, tone: 0.4, height: 0.62, uneven: 0.24 },
  iron: IRON,
  frame: [MARBLE, BRASS],
  homes: [
    hole(8.7, 9.2, 0.5), hole(22.9, 19, 0.6), hole(5, 34.4, 0.6), hole(19.3, 28.4, 0.4),
    clutch(23.2, 14.6, 0.6), clutch(4.9, 1.7, 0.5),
    perch(11, 13), perch(17, 26)
  ],
  life
};
