/** Ballroom: damask, and mirrors with nothing in them. */
import { parcel } from "../paint/guests.ts";
import { clutch, hole, perch } from "../paint/homes.ts";
import type { Pad } from "../paint/pad.ts";
import { BRASS, IRON, MARBLE_ROSE, SLATE, SOOT } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp, room, under } from "../paint/stage.ts";
import { ledge, round } from "../paint/surfaces.ts";
import { musicRoom, windowed } from "../shaft/rooms.ts";
import type { BackWall, Decor } from "./decor.ts";

/** Ballroom: the chandelier's glass has been replaced. She swept up. */
const picture: Picture = (p) => {
  room(p, { h: 0.3, a: 0.42 }, { h: 0.5, a: 0.5 }, 11);
  for (const y of [-0.5, -1.05, -1.5]) p.line([[-5, y], [5, y]], 0.04, { h: 0.2, a: 0.2 });
  for (const x of [-2.3, 0, 2.3]) {
    const g = new Path2D();
    g.moveTo(x - 0.85, -2.4);
    g.lineTo(x - 0.85, -6.4);
    g.arc(x, -6.4, 0.85, Math.PI, 0);
    g.lineTo(x + 0.85, -2.4);
    g.closePath();
    p.fill(g, { h: 0.2, a: 0.22 });
    p.stroke(g, 0.16, { h: 1, a: 0.72 });
  }
  p.line([[0, -12], [0, -10.6]], 0.13, { h: 0.9, a: 0.7 });
  for (const [y, r] of [[-10.2, 1.7], [-9, 3.5]] as const) {
    p.hoop(0, y, r, r * 0.17, 0.17, { h: 1, a: 0.86 });
    for (const s of [-1, 1]) p.line([[0, y - 1.1], [s * r, y]], 0.07, { h: 1, a: 0.7 });
    const n = r > 2 ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      const x = u * r;
      const dy = y + Math.sqrt(1 - u * u) * r * 0.16;
      const l = 0.5 + ((i * 5) % 3) * 0.32;
      p.line([[x, dy], [x, dy + l]], 0.045, { h: 1, a: 0.9 });
      parcel(p, x, dy + l + 0.56, 0.58, 0.84);
      if (i % 2) lamp(p, x, dy - 0.3, 1.2, 0.8);
    }
  }
  // Wings, and the broom.
  under(p, 2.9, -0.2, 2.2);
  for (let i = 0; i < 34; i++) {
    const u = p.rng.range(-1, 1);
    const y = -0.35 - (1 - Math.abs(u)) * 1.55 * p.rng.next();
    p.at(2.9 + u * 1.9, y, () => {
      p.poly([[0, 0], [0.74, -0.42], [0.86, -0.1], [0.42, 0.14]], { h: 0.7 + (i % 3) * 0.12, a: 0.62 + (i % 4) * 0.1 });
      p.line([[0, 0], [0.78, -0.26]], 0.03, { h: 0.4, a: 0.36 });
    }, p.rng.range(-0.7, 0.5), u > 0 ? 1 : -1);
  }
  p.line([[-3.9, -7.2], [-2.9, -1.7]], 0.15, { h: 0.95, a: 0.6 });
  p.poly([[-3.1, -1.9], [-2.7, -1.96], [-2.1, -0.3], [-3.2, -0.2]], { h: 0.8, a: 0.62 });
  for (let i = 0; i < 6; i++) p.line([[-2.95 + i * 0.05, -1.7], [-3.1 + i * 0.18, -0.25]], 0.035, { h: 0.4, a: 0.3 });
  p.line([[-3.1, -1.6], [-2.6, -1.68]], 0.08, { h: 1, a: 0.9 });
};

