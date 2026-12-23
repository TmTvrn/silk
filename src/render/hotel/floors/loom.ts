/** Loom: the shaft is strung from top to bottom, and cloth is coming down it. */
import { ends as spill, loomRoom as picture } from "../doorways/loom.ts";
import { loom as life } from "../life/loom.ts";
import type { Guest } from "../paint/guests.ts";
import { parcel } from "../paint/guests.ts";
import { clutch, hole, perch } from "../paint/homes.ts";
import { motif } from "../paint/ornaments.ts";
import type { Pad } from "../paint/pad.ts";
import { IRON, LINEN, OAK, SHELL, SILK, SLATE, SOOT, WALNUT } from "../paint/pigments.ts";
import { BACK_WIDTH, CX } from "../paint/sizes.ts";
import { coat, hatbox, shoes } from "../paint/traces.ts";
import { dormitory } from "../rooms/bedrooms.ts";
import { spoolStore } from "../rooms/stores.ts";
import type { BackWall, Decor } from "./decor.ts";

/** A beam with its upper edge worn bright by thread. */
function beam(p: Pad, x0: number, x1: number, y: number, w: number, a: number): void {
  p.line([[x0, y], [x1, y]], w, { h: 0.65, a, t: OAK });
  p.line([[x0, y - w * 0.38], [x1, y - w * 0.38]], w * 0.17, { h: 1, a: a * 1.6 });
  p.line([[x0, y + w * 0.4], [x1, y + w * 0.4]], w * 0.14, { h: 0.3, a: a * 0.5 });
  for (let i = 0; i < 5; i++) {
    const x = p.rng.range(x0, x1 - 3);
    p.line([[x, y + p.rng.range(-0.2, 0.25) * w], [x + p.rng.range(1, 3), y + p.rng.range(-0.2, 0.25) * w]], 0.03, { h: 0.4, a: a * 0.6 }, 0.8);
  }
}

/** More warp, nearer, and the heddles it goes through. */
function hang(p: Pad, cx: number): void {
  const all = new Path2D();
  for (let i = 0; i < 46; i++) {
    const x = cx - 8.2 + i * 0.365;
    if (Math.abs(x - cx) < 3.2 && i % 3) continue;
    p.line([[x, -1], [x, 41]], 0.035, { h: 0.9, a: 0.66, t: SILK }, 0.46);
    all.moveTo(x, 10);
    all.lineTo(x, 40);
  }
  p.loosen(all, 0.4, 0.3);
  beam(p, cx - 8.8, cx + 8.8, 6, 0.7, 0.28);
  for (let x = -8.2; x < 8.4; x += 0.73) {
    p.line([[cx + x, 6.2], [cx + x, 9]], 0.07, { h: 0.9, a: 0.38, t: IRON });
    p.hoop(cx + x, 7.6, 0.07, 0.13, 0.05, { h: 1, a: 0.6 });
  }
  beam(p, cx - 8.8, cx + 8.8, 9.2, 0.34, 0.28);
  // A shuttle left halfway. Somebody was called away.
  p.at(cx + 4.4, 16, () => {
    p.poly([[-1.7, 0], [-0.9, -0.36], [0.9, -0.36], [1.7, 0], [0.9, 0.36], [-0.9, 0.36]], { h: 0.8, a: 0.34, t: WALNUT });
    p.oval(0, 0, 0.72, 0.2, { h: 0.95, a: 0.7, t: SILK });
    p.line([[-0.9, -0.3], [0.9, -0.3]], 0.05, { h: 1, a: 0.6 });
  }, -0.08);
}

/** Who is being used at present. Each is down to a different amount. */
const SPOOLS = ["beetle", "nobody", "pair", "old", "cricket", "gone", "moth", "old"] as const satisfies readonly Guest[];
/** A guest on a hook, being unwound: the thread goes up over the beam and into the cloth. */
function unwinding(p: Pad, x: number, top: number, drop: number, r: number, who: Guest): void {
  const y = top + drop;
  p.line([[x, top + 1.6], [x, y - r]], 0.05, { h: 1, a: 0.44, t: IRON });
  parcel(p, x, y, r, 0.56, who);
  const q = new Path2D();
  q.moveTo(x + r * 0.5, y + r * 0.2);
  q.bezierCurveTo(x + r * 1.5, y - r * 0.4, x + 0.9, top + 2.6, x + 0.7, top + 1.2);
  p.stroke(q, 0.045, { h: 1, a: 0.86, t: SILK });
  if (who !== "gone" && who !== "old") return;
  // What is left is swept into a corner.
  for (let i = 0; i < 3; i++) p.line([[x - 0.2 + i * 0.2, y + r], [x - 0.3 + i * 0.3, y + r + 0.9], [x - 0.1 + i * 0.1, y + r + 1.6 + i * 0.3]], 0.03, { h: 1, a: 0.6, t: SILK }, 0.8);
}

