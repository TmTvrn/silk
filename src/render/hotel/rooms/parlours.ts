/** Rooms for sitting in. */
import { ease } from "../../../shared/math.ts";
import { parcel } from "../paint/guests.ts";
import type { Ink, Pad } from "../paint/pad.ts";
import { BRASS, DAY, LINEN, SHELL, SOOT, WALNUT } from "../paint/pigments.ts";
import { cobweb } from "../paint/surfaces.ts";
import { fiddle } from "../paint/traces.ts";
import { eyes, lamplight, railing } from "./company.ts";
import type { Room } from "./room.ts";
import { EDGE, farEnd, frame, METAL, tableLamp, WOOD } from "./room.ts";

/** A wing chair, with its back to nobody. */
function armchair(p: Pad, x: number, y: number): void {
  const plush = { h: 0.6, a: 0.19, t: SHELL };
  const q = new Path2D();
  q.moveTo(x - 1.3, y - 0.5);
  q.lineTo(x - 1.4, y - 4.4);
  q.quadraticCurveTo(x, y - 5.3, x + 1.4, y - 4.4);
  q.lineTo(x + 1.3, y - 0.5);
  q.closePath();
  p.fill(q, plush);
  for (let i = 0; i < 6; i++) p.oval(x - 0.6 + (i % 3) * 0.6, y - 4.1 + Math.floor(i / 3) * 0.7, 0.07, 0.07, { h: 0.2, a: 0.1 });
  for (const s of [-1, 1]) {
    p.oval(x + s * 1.35, y - 2.2, 0.36, 0.34, { h: 0.9, a: 0.24, t: SHELL });
    p.rect(x + s * 1.35 - 0.3, y - 2.2, 0.6, 1.7, { h: 0.75, a: 0.2, t: SHELL });
    p.line([[x + s * 1.2, y - 0.5], [x + s * 1.3, y]], 0.16, WOOD);
  }
  p.rect(x - 1.1, y - 1.7, 2.2, 0.6, { h: 0.85, a: 0.24, t: SHELL });
}

/** A piano, a music stand, and somebody who stayed for the last piece. */
export const musicRoom: Room = {
  paint: (p, x0, ceil, floor) => {
    const y = floor - 1.12;
    p.rect(x0 + 6.4, y - 4.4, 5, 4.2, { ...WOOD, a: 0.14 });
    p.rect(x0 + 6.3, y - 4.6, 5.2, 0.26, EDGE);
    for (const u of [7, 9.3]) p.rect(x0 + u, y - 4, 1.8, 1.1, { h: 0.7, a: 0.18 });
    p.rect(x0 + 6.1, y - 2.4, 5.6, 0.3, EDGE);
    for (let i = 0; i < 22; i++) p.rect(x0 + 6.4 + i * 0.23, y - 2.36, 0.2, 0.14, { h: 0.9, a: i % 7 === 2 ? 0.08 : 0.46, t: LINEN });
    for (const u of [6.4, 11.1]) p.rect(x0 + u, y - 2.1, 0.26, 2.1, WOOD);
    // One of the candle brackets is still straight.
    p.line([[x0 + 7, y - 3.6], [x0 + 6.7, y - 3.7], [x0 + 6.7, y - 4]], 0.08, METAL);
    p.line([[x0 + 10.9, y - 3.6], [x0 + 11.2, y - 3.4], [x0 + 11.3, y - 3.1]], 0.08, METAL);
    fiddle(p, x0 + 5.2, y - 0.8, 0.8, 0.24);
    armchair(p, x0 + 2.4, y);
    parcel(p, x0 + 2.4, y - 2.75, 1.05, 0.36, "cricket");
    // Its programme, open at the place.
    for (const s of [-1, 1]) p.poly([[x0 + 2.5, y - 1.8], [x0 + 2.5 + s * 0.44, y - 1.95], [x0 + 2.5 + s * 0.4, y - 2.4], [x0 + 2.5, y - 2.25]], { h: 0.95, a: 0.44, t: LINEN });
    // Three of the family, hung as straight as each other, and a lamp to play by.
    for (const u of [1.65, 4.35, 7.05]) frame(p, x0 + u, ceil + 2.6, 1.5, 1.9);
    tableLamp(p, x0 + 10.6, y - 4.6);
    cobweb(p, x0 + 0.2, ceil + 0.1, 3, 0.1, 1.45, 0.4);
    farEnd(p, x0, ceil, floor);
  },
  stir: (b) => {
    lamplight(b, 10.6, 7.42);
    railing(b, 10.06, 5, 13);
    // One of the portraits is of somebody who is standing behind it.
    const seen = ease((3.4 - Math.abs(b.above + 7)) / 1.2);
    if (seen > 0) eyes(b, 7.8, 8.06, 0.12, 0.05, 6, seen);
  }
};

