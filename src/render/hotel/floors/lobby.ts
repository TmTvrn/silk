/** Lobby: cold stone and grandeur, the gates still shut. */
import { shine } from "../paint/ornaments.ts";
import { clutch, hole, perch } from "../paint/homes.ts";
import type { Pad } from "../paint/pad.ts";
import { BRASS, DAMP, IRON, MARBLE, SLATE } from "../paint/pigments.ts";
import { BACK_WIDTH, CX, DARK, STOREY } from "../paint/sizes.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp, room, under } from "../paint/stage.ts";
import { cobweb, ledge, masonry, shoulder } from "../paint/surfaces.ts";
import { bedroom, musicRoom, windowed } from "../shaft/rooms.ts";
import type { BackWall, Decor } from "./decor.ts";

/** Reception: a wall of keys with one hook empty, a bell, a book under a web. */
const picture: Picture = (p) => {
  room(p, { h: 0.3, a: 0.44 }, { h: 0.4, a: 0.4 });
  p.rect(-3.3, -9.6, 6.6, 5.3, { h: 0.7, a: 0.3 });
  p.rect(-3.1, -9.4, 6.2, 4.9, { h: 0.2, a: 0.2 });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
    const x = -2.64 + c * 0.88;
    const y = -9.15 + r * 1.2;
    p.rect(x - 0.4, y, 0.8, 1.08, { h: 0.34, a: 0.34 });
    p.oval(x, y + 0.14, 0.07, 0.07, { h: 1, a: 0.8 });
    if (r === 1 && c === 5) {
      // Yours.
      p.wash("E", x, y + 0.5, 0.5, 0.6, 1, 0.36);
      continue;
    }
    p.hoop(x, y + 0.3, 0.13, 0.13, 0.06, { h: 1, a: 0.95 });
    p.line([[x, y + 0.42], [x, y + 0.86], [x + 0.13, y + 0.86]], 0.07, { h: 1, a: 0.95 });
  }
  under(p, 0, -0.3, 5);
  p.rect(-4.7, -3.4, 9.4, 3.1, { h: 0.6, a: 0.34 });
  for (let i = 0; i < 6; i++) p.rect(-4.45 + i * 1.52, -2.8, 1.3, 2.1, { h: 0.42, a: 0.26 });
  p.rect(-5, -3.75, 10, 0.42, { h: 0.95, a: 0.58 });
  // The bell.
  p.poly([[-3.1, -3.75], [-1.9, -3.75], [-2, -3.95], [-3, -3.95]], { h: 0.8, a: 0.4 });
  const dome = new Path2D();
  dome.arc(-2.5, -3.95, 0.5, Math.PI, 0);
  dome.closePath();
  p.fill(dome, { h: 0.95, a: 0.95 });
  p.oval(-2.5, -4.52, 0.1, 0.1, { h: 1, a: 1 });
  // The guest book.
  for (const s of [-1, 1]) p.poly([[2.7, -3.85], [2.7 + s * 1.3, -4.05], [2.7 + s * 1.12, -4.5], [2.7, -4.3]], { h: 0.9, a: 0.84 });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) p.line([[2.7 + s * 0.2, -4.02 - i * 0.12], [2.7 + s * 0.98, -4.14 - i * 0.12]], 0.035, { h: 0.5, a: 0.34 });
  cobweb(p, 4.2, -5.7, 2.2, 1.5, 3, 0.9);
  // A shaded lamp, still on.
  p.rect(-4.3, -5.1, 0.12, 1.4, { h: 0.9, a: 0.7 });
  p.poly([[-4.95, -5], [-3.55, -5], [-3.8, -5.55], [-4.7, -5.55]], { h: 0.8, a: 0.5, e: 0.55 });
  lamp(p, -4.2, -4.6, 3.6, 0.8);
};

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

const pilasters = (p: Pad, x: number, w: number, a: number): void => {
  for (const s of [-1, 1]) {
    p.rect(CX + s * x - w / 2, -1, w, p.uh + 2, { h: 0.6, a });
    for (let i = -2; i <= 2; i++) p.rect(CX + s * x + i * w * 0.176 - w * 0.048, -1, w * 0.096, p.uh + 2, { h: 0.42, a: a * 0.74 });
  }
};

