/** Below stairs: where things are kept, washed, cooked and wound. */
import { ease } from "../../../shared/math.ts";
import { flame, habit } from "../life/life.ts";
import { GUESTS, parcel } from "../paint/guests.ts";
import { branch, pot, sheet, shine } from "../paint/ornaments.ts";
import { BLUING, COPPER, GLASS, IRON, LINEN, OAK, SHELL, SILK, TERRACOTTA, VERDIGRIS, WALNUT, ZINC } from "../paint/pigments.ts";
import { cobweb, strand } from "../paint/surfaces.ts";
import { shoes } from "../paint/traces.ts";
import { eyes, passer, railing } from "./company.ts";
import type { Room } from "./room.ts";
import { EDGE, METAL, WOOD } from "./room.ts";

/** Rows of whatever the floor keeps: clean linen, or guests. */
export const shelves = (sacs: boolean): Room => ({
  paint: (p, x0, ceil, floor) => {
    p.rect(x0 + 1.2, ceil + 1.9, 10.4, floor - ceil - 3, { h: 0.2, a: 0.1, t: WALNUT });
    for (let y = ceil + 3.9, r = 0; y < floor - 1.2; y += 2.1, r++) {
      p.rect(x0 + 1.2, y, 10.4, 0.2, EDGE);
      p.fade("C", x0 + 1.2, y + 0.2, 10.4, 0.7, 0, 0.6, 0);
      if (sacs) {
        for (let i = 0; i < 6; i++) if ((r * 3 + i * 5) % 7 > 1) {
          const x = x0 + 2.2 + i * 1.68;
          parcel(p, x, y - 0.72, 0.68, 0.3 + ((i + r) % 3) * 0.05, GUESTS[(r * 4 + i) % GUESTS.length]);
          p.rect(x - 0.18, y + 0.02, 0.36, 0.16, { h: 1, a: 0.44, t: LINEN });
        }
        continue;
      }
      for (let i = 0; i < 6; i++) {
        const n = 1 + ((r * 5 + i * 3) % 4);
        for (let k = 0; k < n; k++) p.rect(x0 + 1.7 + i * 1.65, y - 0.38 - k * 0.38, 1.3 - ((k * 3 + i) % 3) * 0.05, 0.32, { h: 0.7, a: 0.34 - k * 0.02, t: [LINEN, BLUING, LINEN, SHELL][(r + i + k) % 4] ?? LINEN });
      }
    }
    for (const x of [1.1, 4.6, 8.1, 11.5]) p.rect(x0 + x, ceil + 1.8, 0.2, floor - ceil - 2.9, WOOD);
    // The steps, for the shorter staff.
    p.line([[x0 + 12.4, floor - 1.1], [x0 + 13.3, floor - 6]], 0.14, WOOD);
    p.line([[x0 + 14.2, floor - 1.1], [x0 + 13.4, floor - 6]], 0.14, WOOD);
    for (let i = 0; i < 5; i++) p.line([[x0 + 12.55 + i * 0.16, floor - 2 - i * 0.9], [x0 + 14.05 - i * 0.14, floor - 2 - i * 0.9]], 0.1, EDGE);
    cobweb(p, x0 + 0.2, ceil + 0.1, 3.4, 0.1, 1.45, 0.4);
  },
  stir: (b) => {
    railing(b, 9.62, 4, 11);
    const near = ease((4 - Math.abs(b.above + 4)) / 1.6);
    if (near > 0) eyes(b, 6.6, 3.7, 0.13, 0.05, 3, near);
  }
});

