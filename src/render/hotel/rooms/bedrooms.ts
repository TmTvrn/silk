/** Where the guests were put, and where the staff put themselves. */
import { ease } from "../../../shared/math.ts";
import { parcel } from "../paint/guests.ts";
import { cradle, star } from "../paint/ornaments.ts";
import { BLUING, LINEN, SHELL, SILK, WALNUT } from "../paint/pigments.ts";
import { strand } from "../paint/surfaces.ts";
import { shoes, suitcase } from "../paint/traces.ts";
import { eyes, lamplight, passer } from "./company.ts";
import type { Room } from "./room.ts";
import { drawn, EDGE, farEnd, METAL, pane, tableLamp, WOOD } from "./room.ts";
import { valet } from "./valet.ts";

/** Somebody has been tucked in. The other pillow is hers, for when she reads to them. */
export const bedroom: Room = {
  paint: (p, x0, ceil, floor) => {
    pane(p, x0 + 7.4, ceil, 2.4, 0.4);
    // Brass, with a knob missing.
    for (let i = 0; i < 7; i++) p.rect(x0 + 0.8, floor - 5.4 + i * 0.42, 0.24, 0.08, METAL);
    p.line([[x0 + 0.9, floor - 1.1], [x0 + 0.9, floor - 5.7]], 0.2, METAL);
    p.oval(x0 + 0.9, floor - 5.8, 0.2, 0.2, METAL);
    p.line([[x0 + 7, floor - 1.1], [x0 + 7, floor - 4]], 0.18, METAL);
    p.line([[x0 + 0.9, floor - 2], [x0 + 7, floor - 2]], 0.24, METAL);
    p.rect(x0 + 1, floor - 3.1, 6, 1.1, { h: 0.6, a: 0.27, t: LINEN });
    for (const y of [0, 0.4]) p.oval(x0 + 2, floor - 3.4 - y, 0.95, 0.36, { h: 0.85, a: 0.36, t: LINEN }, 1, -0.1);
    parcel(p, x0 + 2.4, floor - 3.9, 0.62, 0.4, "nobody");
    const quilt = new Path2D();
    quilt.moveTo(x0 + 2.5, floor - 3.4);
    quilt.bezierCurveTo(x0 + 3.2, floor - 4.7, x0 + 5.6, floor - 4.3, x0 + 7, floor - 3.2);
    quilt.lineTo(x0 + 7, floor - 1.5);
    quilt.lineTo(x0 + 2.7, floor - 1.4);
    quilt.closePath();
    p.fill(quilt, { h: 0.75, a: 0.26, t: SHELL });
    for (let i = 1; i < 6; i++) p.line([[x0 + 2.5 + i * 0.8, floor - 4.2], [x0 + 2.4 + i * 0.86, floor - 1.5]], 0.05, { h: 0.4, a: 0.17 });
    p.line([[x0 + 2.5, floor - 3.4], [x0 + 3, floor - 4.1], [x0 + 3.5, floor - 4.36]], 0.24, { h: 0.95, a: 0.4, t: LINEN });
    // The table by the bed, a glass of water with a skin on it, and a lamp.
    p.rect(x0 + 10.1, floor - 3, 2, 0.24, EDGE);
    for (const u of [10.3, 11.7]) p.rect(x0 + u, floor - 2.8, 0.2, 1.7, WOOD);
    tableLamp(p, x0 + 11.25, floor - 3);
    p.rect(x0 + 10.15, floor - 3.6, 0.34, 0.6, { h: 0.9, a: 0.36, t: BLUING });
    shoes(p, x0 + 3.6, floor - 1.12, 0.6, 6, 0.24);
    farEnd(p, x0, ceil, floor);
  },
  stir: (b) => {
    lamplight(b, 11.25, 4.7);
    valet(b, 4, 8.6);
  }
};

/** Where the first of the long windows is, how wide each is, and from one to the next. */
const [FIRST, WIDE, EVERY] = [1.2, 2.4, 4];
/** Three windows alike. Somebody waits between two of them, and somebody goes by; or else nobody does, and all but one are shut up. */
export const gallery = (visited: boolean): Room => ({
  paint: (p, x0, ceil, floor) => {
    for (let i = 0; i < 3; i++) {
      const u = x0 + FIRST + i * EVERY;
      if (visited || i === 2) pane(p, u, ceil, WIDE, visited ? 0.5 : 0.24);
      else drawn(p, u, ceil, WIDE);
    }
    if (visited) {
      // Two chairs, against the wall, for people who were asked to wait.
      for (const i of [0, 1]) {
        const u = FIRST + WIDE + i * EVERY + 0.3;
        p.rect(x0 + u, floor - 3, 1, 0.24, EDGE);
        p.rect(x0 + u + 0.06, floor - 4.8, 0.88, 1.7, { h: 0.7, a: 0.19, t: SHELL });
        for (const o of [0.04, 0.82]) p.rect(x0 + u + o, floor - 4.9, 0.14, 3.8, WOOD);
      }
      suitcase(p, x0 + 8.4, floor - 1.12, 1.3, 0.9, WALNUT, 0.22);
      parcel(p, x0 + 4.4, floor - 3.95, 0.8, 0.3, "beetle");
    }
    p.rect(x0, floor - 1.14, 19, 0.34, { h: 0.5, a: 0.26, t: SHELL });
    farEnd(p, x0, ceil, floor);
  },
  // He stops with the moon behind him.
  stir: visited ? (b) => passer(b, FIRST + EVERY + WIDE / 2) : undefined
});

/** From one cradle to the next, and the middle of the first. */
const [COT, APART] = [1.5, 2.45];
/** The staff's own beds, in as many rows as there are. They are very light sleepers. */
export const dormitory = (rows: 1 | 2): Room => ({
  paint: (p, x0, ceil, floor) => {
    for (let r = 2 - rows; r < 2; r++) for (let i = 0; i < 5; i++) {
      const [x, y] = [x0 + COT + i * APART, floor - 2.6 - r * 3.7];
      p.wash("C", x, y + 1, 1.3, 0.7, 0, 0.5);
      p.line([[x - 0.9, y], [x, y - 1.7], [x + 0.9, y]], 0.035, { h: 0.9, a: 0.4, t: SILK });
      p.line([[x, y - 1.7], [x, ceil]], 0.03, { h: 0.9, a: 0.3, t: SILK }, 0.6);
      cradle(p, x, y, 1.05, 0.34 - r * 0.05);
      // A heap in each, under something knitted.
      p.oval(x, y + 0.02, 0.72, 0.36, { h: 0.7, a: 0.2, t: (i + r) % 2 ? SHELL : BLUING });
    }
    strand(p, x0, ceil + 1.9, x0 + 16, ceil + 1.7, 0.5, 0.03, 0.4);
    for (let i = 0; i < 9; i++) star(p, x0 + 1.5 + i * 1.7, ceil + 2.4 + (i % 3) * 0.2, 0.22, { h: 0.8, a: 0.34, t: i % 2 ? SHELL : LINEN });
    farEnd(p, x0, ceil, floor);
  },
  stir: (b) => {
    // Somebody wakes when you come level, and watches you past, and does not tell the others.
    const awake = ease((4 - Math.abs(b.above + 5)) / 1.4);
    const i = Math.abs(b.id * 7) % 5;
    if (awake > 0 && rows > 1) eyes(b, COT + i * APART, 2.78, 0.17, 0.075, 2, awake);
    if (awake > 0.6) eyes(b, COT + ((i + 2) % 5) * APART, 6.46, 0.14, 0.06, 4, awake);
  }
});