/** The weather, and whatever was carried up out of it: trunks and a gramophone, or only somebody's umbrella. */
export const loft = (kept: boolean): Room => ({
  paint: (p, x0, ceil, floor) => {
    p.rect(x0, ceil, 19, floor - ceil, { h: 0.4, a: 0.56, e: 0.05, t: DAY });
    p.stain(x0 + 9, floor - 1, 14, 4.5, SHELL, 0.9);
    p.wash("E", x0 + 9, floor - 1, 12, 5, 1, 0.26);
    for (let i = 0; i < 6; i++) {
      p.line([[x0 + i * 3.6, floor], [x0 + i * 3.6 + 5, ceil]], 0.4, { h: 0.7, a: 0.1, e: 0, t: SOOT });
      p.line([[x0 + i * 3.6 - 0.1, floor], [x0 + i * 3.6 + 4.9, ceil]], 0.07, { h: 1, a: 0.3, e: 0 });
    }
    p.line([[x0, ceil + 5], [x0 + 19, ceil + 5]], 0.2, { h: 0.7, a: 0.12, e: 0, t: SOOT });
    p.rect(x0, floor - 1.3, 19, 1.3, { h: 0.6, a: 0.12, e: 0, t: WALNUT });
    const dark = { h: 0.7, a: 0.11, e: 0, t: WALNUT };
    // Chimneys, across the way.
    for (const [u, h] of [[9.3, 2.6], [10.4, 3.4], [11.3, 2.2]] as const) {
      p.rect(x0 + u, floor - 1.3 - h, 0.8, h, dark);
      p.rect(x0 + u - 0.1, floor - 1.4 - h, 1, 0.22, dark);
    }
    if (kept) hoard(p, x0, floor - 1.3, dark);
    else {
      const [x, y] = [x0 + 3.2, floor - 1.3];
      const dome = new Path2D();
      dome.moveTo(x - 1.5, y - 1);
      dome.quadraticCurveTo(x - 0.9, y - 2.7, x + 0.5, y - 2.5);
      dome.quadraticCurveTo(x + 1.7, y - 1.9, x + 1.5, y);
      for (const [u, v] of [[0.75, 0.5], [0, 0.55], [-0.75, 0.85]] as const) dome.quadraticCurveTo(x + u + 0.4, y - v - 0.5, x + u - 0.1, y - v);
      dome.closePath();
      p.fill(dome, dark);
      p.line([[x + 0.5, y - 2.5], [x - 0.5, y - 0.2], [x - 0.8, y - 0.05], [x - 0.95, y - 0.35]], 0.09, dark);
    }
    farEnd(p, x0, ceil, floor);
  }
});

function hoard(p: Pad, x0: number, y0: number, dark: Ink): void {
  for (const [u, w, h] of [[1, 3, 1.7], [1.5, 2, 1.1]] as const) {
    const y = y0 - (w < 3 ? 1.7 : 0);
    p.rect(x0 + u, y - h, w, h, dark);
    p.line([[x0 + u, y - h * 0.7], [x0 + u + w, y - h * 0.7]], 0.05, { h: 1, a: 0.26, e: 0 });
    for (const o of [0.2, 0.76]) p.rect(x0 + u + w * o, y - h, 0.14, h, { h: 0.9, a: 0.2, e: 0, t: BRASS });
  }
  p.rect(x0 + 6.2, y0 - 1.2, 1.5, 1.2, dark);
  const horn = new Path2D();
  horn.moveTo(x0 + 7, y0 - 1.3);
  horn.quadraticCurveTo(x0 + 7.1, y0 - 2.7, x0 + 5.8, y0 - 4);
  horn.lineTo(x0 + 8.4, y0 - 3.6);
  horn.quadraticCurveTo(x0 + 7.5, y0 - 2.7, x0 + 7.2, y0 - 1.3);
  p.fill(horn, dark);
  p.oval(x0 + 7.1, y0 - 3.8, 1.34, 0.4, { ...dark, a: 0.2, t: BRASS }, 1, 0.16);
}