/** Sheets, and whoever is standing behind the middle one. */
export const laundry: Room = {
  paint: (p, x0, ceil, floor) => {
    shoes(p, x0 + 5.7, floor - 1.12, 0.66, 6, 0.2);
    for (let i = 0; i < 6; i++) p.line([[x0 + 5.85 + i * 0.41 + Math.floor(i / 2) * 0.14, floor - 1.4], [x0 + 5.9 + i * 0.4 + Math.floor(i / 2) * 0.14, floor - 3]], 0.13, { h: 0.6, a: 0.12 });
    p.line([[x0, ceil + 2], [x0 + 8, ceil + 2.7], [x0 + 19, ceil + 2]], 0.06, EDGE);
    sheet(p, x0 + 0.9, ceil + 2.4, 3.6, 5.6, 0.34, { t: BLUING });
    sheet(p, x0 + 5.2, ceil + 2.5, 3.9, 6.1, 0.4, { t: LINEN, slack: 0.3 });
    // A shape in it, about the height of a person.
    p.wash("H", x0 + 7.1, ceil + 4.5, 0.8, 1, 1, 0.8);
    p.wash("H", x0 + 7.1, ceil + 7, 1.3, 2.4, 1, 0.7);
    p.wash("C", x0 + 7.5, ceil + 6.4, 1.2, 3, 0.1, 0.4);
    sheet(p, x0 + 9.7, ceil + 2.4, 2.6, 4.4, 0.34, { t: SHELL });
    // The copper, still warm.
    p.oval(x0 + 13.9, floor - 2.6, 1.5, 1.4, { h: 0.6, a: 0.24, t: COPPER });
    p.rect(x0 + 12.4, floor - 3.9, 3, 0.26, METAL);
    p.oval(x0 + 13.9, floor - 1.6, 0.8, 0.4, { h: 0.1, a: 0.06, e: 0.5 });
  },
  stir: ({ s, t, x, foot, calm }) => {
    for (let i = 0; i < 3; i++) {
      const u = habit(t, 6, 4.4, i * 0.33);
      if (u >= 0) s.shade(x(13.6 + Math.sin(u * 4 + i) * 0.4 * calm), foot + 4 + u * 3.6, 0.6 + u * 1.2, 0.12 * Math.sin(u * Math.PI), [0.2, 0.21, 0.23]);
    }
  }
};

export const scullery: Room = {
  paint: (p, x0, ceil, floor) => {
    for (let r = 0; r < 7; r++) for (let c = 0; c < 16; c++) p.rect(x0 + 0.3 + c * 1.1 - (r % 2) * 0.55, ceil + 3 + r * 0.8, 1.02, 0.72, { h: 0.34, a: 0.17 + ((r * 5 + c * 3) % 4) * 0.012, t: (c + r) % 5 ? VERDIGRIS : LINEN });
    p.rect(x0 + 1.6, floor - 4.4, 7.6, 3.3, { h: 0.6, a: 0.15, t: IRON });
    p.rect(x0 + 1.4, floor - 4.6, 8, 0.3, { h: 0.95, a: 0.3, t: ZINC });
    for (const x of [2.3, 5.7]) {
      const q = new Path2D();
      q.roundRect(x0 + x, floor - 3.6, 2.8, 1.8, 0.2);
      p.fill(q, { h: 0.2, a: 0.1, e: 0, t: TERRACOTTA });
      shine(p, q, x0 + x + 1.4, floor - 1.9, 2, 1.5, x < 3 ? 0.95 : 0.3);
      for (let i = 1; i < 5; i++) p.rect(x0 + x + i * 0.56, floor - 3.6, 0.09, 1.8, { h: 0.9, a: 0.16, e: 0 });
      p.stroke(q, 0.12, { h: 1, a: 0.32, t: COPPER });
    }
    p.wash("E", x0 + 4, floor - 3, 5, 4, 1, 0.2);
    p.line([[x0 + 1, ceil + 2.2], [x0 + 15, ceil + 2.2]], 0.1, METAL);
    for (let i = 0; i < 7; i++) pot(p, x0 + 1.8 + i * 1.9, ceil + 2.2, 0.6 + ((i * 3) % 4) * 0.1, i % 2 === 0);
    // The big pot, with something in it that is mostly legs.
    p.poly([[x0 + 2.5, floor - 6.3], [x0 + 5.1, floor - 6.3], [x0 + 4.9, floor - 4.6], [x0 + 2.7, floor - 4.6]], { h: 0.8, a: 0.25, t: COPPER });
    p.rect(x0 + 2.35, floor - 6.45, 2.9, 0.22, { h: 1, a: 0.4, t: COPPER });
    for (const [u, v, w] of [[3.1, -0.9, -0.3], [3.5, -1.3, 0.1], [4.1, -1.1, 0.4], [4.6, -0.8, 0.5]] as const) p.line([[x0 + u, floor - 6.4], [x0 + u + w * 0.6, floor - 6.4 + v], [x0 + u + w * 1.8, floor - 6.5 + v * 0.8]], 0.1, { h: 0.8, a: 0.13, t: WALNUT });
    p.rect(x0 + 10.6, floor - 3.2, 5, 0.3, { ...EDGE, t: OAK });
    for (const x of [11.1, 14.8]) p.rect(x0 + x, floor - 2.9, 0.3, 1.8, WOOD);
    p.rect(x0 + 12.2, floor - 3.5, 1.9, 0.16, { h: 0.95, a: 0.3, t: OAK });
    p.poly([[x0 + 12.5, floor - 3.56], [x0 + 13.4, floor - 3.56], [x0 + 13.4, floor - 3.8], [x0 + 12.7, floor - 3.8]], { h: 1, a: 0.44, t: ZINC });
  },
  stir: (b) => {
    const { s, t, x, foot, mood, calm } = b;
    s.glow(x(3.7), foot + 2.4, 2, mood.warm, (0.16 + 0.05 * Math.sin(t * 1.1 + b.id) * calm) * mood.lamps);
    flame(b, x(15), foot + 3.9, 0.12, b.id, 0.8);
    s.line(x(15), foot + 3.2, x(15), foot + 3.86, 0.09, 0.08, [0.3, 0.29, 0.27], 1);
    railing(b, 4.66, 3, 9);
  }
};