/** A dropped swag, its rope, and strings of glass. */
function hang(p: Pad, cx: number): void {
  const drape = new Path2D();
  drape.moveTo(cx - 8.8, 2);
  drape.bezierCurveTo(cx - 5, 8, cx - 1, 7, cx + 1, 3.4);
  for (let k = 0; k < 7; k++) p.at(0, k * -0.34, () => p.stroke(drape, 0.42, { h: 0.45 + (k % 2) * 0.35, a: 0.28 + (k % 2) * 0.1 }));
  p.line([[cx + 1, -1], [cx + 1, 3.4]], 0.14, { h: 0.9, a: 0.5 });
  for (let i = 0; i < 5; i++) {
    const x = cx + 3.2 + i * 1.15;
    const l = 5 + ((i * 7) % 5) * 1.3;
    p.line([[x, -1], [x, l]], 0.03, { h: 0.9, a: 0.6 });
    for (let y = 0.4; y < l; y += 0.8) p.poly([[x, y - 0.2], [x + 0.13, y], [x, y + 0.26], [x - 0.13, y]], { h: 1, a: 0.8 });
  }
  p.line([[cx - 8.6, 14.6], [cx - 4.6, 13.8], [cx - 3.4, 14.8]], 0.3, { h: 0.8, a: 0.5 });
  p.hoop(cx - 3.8, 13.6, 0.7, 0.7, 0.16, { h: 0.95, a: 0.6 });
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.42, a: 0.36 });
    for (let r = 0; r < 24; r++) {
      for (let c = 0; c < 18; c++) {
        const x = c * 1.625 + (r % 2) * 0.8125;
        const y = r * 1.625;
        p.poly([[x, y - 0.62], [x + 0.34, y], [x, y + 0.62], [x - 0.34, y]], { h: 0.5, a: 0.44 });
        p.oval(x, y, 0.12, 0.2, { h: 0.6, a: 0.34 });
      }
    }
  },
  storey: (p, top, foot, f) => {
    for (const s of [-1, 0, 1]) {
      const x = CX + s * 8.6;
      const w = s ? 2.3 : 3.6;
      const t = top + (s ? 2.7 : 1.7);
      const b = foot - 1.5;
      p.fill(round(x, t - 0.42, b + 0.42, w + 0.42), { h: 0.86, a: 0.66 });
      p.fill(round(x, t - 0.16, b + 0.16, w + 0.16), { h: 0.55, a: 0.44 });
      const glass = round(x, t, b, w);
      p.fill(glass, { h: 0.3, a: 0.2 });
      p.within(glass, () => {
        for (let i = -3; i < 5; i++) p.poly([[x + i * 1.7, b], [x + i * 1.7 + 0.7, b], [x + i * 1.7 + 4.4, t], [x + i * 1.7 + 3.7, t]], { a: 0.29 + 0.05 * (i & 1) }, 0.75, false);
        if ((f + s + 3) % 3 === 0) {
          // Something hit this one, once.
          const hx = x + 0.4;
          const hy = t + 4.4;
          for (let i = 0; i < 11; i++) {
            const a = i * 0.571 + p.rng.range(-0.15, 0.15);
            const r = p.rng.range(1.4, 4.6);
            p.line([[hx, hy], [hx + Math.cos(a) * r * 0.5, hy + Math.sin(a) * r * 0.55], [hx + Math.cos(a + 0.1) * r, hy + Math.sin(a + 0.1) * r]], 0.05, { h: 0.95, a: 0.75 }, 0.9, false);
          }
          p.poly([[hx - 0.7, hy - 0.5], [hx + 0.5, hy - 0.8], [hx + 0.9, hy + 0.4], [hx - 0.2, hy + 0.9]], { h: 0.05, a: 0.08 });
        }
      });
      // Gilt scrolls at the head of the frame.
      for (const o of [-1, 1]) {
        p.hoop(x + o * 0.62, t - 0.72, 0.42, 0.34, 0.15, { h: 1, a: 0.78 });
        p.line([[x + o * 1, t - 0.6], [x + o * 1.9, t - 0.1], [x + o * w, t + 0.9]], 0.16, { h: 1, a: 0.74 });
      }
      p.oval(x, t - 0.86, 0.34, 0.5, { h: 1, a: 0.82 });
      if (!s) continue;
      const cx = CX + s * 5;
      for (const o of [-1, 1]) {
        p.line([[cx, top + 7.6], [cx + o * 0.5, top + 7.9], [cx + o * 0.62, top + 7]], 0.12, { h: 1, a: 0.72 });
        p.rect(cx + o * 0.62 - 0.1, top + 6.2, 0.2, 0.8, { h: 0.9, a: 0.6 });
        if ((f + (s > 0 ? 1 : 0)) % 2 === 0) p.wash("E", cx + o * 0.62, top + 6, 1.3, 1.9, 1, 0.75);
      }
    }
    ledge(p, top, MARBLE_ROSE);
    // Swags of curtain, looped along the ledge. One has let go.
    for (let i = 0; i < 6; i++) {
      const x = i * 4.8 - 0.4;
      const gone = (i + f * 2) % 5 === 3;
      const drop = new Path2D();
      drop.moveTo(x, top + 0.2);
      if (gone) drop.bezierCurveTo(x + 0.2, top + 3, x + 0.8, top + 5.4, x + 0.3, top + 6.6);
      else drop.bezierCurveTo(x + 0.9, top + 2.4, x + 3.9, top + 2.4, x + 4.8, top + 0.2);
      for (let k = 0; k < 5; k++) p.at(0, gone ? 0 : k * -0.26, () => p.stroke(drop, 0.34 - k * 0.03, { h: 0.5 + (k % 2) * 0.3, a: 0.27 + (k % 2) * 0.08 }));
    }
  },
  weather: { stains: 14, cracks: 3, of: SOOT }
};

export const ballroom: Decor = {
  silk: 0.38, doorSilk: 0.3, cables: true, parcels: true,
  picture, hang, back,
  rooms: [windowed, musicRoom, windowed],
  course: { of: [MARBLE_ROSE, SLATE], rows: 33, bite: 0.5, tone: 0.4, height: 0.6, uneven: 0.16 },
  iron: IRON,
  frame: [MARBLE_ROSE, BRASS],
  homes: [
    hole(14.4, 6.1, 0.8), hole(5.8, 20.1, 0.8), hole(23, 33.1, 0.8), hole(9, 11.3, 0.4), hole(19, 24.4, 0.4),
    clutch(9.1, 27.4, 0.5), clutch(19.4, 1.6, 0.5),
    perch(14, 13), perch(14, 26)
  ],
  life: {}
};