const back: BackWall = {
  ground: (p) => {
    p.rect(0, -1, BACK_WIDTH, p.uh + 2, { h: 0.12, a: 0.13, t: SOOT });
    for (let x = 0.4, i = 0; x < BACK_WIDTH; x += 1.75, i++) {
      p.rect(x, -1, 1.5, p.uh + 2, { h: 0.3, a: 0.23 + (i % 3) * 0.02, t: i % 4 ? OAK : SLATE });
      p.line([[x + 0.5, -1], [x + 0.7, 14], [x + 0.4, 28], [x + 0.5, 41]], 0.05, { h: 0.1, a: 0.14 });
      for (let k = 0; k < 3; k++) {
        const [kx, ky] = [x + p.rng.range(0.4, 1.1), p.rng.next() * p.uh];
        p.hoop(kx, ky, 0.16, 0.26, 0.05, { h: 0.2, a: 0.15 });
      }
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
    p.fill(cloth, { h: 0.5, a: 0.4, t: LINEN });
    p.within(cloth, () => {
      for (let y = y0; y < foot - 1; y += 0.16) p.rect(x0, y, x1 - x0, 0.07, { h: 0.7, a: 0.47 }, 0.7);
      for (let y = y0 + 1.2, r = 0; y < foot - 1.2; y += 1.9, r++) {
        p.rect(x0, y - 0.98, x1 - x0, 0.1, { h: 0.8, a: 0.22, t: SHELL });
        p.rect(x0, y - 0.84, x1 - x0, 0.04, { h: 0.8, a: 0.62 });
        for (let x = x0 + 0.9; x < x1; x += 1.7) motif(p, x, y, 0.72, { h: 0.7, a: 0.59, t: r % 2 ? SHELL : SILK });
      }
      p.fade("C", x0, y0, x1 - x0, 1.8, 0, 0.4, 0);
      p.fade("C", x0, foot - 3.4, x1 - x0, 2.2, 0, 0, 0.34);
    });
    p.slacken(cloth, y0 + 2, foot, 0.25);
    // The warp: hundreds of threads.
    for (let i = 0; i < 110; i++) {
      const x = i * 0.26 + p.rng.range(-0.05, 0.05);
      const end = x > x0 && x < x1 ? y0 + 0.1 : foot + 0.2;
      p.line([[x, top - 0.2], [x + p.rng.range(-0.05, 0.05), end]], 0.045, { h: 0.85, a: i % 7 === 0 ? 0.74 : 0.5, t: SILK }, 0.68);
    }
    beam(p, 0, BACK_WIDTH, top + 1.6, 0.9, 0.26);
    beam(p, 0, BACK_WIDTH, foot - 0.7, 0.62, 0.26);
    for (const [y, w] of [[top + 1.6, 0.9], [foot - 0.7, 0.62]] as const) for (let x = 0.8; x < BACK_WIDTH; x += 1.3) p.rect(x, y - w / 2 - 0.16, 0.12, w + 0.32, { h: 0.95, a: 0.36, t: IRON });
    for (let i = 0; i < 6; i++) {
      const x = 2.4 + i * 4.7;
      p.rect(x - 0.12, top + 2, 0.24, 1.7, { h: 0.5, a: 0.24, t: WALNUT });
      p.oval(x, top + 3, 0.34, 0.72, { h: 0.8, a: 0.64, t: i % 3 ? SILK : SHELL });
      p.line([[x - 0.3, top + 2.8], [x + 0.3, top + 3]], 0.04, { h: 0.4, a: 0.4 });
    }
    if (f === 2) {
      unwinding(p, 9.1, top, 3.7, 0.66, "pair");
      unwinding(p, 18.6, top, 3.8, 0.66, "old");
      return;
    }
    // In rows. She is very fair about it.
    const from = f ? 5.6 : 15.8;
    for (let i = 0; i < 4; i++) unwinding(p, from + i * 1.95, top, 5.2, 0.78, SPOOLS[f * 4 + i] ?? "nobody");
    // They will not be needing these.
    for (let i = 0; i < 3; i++) coat(p, from + 0.9 + i * 1.75, top + 7.5, 0.8, [WALNUT, SLATE, SHELL][i] ?? SLATE, 0.24 + i * 0.05);
    if (f) shoes(p, 5.2, foot - 1, 0.62, 12, 0.3);
    else {
      hatbox(p, 21.2, foot - 1, 0.6, SHELL, 0.36);
      hatbox(p, 21.3, foot - 1.96, 0.44, SLATE, 0.42);
    }
  },
  weather: { stains: 5, cracks: 0, of: SOOT }
};

export const loom: Decor = {
  silk: 1, doorSilk: 1, quiet: 0.25, cables: true, parcels: true,
  picture, spill, hang, back,
  rooms: [spoolStore(2), dormitory(2), spoolStore(4)],
  course: { of: [OAK, SOOT, WALNUT], rows: 20, bite: 0.4, tone: 0.32, height: 0.6, uneven: 0.2, planks: true },
  iron: IRON,
  frame: [OAK, SILK],
  homes: [
    hole(17.2, 9, 0.45), hole(8, 21.5, 0.5), hole(20.9, 29.6, 0.5),
    clutch(23.2, 2.9, 0.6), clutch(4.9, 15.9, 0.7), clutch(23, 37, 0.6),
    perch(14, 1.2), perch(14, 14.2)
  ],
  life
};