export const glasshouse: Room = {
  paint: (p, x0, ceil, floor) => {
    for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) {
      const v = p.rng.next();
      p.rect(x0 + 0.6 + i * 2, ceil + 0.5 + k * 2.4, 1.86, 2.26, { h: 0.3, a: 0.3 + v * 0.18, e: 0.09 * v, t: v > 0.8 ? ZINC : GLASS });
    }
    p.wash("C", x0 + 10, floor, 12, 5, 0, 0.6);
    branch(p, x0 + 12, floor - 1.6, -1.7, 7, 0.44, 0.5);
    for (const [x, k] of [[2.4, 0.8], [4.2, 0.6], [12, 1]] as const) {
      p.poly([[x0 + x - 0.8 * k, floor - 1.1 - 1.3 * k], [x0 + x + 0.8 * k, floor - 1.1 - 1.3 * k], [x0 + x + 0.55 * k, floor - 1.1], [x0 + x - 0.55 * k, floor - 1.1]], { h: 0.7, a: 0.2, e: 0, t: TERRACOTTA });
      if (k < 1) for (let i = -2; i <= 2; i++) p.line([[x0 + x, floor - 2.2], [x0 + x + i * 0.5, floor - 3.6 - (2 - Math.abs(i)) * 0.5], [x0 + x + i * 0.9, floor - 3]], 0.08, { h: 0.6, a: 0.12, e: 0, t: VERDIGRIS });
    }
  },
  stir: (b) => passer(b, 16, -1.5, 31)
};

export const spoolStore: Room = {
  paint: (p, x0, ceil, floor) => {
    for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) {
      const [x, y] = [x0 + 1.4 + i * 1.9, ceil + 2.6 + r * 2.2];
      p.rect(x - 0.62, y - 0.94, 1.24, 0.18, { ...EDGE, t: OAK });
      p.rect(x - 0.62, y + 0.76, 1.24, 0.18, { ...EDGE, t: OAK });
      const a = p.rng.range(0.24, 0.42);
      p.oval(x, y, 0.5, 0.8, { h: 0.7, a, t: (r * 3 + i) % 4 ? SILK : SHELL });
      for (let k = -3; k <= 3; k++) p.line([[x - 0.42, y + k * 0.18 + 0.05], [x + 0.42, y + k * 0.18 - 0.05]], 0.035, { h: 0.9, a: a * 1.3 }, 0.7);
      if (i % 2) strand(p, x, y, x0 - 0.5, y + p.rng.range(-3, 3), 0.3, 0.025, 0.5);
    }
    for (let r = 0; r < 4; r++) p.rect(x0 + 0.4, ceil + 3.56 + r * 2.2, 15.4, 0.14, WOOD);
    p.wash("E", x0 + 13, floor - 5, 6, 5, 1, 0.14);
  },
  stir: (b) => {
    railing(b, 10.06, 6, 14);
    // One of them is being pulled, a yard at a time, by somebody you cannot see.
    const { s, t, x, foot, id } = b;
    const u = habit(t, 5.4, 2.2, (id % 7) * 0.13);
    if (u < 0) return;
    const [sx, sy] = [1.4 + (Math.abs(id) % 4) * 1.9, foot + 11.5 - 2.6 - 2.2];
    for (let k = 0; k < 3; k++) {
      const v = ((u * u * (3 - 2 * u) * 5 + k / 3) % 1) - 0.5;
      s.line(x(sx - 0.44), sy + v * 1.4, x(sx + 0.44), sy + v * 1.4 + 0.1, 0.035, 0.035, [0.05, 0.05, 0.055], 0.8 * Math.cos(v * 3));
    }
  }
};