/** A stepped lift doorway, for the floors that still have them. */
function doorway(p: Pad, top: number, foot: number, a: number, inside: (q: Path2D, dy: number) => void): void {
  const dy = top + 3.5;
  const arch = (g: number): Path2D => shoulder(CX, dy - g, foot - 0.7, 3.5 + g, 1.5 + g * 0.5);
  p.fill(arch(1.15), { h: 0.62, a });
  p.fill(arch(0.78), { h: 0.74, a: a * 1.1 });
  p.fill(arch(0.4), { h: 0.58, a: a * 0.92 });
  const q = arch(0);
  p.fill(q, DARK);
  p.within(q, () => inside(q, dy));
  const dial = new Path2D();
  dial.arc(CX, dy - 1.35, 1.4, Math.PI, 0);
  dial.closePath();
  p.fill(dial, { h: 0.82, a: a * 1.2 });
  const face = new Path2D();
  face.arc(CX, dy - 1.35, 1.14, Math.PI, 0);
  face.closePath();
  p.fill(face, { h: 0.5, a: a * 0.75 });
}

const back: BackWall = {
  ground: (p) => {
    masonry(p, 0, BACK_WIDTH, 2.1, STOREY / 12, 0.42, 0.16, [SLATE, SLATE, MARBLE, DAMP]);
    pilasters(p, 7.1, 2.5, 0.46);
  },
  storey: (p, top, foot, f) => {
    const lamp = [0.62, 0, 0.3][f] as number;
    doorway(p, top, foot, 0.5, (q, dy) => {
      const base = foot - 0.7;
      if (lamp > 0) shine(p, q, CX + 0.6, base - 1.2, 5.6, 7.4, lamp);
      p.line([[CX - 3.5, base], [CX - 1.3, base - 1.9]], 0.05, { h: 0.12, a: 0.18 });
      p.line([[CX + 3.5, base], [CX + 1.3, base - 1.9]], 0.05, { h: 0.12, a: 0.18 });
      p.rect(CX - 1.3, dy + 1.9, 2.6, base - dy - 3.8, { h: 0.09, a: 0.14, e: lamp * 0.5 });
      const step = (7 / 9) * ([1, 0.45, 0.72][f] as number);
      for (let i = 0; i <= 9; i++) p.rect(CX - 3.555 + i * step, dy, 0.11, base - dy, { h: 0.5, a: 0.24, e: 0 });
      for (let i = 0; i < 9; i++) {
        const x = CX - 3.5 + i * step;
        for (let y = dy + 0.4; y < base - 0.8; y += 1.5) {
          p.line([[x, y], [x + step, y + 1.5]], 0.07, { h: 0.44, a: 0.22, e: 0 });
          p.line([[x + step, y], [x, y + 1.5]], 0.07, { h: 0.48, a: 0.24, e: 0 });
        }
      }
    });
    for (const s of [-1, 1]) {
      const x = CX + s * 10.6;
      p.poly([[x - 0.55, top + 5.1], [x + 0.55, top + 5.1], [x + 0.18, top + 6.8], [x - 0.18, top + 6.8]], { h: 0.86, a: 0.56 });
    }
    ledge(p, top, MARBLE);
  },
  weather: { stains: 22, cracks: 7, of: DAMP }
};

export const lobby: Decor = {
  silk: 0.12, doorSilk: 0, cables: true, parcels: false,
  picture, hang, back,
  rooms: [bedroom, windowed, musicRoom],
  course: { of: [SLATE, MARBLE, DAMP], rows: 45, bite: 1, tone: 0.4, height: 0.62, uneven: 0.24 },
  iron: IRON,
  frame: [MARBLE, BRASS],
  homes: [
    hole(8.7, 9.2, 0.5), hole(22.9, 19, 0.6), hole(5, 34.4, 0.6), hole(19.3, 28.4, 0.4),
    clutch(23.2, 14.6, 0.6), clutch(4.9, 1.7, 0.5),
    perch(11, 13), perch(17, 26)
  ],
  life: {}
};
