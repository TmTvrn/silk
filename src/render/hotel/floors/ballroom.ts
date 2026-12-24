/** Ballroom: damask, and mirrors with nothing in them. */
import { dance as picture, slipper as spill } from "../doorways/ballroom.ts";
import { ballroom as life, STRINGS } from "../life/ballroom.ts";
import { flake } from "../paint/age.ts";
import { parcel } from "../paint/guests.ts";
import { clutch, darn, hole, perch } from "../paint/homes.ts";
import type { Pad } from "../paint/pad.ts";
import { GILT, GLASS, IRON, LINEN, MARBLE_ROSE, SHELL, SILK, SLATE, SOOT, VERDIGRIS } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import { ledge, round, tendril } from "../paint/surfaces.ts";
import { fiddle, hatbox, shoes } from "../paint/traces.ts";
import { gallery } from "../rooms/bedrooms.ts";
import { musicRoom } from "../rooms/parlours.ts";
import type { BackWall, Decor } from "./decor.ts";

/** Velvet, in the folds it was left in. */
function velvet(p: Pad, path: Path2D, folds: number, step: number, w: number, a: number): void {
  p.at(0.12, 0.34, () => p.stroke(path, w, { a: 0.08 }, 0.4, false));
  for (let k = 0; k < folds; k++) p.at(0, k * -step, () => {
    p.stroke(path, w * (1 - k * 0.05), { h: 0.45 + (k % 2) * 0.35, a: a + (k % 2) * 0.11, t: SHELL });
    p.at(-0.03, -w * 0.3, () => p.stroke(path, w * 0.16, { h: 0.95, a: a * 1.9 }, 0.6));
  });
}

/** The big light, let halfway down to be dusted and never sent up again. She has been over it. */
function chandelier(p: Pad, x: number, y: number): void {
  p.line([[x, 4.8], [x, y - 2.6]], 0.09, { h: 0.7, a: 0.34, t: GILT });
  for (const o of [-1, -0.5, 0.5, 1]) p.line([[x, y - 2.6], [x + o * 1.5, y - 1], [x + o * 2.9, y]], 0.05, { h: 0.7, a: 0.28, t: GILT });
  for (const [dy, r] of [[0, 3], [1.3, 1.8]] as const) {
    p.hoop(x, y + dy, r, r * 0.2, 0.2, { h: 0.7, a: 0.3, t: GILT });
    p.hoop(x, y + dy - 0.05, r, r * 0.2, 0.06, { h: 1, a: 0.44, t: GILT });
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      const [u, v] = [x + Math.cos(a) * r, y + dy + Math.sin(a) * r * 0.2];
      p.line([[u, v], [u, v + 0.5]], 0.025, { h: 0.9, a: 0.36, t: SILK });
      p.poly([[u, v + 0.4], [u + 0.1, v + 0.62], [u, v + 0.95], [u - 0.1, v + 0.62]], { h: 1, a: 0.38, t: GLASS });
      if (dy === 0 && i % 2 === 0) p.rect(u - 0.08, v - 0.7, 0.16, 0.6, { h: 0.85, a: 0.36, t: LINEN });
    }
  }
  p.line([[x - 2.9, y], [x - 1.2, y + 0.9], [x + 0.4, y - 1.4]], 0.04, { h: 0.9, a: 0.4, t: SILK });
  p.line([[x + 2.9, y], [x + 1.6, y + 1.1], [x, y - 2.4]], 0.04, { h: 0.9, a: 0.4, t: SILK });
}

/** A dropped swag, its rope, strings of glass, and the light. */
function hang(p: Pad, cx: number): void {
  const drape = new Path2D();
  drape.moveTo(cx - 8.8, 2);
  drape.bezierCurveTo(cx - 5, 8, cx - 1, 7, cx + 1, 3.4);
  velvet(p, drape, 7, 0.34, 0.42, 0.24);
  p.line([[cx + 1, -1], [cx + 1, 3.4]], 0.14, { h: 0.9, a: 0.5, t: GILT });
  for (let v = -0.6; v < 3.2; v += 0.3) p.line([[cx + 0.92, v], [cx + 1.08, v + 0.16]], 0.05, { h: 0.4, a: 0.28 });
  // The rope's own tassel, which used to be somebody's favourite.
  p.oval(cx + 1, 3.6, 0.22, 0.26, { h: 1, a: 0.56, t: GILT });
  for (let i = -2; i <= 2; i++) p.line([[cx + 1 + i * 0.06, 3.8], [cx + 1 + i * 0.12, 4.9 - Math.abs(i) * 0.08]], 0.07, { h: 0.8, a: 0.44, t: GILT });
  chandelier(p, cx + 1, 14.6);
  STRINGS.forEach((l, i) => {
    const x = cx + 3.2 + i * 1.15;
    p.line([[x, -1], [x, l]], 0.03, { h: 0.9, a: 0.5, t: SILK });
    for (let y = 0.4; y < l; y += 0.8) {
      p.poly([[x, y - 0.2], [x + 0.13, y], [x, y + 0.26], [x - 0.13, y]], { h: 1, a: 0.44, t: GLASS });
      p.poly([[x, y - 0.2], [x, y + 0.26], [x - 0.13, y]], { h: 0.6, a: 0.66 });
    }
    const q = new Path2D();
    q.rect(x - 0.3, 0, 0.6, l + 0.3);
    p.slacken(q, 0, l, 0.5);
  });
  p.line([[cx - 8.6, 14.6], [cx - 4.6, 13.8], [cx - 3.4, 14.8]], 0.3, { h: 0.8, a: 0.44, t: GILT });
  p.hoop(cx - 3.8, 13.6, 0.7, 0.7, 0.16, { h: 0.95, a: 0.54, t: GILT });
}

/** Tall, and tarnished from the edges in. */
function mirror(p: Pad, x: number, t: number, b: number, w: number, struck: boolean, k: number): void {
  p.at(0.2, 0.4, () => p.fill(round(x, t - 0.42, b + 0.42, w + 0.42), { a: 0.06 }, 0.45, false));
  p.fill(round(x, t - 0.42, b + 0.42, w + 0.42), { h: 0.72, a: 0.44, t: GILT });
  p.stroke(round(x, t - 0.36, b + 0.36, w + 0.36), 0.12, { h: 1, a: 0.66 });
  p.stroke(round(x, t - 0.08, b + 0.08, w + 0.08), 0.1, { h: 0.95, a: 0.58 });
  const glass = round(x, t, b, w);
  p.fill(glass, { h: 0.3, a: 0.25, t: GLASS });
  p.within(glass, () => {
    // The room it can see, which is this one, and rather dark.
    p.fade("C", x - w, t, w * 2, b - t, 0, 0.1, 0.55);
    for (let i = -3; i < 5; i++) p.poly([[x + i * 1.7, b], [x + i * 1.7 + 0.7, b], [x + i * 1.7 + 4.4, t], [x + i * 1.7 + 3.7, t]], { a: 0.38 + 0.05 * (i & 1) }, 0.5, false);
    p.stroke(glass, 0.9, { a: 0.09, t: SOOT }, 0.4, false);
    p.stroke(glass, 0.4, { a: 0.07 }, 0.5, false);
    for (let i = 0; i < 9; i++) {
      const [mx, my] = [x + p.rng.range(-w, w), t + p.rng.range(0.4, b - t)];
      p.wash("C", mx, my, 0.5, 0.7, 0.04, 0.5);
    }
    if (struck) {
      // Something hit this one, once.
      const [hx, hy] = [x + 0.4, t + 4.4];
      for (let i = 0; i < 11; i++) {
        const a = i * 0.571 + p.rng.range(-0.15, 0.15);
        const r = p.rng.range(1.4, 4.6);
        const pts = [[hx, hy], [hx + Math.cos(a) * r * 0.5, hy + Math.sin(a) * r * 0.55], [hx + Math.cos(a + 0.1) * r, hy + Math.sin(a + 0.1) * r]] as const;
        p.line(pts, 0.05, { h: 0.95, a: 0.7 }, 0.9, false);
        p.line(pts.map(([u, v]) => [u + 0.06, v + 0.05] as const), 0.04, { h: 0.05, a: 0.06 }, 0.7, false);
      }
    }
  });
  // Scrolls at the head of the frame, and a shell between them.
  for (const o of [-1, 1]) {
    p.hoop(x + o * 0.62, t - 0.72, 0.42, 0.34, 0.15, { h: 1, a: 0.66, t: GILT });
    p.line([[x + o * 1, t - 0.6], [x + o * 1.9, t - 0.1], [x + o * w, t + 0.9]], 0.16, { h: 1, a: 0.62, t: GILT });
  }
  p.oval(x, t - 0.86, 0.34, 0.5, { h: 1, a: 0.7, t: GILT });
  for (let i = -1; i <= 1; i++) p.line([[x, t - 0.5], [x + i * 0.2, t - 1.25]], 0.04, { h: 0.5, a: 0.34 });
  p.wash("C", x, b - 0.4, w * 0.9, 1.6, 1, 0.1 * k);
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.42, a: 0.38, t: MARBLE_ROSE });
    for (let r = 0; r < 24; r++) for (let c = 0; c < 18; c++) {
      const [x, y] = [c * 1.625 + (r % 2) * 0.8125, r * 1.625];
      p.poly([[x, y - 0.62], [x + 0.34, y], [x, y + 0.62], [x - 0.34, y]], { h: 0.45, a: 0.42, t: SHELL });
      p.oval(x, y, 0.12, 0.2, { h: 0.5, a: 0.36 });
      for (const s of [-1, 1]) p.line([[x + s * 0.34, y], [x + s * 0.6, y - 0.24], [x + s * 0.52, y - 0.5]], 0.05, { h: 0.45, a: 0.42 }, 0.8);
    }
    // It has let go wherever the damp got behind it.
    for (const [x, y, r] of [[8.7, 4.6, 0.7], [18.9, 14.8, 0.6], [9.2, 17.6, 0.9], [19.3, 30.6, 0.8], [8.6, 34.2, 0.5], [18.7, 8.3, 0.4]] as const) flake(p, x, y, r, 0.26);
  },
  storey: (p, top, foot, f) => {
    for (const s of [-1, 0, 1]) {
      mirror(p, CX + s * 8.6, top + (s ? 2.7 : 1.7), foot - 1.5, s ? 2.3 : 3.6, (f + s + 3) % 3 === 0, s ? 0 : 1);
      if (!s) continue;
      const cx = CX + s * 5;
      const lit = (f + (s > 0 ? 1 : 0)) % 2 === 0;
      p.oval(cx, top + 7.6, 0.22, 0.42, { h: 0.9, a: 0.5, t: GILT });
      for (const o of [-1, 1]) {
        p.line([[cx, top + 7.6], [cx + o * 0.5, top + 7.9], [cx + o * 0.62, top + 7]], 0.12, { h: 1, a: 0.62, t: GILT });
        p.rect(cx + o * 0.62 - 0.1, top + 6.2 + (lit ? 0 : 0.3), 0.2, lit ? 0.8 : 0.5, { h: 0.9, a: 0.56, t: LINEN });
        if (lit) p.wash("E", cx + o * 0.62, top + 6, 1.3, 1.9, 1, 0.4);
        // The wallpaper over a candle is always black.
        p.wash("C", cx + o * 0.62, top + 4.7, 0.5, 1.5, 0, 0.6);
      }
      tendril(p, cx, top + 9.4, 0.9, s, { h: 0.8, a: 0.44, t: GILT });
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
      velvet(p, drop, gone ? 2 : 5, gone ? 0 : 0.26, 0.34, 0.22);
      p.oval(x, top + 0.3, 0.2, 0.24, { h: 1, a: 0.6, t: GILT });
    }
    // Couples: she wrapped them as they danced, and did not break the hold.
    if (f) for (const [x, y, r] of f === 1 ? [[8.8, 5.4, 1.05]] as const : [[19.2, 5, 1], [8.9, 8.7, 0.95]] as const) {
      p.line([[x, top + 0.6], [x, top + y - r]], 0.045, { h: 1, a: 0.66, t: SILK });
      parcel(p, x, top + y, r, 0.56, "pair");
      const q = new Path2D();
      q.rect(x - r, top + y - r * 1.4, r * 2, r * 2.6);
      p.slacken(q, top + 0.6, top + y + r, 0.5);
    }
    const y = top - 0.95;
    if (f === 1) {
      fiddle(p, 19.6, y - 0.72, 0.9, 0.22);
      shoes(p, 7.4, y, 0.56, 2);
    } else if (f === 2) hatbox(p, 9.4, y, 0.55, VERDIGRIS, 0.42);
    else darn(p, 15.6, top + 9.6, 1.1, 0.5, 0.7);
  },
  weather: { stains: 12, cracks: 0, of: SOOT }
};

export const ballroom: Decor = {
  silk: 0.38, doorSilk: 0.3, quiet: 0.6, cables: true, parcels: true,
  picture, spill, hang, back,
  rooms: [gallery(false), musicRoom, gallery(true)],
  course: { of: [MARBLE_ROSE, SLATE, VERDIGRIS], rows: 33, bite: 0.5, tone: 0.4, height: 0.6, uneven: 0.16 },
  iron: IRON,
  frame: [MARBLE_ROSE, GILT],
  homes: [
    hole(14.4, 6.1, 0.8), hole(5.8, 20.1, 0.8), hole(23, 33.1, 0.8), hole(9, 11.3, 0.4), hole(19, 24.4, 0.4),
    clutch(9.1, 27.4, 0.5), clutch(19.4, 1.6, 0.5),
    perch(14, 13), perch(14, 26)
  ],
  life
};
