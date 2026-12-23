/**
 * The eight landings: a lift doorway, and through it one lit picture each.
 *
 * You hang in front of these for a few seconds, so each is built round one
 * thing, big enough for a phone, and kept clear of the middle, where you are.
 * What they show is written in story.ts (`door`). Two of them matter most: the
 * Nursery, where one cradle is empty because it is yours, and the Loom, where
 * you hang exactly where the moth she is weaving still has no body.
 */
import type { Job } from "../../shared/job.ts";
import type { Relief } from "../engine/relief.ts";
import { branch, cradle, parcel, pot, sheet, shine, star, wheel } from "./dress.ts";
import type { Ink } from "./painter.ts";
import { Pad, cobweb, strand } from "./painter.ts";

/** Size of a landing, and of the opening in it, in world units. The opening stands on the sill. */
export const LANDING = { W: 28, H: 17.6, SILL: 1.5, HALF: 5, TALL: 11.6, DIAL: 14.6, DIAL_R: 1.62 } as const;

const NIGHT: Ink = { h: 0.1, a: 0.16, e: 0 };
type Picture = (p: Pad) => void;

/** The room: a back wall, a floor and two sides running away from you. Origin is the middle of the sill, y down. */
function room(p: Pad, wall: Ink, floor: Ink, boards = 7): void {
  p.rect(-5, -12, 10, 12.2, { ...wall, a: (wall.a ?? 0.3) * 0.62 });
  p.poly([[-5, 0], [-3.8, -1.9], [3.8, -1.9], [5, 0]], floor);
  for (let i = 0; i <= boards; i++) {
    const u = (i / boards) * 2 - 1;
    p.line([[u * 5, 0], [u * 3.8, -1.9]], 0.05, { h: 0.15, a: (floor.a ?? 0.3) * 0.5 });
  }
  p.rect(-3.8, -11, 7.6, 9.1, wall);
  for (const s of [-1, 1]) p.line([[s * 3.8, -1.9], [s * 3.8, -11], [s * 5, -12]], 0.06, { h: 0.1, a: 0.08 });
  p.rect(-3.8, -2.1, 7.6, 0.2, { h: 0.8, a: (wall.a ?? 0.3) * 1.2 });
}

const lamp = (p: Pad, x: number, y: number, r: number, k = 1): void => {
  p.wash("E", x, y, r, r, 1, 0.34 * k);
  p.wash("E", x, y, r * 0.3, r * 0.3, 1, 0.9 * k);
};
/** Shadow under things, so that they stand on the floor. */
const under = (p: Pad, x: number, y: number, rx: number): void => p.wash("C", x, y, rx, 0.4, 0, 0.85);

/** Reception: a wall of keys with one hook empty, a bell, a book under a web. */
const lobby: Picture = (p) => {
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

/** Linen: silk folded to the ceiling, an ironing board, somebody tucked into a drawer. */
const linen: Picture = (p) => {
  room(p, { h: 0.3, a: 0.4 }, { h: 0.4, a: 0.42 });
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -4.9 : 1.5;
    p.rect(x0, -11.6, 3.4, 11.3, { h: 0.6, a: 0.24 });
    for (let r = 0; r < 5; r++) {
      const y = -9.6 + r * 1.9;
      p.rect(x0 + 0.1, y - 1.75, 3.2, 1.75, { h: 0.12, a: 0.14 });
      if (s < 0 && r > 3) continue;
      for (let c = 0; c < 2; c++) {
        const n = 3 + ((r * 3 + c * 2 + s) & 1);
        for (let k = 0; k < n; k++) {
          const q = new Path2D();
          q.roundRect(x0 + 0.17 + c * 1.6, y - 0.42 - k * 0.38, 1.42 - ((k * 7 + c + r) % 3) * 0.07, 0.34, 0.15);
          p.fill(q, { h: 0.85, a: 0.8 - k * 0.03 });
        }
      }
      p.rect(x0, y, 3.4, 0.14, { h: 0.95, a: 0.44 });
    }
  }
  // The drawer, pulled out, and who is in it.
  under(p, -3, -0.1, 2.4);
  p.rect(-4.95, -1.95, 3.6, 1.6, { h: 0.8, a: 0.42 });
  p.rect(-4.75, -1.75, 3.2, 1.2, { h: 0.6, a: 0.34 });
  p.oval(-3.15, -1.15, 0.2, 0.12, { h: 1, a: 0.95 });
  p.poly([[-4.8, -2], [-1.5, -2], [-1.7, -2.4], [-4.6, -2.4]], { h: 0.1, a: 0.1 });
  p.oval(-3.1, -2.4, 1.35, 0.42, { h: 0.8, a: 0.85 });
  p.oval(-3.9, -2.75, 0.46, 0.44, { h: 0.95, a: 1 });
  for (const o of [-0.16, 0.12]) p.line([[-3.98 + o, -2.72], [-3.86 + o, -2.7]], 0.06, { h: 0.1, a: 0.05 });
  p.poly([[-3.5, -2.9], [-1.7, -2.7], [-1.5, -1.6], [-2.6, -1.4], [-3.6, -1.9]], { h: 0.7, a: 0.7 });
  // The board and the iron.
  under(p, 2.9, -0.2, 2);
  p.line([[1.7, -0.3], [3.9, -3.1]], 0.12, { h: 0.9, a: 0.62 });
  p.line([[3.9, -0.3], [1.7, -3.1]], 0.12, { h: 0.9, a: 0.62 });
  const board = new Path2D();
  board.roundRect(0.9, -3.5, 4, 0.4, 0.2);
  p.fill(board, { h: 0.95, a: 0.86 });
  sheet(p, 3.1, -3.3, 1.6, 2.1, 0.7);
  p.poly([[1.2, -3.5], [2.7, -3.5], [2.6, -3.95], [1.9, -4.1]], { h: 0.9, a: 0.36 });
  p.line([[1.9, -4.15], [2.1, -4.45], [2.6, -4.4], [2.55, -3.95]], 0.11, { h: 0.9, a: 0.3 });
  p.line([[0, -12], [0.2, -9.4]], 0.05, { h: 0.9, a: 0.5 });
  lamp(p, 0.2, -9.1, 3.4);
};

/** Kitchens: laid for one. */
const kitchens: Picture = (p) => {
  room(p, { h: 0.3, a: 0.34 }, { h: 0.4, a: 0.34 });
  for (let r = 0; r < 12; r++) for (let c = 0; c < 9; c++) p.rect(-3.76 + c * 0.86 - (r % 2) * 0.4, -10.9 + r * 0.74, 0.8, 0.68, { h: 0.5, a: 0.36 + ((r * 5 + c * 3) % 4) * 0.02 });
  // The range, banked down.
  p.rect(-4.9, -5, 3.4, 4.4, { h: 0.7, a: 0.2 });
  p.rect(-5, -5.3, 3.7, 0.34, { h: 0.95, a: 0.34 });
  const q = new Path2D();
  q.roundRect(-4.4, -4.1, 2.4, 1.7, 0.2);
  p.fill(q, { h: 0.1, a: 0.08 });
  shine(p, q, -3.2, -2.3, 2, 1.7, 0.95);
  for (let i = 0; i < 6; i++) p.rect(-4.3 + i * 0.42, -4.1, 0.09, 1.7, { h: 0.9, a: 0.2, e: 0 });
  lamp(p, -3.2, -3, 2.4, 0.5);
  p.line([[-4.9, -9.6], [4.9, -9.6]], 0.13, { h: 0.95, a: 0.5 });
  for (const [x, r, k] of [[-4, 0.7, 1], [-2.5, 0.56, 0], [-1.2, 0.6, 1], [1.3, 0.52, 1], [2.7, 0.7, 0], [4.2, 0.6, 1]] as const) pot(p, x, -9.6, r, k === 1);
  // A table, a cloth, one chair, one plate.
  under(p, 2.6, -0.1, 3);
  p.rect(4.4, -5.6, 0.22, 5.3, { h: 0.8, a: 0.36 });
  p.rect(3.4, -5.7, 1.4, 0.3, { h: 0.9, a: 0.42 });
  for (let i = 0; i < 3; i++) p.rect(3.55 + i * 0.4, -5.5, 0.12, 2.4, { h: 0.8, a: 0.3 });
  sheet(p, 0.65, -3.1, 3.9, 2.3, 0.86);
  p.oval(2.55, -3.12, 2.02, 0.34, { h: 0.95, a: 0.96 });
  p.oval(2.7, -3.2, 1.12, 0.2, { h: 0.7, a: 0.7 });
  // Leaves, long dry, and the silver cover tipped off them.
  for (let i = 0; i < 5; i++) {
    const x = 2 + i * 0.27;
    p.poly([[x - 0.26, -3.24], [x, -3.62 - (i % 2) * 0.12], [x + 0.3, -3.28], [x, -3.14]], { h: 0.85, a: 0.34 });
  }
  p.at(3.45, -3.7, () => {
    const d = new Path2D();
    d.arc(0, 0, 0.92, Math.PI, 0);
    d.closePath();
    p.fill(d, { h: 0.9, a: 0.8 });
    p.oval(-0.32, -0.42, 0.14, 0.3, { h: 1, a: 1 }, 1, 0.5);
    p.oval(0, -1, 0.14, 0.14, { h: 1, a: 0.95 });
  }, 0.62);
  p.rect(1.02, -4.2, 0.2, 1, { h: 0.9, a: 0.9 });
  lamp(p, 1.12, -4.5, 2.6, 0.9);
};

/** Ballroom: the chandelier's glass has been replaced. She swept up. */
const ballroom: Picture = (p) => {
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

/** Winter Garden: one dead tree, on its feet because every twig of it is tied up. */
const garden: Picture = (p) => {
  room(p, { h: 0.3, a: 0.6, e: 0.24 }, { h: 0.4, a: 0.34, e: 0 });
  for (let i = 0; i <= 5; i++) p.rect(-3.86 + i * 1.52, -11, 0.13, 9.1, { h: 0.9, a: 0.16, e: 0 });
  for (let i = 0; i < 5; i++) p.rect(-3.8, -10.4 + i * 1.9, 7.6, 0.1, { h: 0.9, a: 0.16, e: 0 });
  p.wash("E", 0.6, -7, 4.4, 5, 1, 0.42);
  under(p, -1.9, -0.6, 2.6);
  p.oval(-1.9, -0.75, 2.1, 0.36, { h: 0.6, a: 0.2, e: 0 });
  const twigs: [number, number][] = [];
  const grow = (x: number, y: number, a: number, len: number, w: number, d: number): void => {
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len;
    const mx = (x + ex) / 2 + p.rng.range(-0.12, 0.12);
    const my = (y + ey) / 2;
    p.line([[x, y], [mx, my], [ex, ey]], w, { h: 0.6, a: 0.13, e: 0 });
    p.line([[x - w * 0.2, y], [mx - w * 0.2, my], [ex, ey]], w * 0.24, { h: 0.95, a: 0.3, e: 0 });
    if (d === 0) {
      twigs.push([ex, ey]);
      return;
    }
    // Bound at every joint.
    for (let i = -2; i <= 2; i++) p.line([[ex - w * 0.62, ey + i * 0.07], [ex + w * 0.62, ey + i * 0.07 - 0.05]], 0.05, { h: 1, a: 1 });
    const n = d > 2 ? 3 : 2;
    for (let i = 0; i < n; i++) grow(ex, ey, a + (i - (n - 1) / 2) * p.rng.range(0.55, 0.85) + p.rng.range(-0.1, 0.1), len * p.rng.range(0.62, 0.8), w * 0.6, d - 1);
  };
  grow(-1.9, -0.7, -1.45, 3.1, 0.62, 4);
  // And the threads that hold it up.
  twigs.forEach(([x, y], i) => {
    if (i % 2 === 0) p.line([[x, y], [x + (x + 1.6) * 0.16, -12]], 0.035, { h: 1, a: 0.95, e: 0.1 }, 0.9);
    p.oval(x, y, 0.12, 0.14, { h: 1, a: 0.95 });
  });
  for (let i = 0; i < 12; i++) p.oval(p.rng.range(-4, 3), p.rng.range(-1, -0.2), 0.2, 0.09, { h: 0.7, a: 0.3, e: 0 }, 1, p.rng.range(-0.5, 0.5));
  p.poly([[3, -1.9], [4.3, -1.9], [4.05, -0.5], [3.25, -0.5]], { h: 0.8, a: 0.34, e: 0 });
  branch(p, 3.6, -1.9, -1.5, 1.9, 0.12, 0);
};

/** Nursery: twenty-five cradles. One has been climbed out of. */
const nursery: Picture = (p) => {
  room(p, { h: 0.3, a: 0.24 }, { h: 0.4, a: 0.26 });
  for (let i = 0; i < 16; i++) star(p, p.rng.range(-3.5, 3.5), p.rng.range(-10.8, -8.2), 0.16, { h: 0.6, a: 0.44 });
  // Four rows of six, nearest last.
  for (let r = 0; r < 4; r++) {
    const k = 0.62 + r * 0.13;
    const y = -8 + r * 1.62 + r * r * 0.06;
    for (let c = 0; c < 6; c++) {
      const x = (c - 2.5) * 1.62 * k;
      for (const o of [-1, 1]) p.line([[x + o * 0.66 * k, y], [x + o * 0.1, y - 1.5 * k]], 0.03, { h: 1, a: 0.6 }, 0.8);
      p.line([[x, y - 1.5 * k], [x, -12]], 0.025, { h: 1, a: 0.5 }, 0.45);
      cradle(p, x, y, 0.68 * k, 0.52 + r * 0.09);
      p.oval(x, y + 0.04, 0.42 * k, 0.12 * k, { h: 0.9, a: 0.7 });
    }
  }
  lamp(p, -3.9, -3, 3.4, 0.7);
  p.rect(-4.02, -3, 0.24, 1, { h: 0.9, a: 0.8 });
  p.rect(-4.4, -2, 1, 1.5, { h: 0.7, a: 0.3 });
  // Number twenty-five.
  under(p, 2.9, -0.35, 1.9);
  const blanket = new Path2D();
  blanket.moveTo(2.9, -1);
  blanket.bezierCurveTo(2, -0.2, 1.7, -0.6, 1.1, -0.2);
  blanket.lineTo(0.6, 0.2);
  blanket.lineTo(2.2, 0.2);
  blanket.bezierCurveTo(3.5, -0.3, 3.6, -0.8, 2.9, -1);
  p.fill(blanket, { h: 0.7, a: 0.9 });
  p.line([[2.6, -0.5], [1.7, 0], [1.2, 0.2]], 0.1, { h: 0.4, a: 0.62 });
  cradle(p, 3.05, -1.35, 1.35, 0.9, 2.5);
  for (const o of [0, 0.5]) p.line([[4.1, -2.1 + o * 0.2], [4.4 + o, -3.4], [4.1 + o, -4.4]], 0.04, { h: 1, a: 0.9 });
  p.wash("E", 2.7, -1, 2.6, 1.8, 1, 0.16);
};

/** How far a woven wing reaches at each height, and where it starts: null outside it. */
function wing(y: number): [number, number] | null {
  if (y < -5) {
    const v = (y + 9.7) / 4.7;
    if (v < 0) return null;
    return [Math.max(0.42, 2.5 * (1 - v * 1.7)), 4.15 * Math.pow(Math.sin(Math.min(1, v * 1.25 + 0.12) * 1.57), 0.7) * (v < 0.1 ? 0.75 + v * 2.5 : 1) - 1.1 * Math.pow(Math.max(0, (v - 0.62) / 0.38), 2)];
  }
  const v = (y + 5) / 3.6;
  return v > 1 ? null : [0.42 + v * 0.9, 3.3 * Math.sqrt(1 - Math.pow((v - 0.28) / 0.72, 2))];
}

/** Loom: a moth with no body yet. You hang where it would go. */
const loom: Picture = (p) => {
  p.rect(-5, -12, 10, 12.2, NIGHT);
  p.poly([[-5, 0], [-3.8, -1.3], [3.8, -1.3], [5, 0]], { h: 0.4, a: 0.24 });
  for (let i = 0; i <= 78; i++) p.line([[-4.3 + i * 0.11, -11.4], [-4.3 + i * 0.11, -0.9]], 0.032, { h: 0.7, a: i % 6 ? 0.42 : 0.62 }, 0.8);
  // Weft picked in row by row: whole on the left, still going on the right.
  for (let i = 0; i < 88; i++) {
    const y = -9.7 + i * 0.095;
    const reach = wing(y);
    if (!reach) continue;
    const [inn, out] = reach;
    const [ex, ey, er] = y < -5 ? [2.75, -6.7, 0.62] : [2.05, -3.75, 0.5];
    for (const s of [-1, 1]) {
      const done = s < 0 || i < 60 ? 1 : Math.max(0, 1 - (i - 60) / 16);
      const end = inn + (out - inn) * done;
      let from = inn;
      let was = -1;
      const pick = (to: number): void => {
        if (was >= 0 && to - from > 0.05) p.line([[s * from, y], [s * to, y]], 0.075, { h: 0.9, a: was });
        from = to;
      };
      for (let x = inn; x <= end; x += 0.11) {
        const d = Math.hypot(x - ex, y - ey);
        const hem = out - x;
        const tone = d < er * 0.45 ? 0.2 : d < er ? 1 : d < er * 1.35 ? 0.3 : hem < 0.24 ? 0.95 : hem < 0.6 ? 0.42 : hem < 0.76 ? 0.9 : 0.68;
        if (tone === was) continue;
        pick(x);
        was = tone;
      }
      pick(end);
      if (done < 1 && done > 0 && i % 2) p.line([[s * end, y], [s * (end + 0.3), y + 0.5]], 0.03, { h: 1, a: 0.9 });
    }
  }
  p.wash("E", 0, -6, 4.4, 4.6, 1, 0.24);
  for (const [y, w] of [[-11.1, 0.7], [-0.9, 0.6]] as const) {
    p.rect(-5, y - w / 2, 10, w, { h: 0.7, a: 0.3, e: 0 });
    p.rect(-5, y - w / 2, 10, 0.1, { h: 1, a: 0.5, e: 0 });
  }
  for (const s of [-1, 1]) {
    p.rect(s * 4.68 - 0.3, -12, 0.6, 12, { h: 0.75, a: 0.32, e: 0 });
    p.rect(s * 4.68 - 0.3, -12, 0.1, 12, { h: 1, a: 0.5, e: 0 });
  }
  // Her shuttle, where she put it down.
  p.at(3.1, -1.35, () => {
    p.poly([[-1, 0], [-0.5, -0.24], [0.5, -0.24], [1, 0], [0.5, 0.24], [-0.5, 0.24]], { h: 0.85, a: 0.5, e: 0 });
    p.oval(0, 0, 0.45, 0.14, { h: 1, a: 1 });
  }, 0.12);
  strand(p, 2.7, -1.35, 2.2, -3, 0.3, 0.04, 0.95);
  lamp(p, -4.3, -0.9, 2.2, 0.5);
};

/** Roof: the wheel that used to do her job, and the day. */
const roof: Picture = (p) => {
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

const PICTURES: readonly Picture[] = [lobby, linen, kitchens, ballroom, garden, nursery, loom, roof];

const opening = (g: number): Path2D => {
  const q = new Path2D();
  const w = LANDING.HALF + g;
  const r = 1.4 + g * 0.5;
  const t = -LANDING.TALL - g;
  q.moveTo(-w, 0);
  q.lineTo(-w, t + r);
  q.lineTo(-w + r, t);
  q.lineTo(w - r, t);
  q.lineTo(w, t + r);
  q.lineTo(w, 0);
  q.closePath();
  return q;
};

/** Where on the dial a floor is: ground on the left, sky on the right. */
export const dialAngle = (floor: number): number => Math.PI * (1 - (floor + 0.6) / 8.2);

/** The doorway of a floor, with its picture inside it, and the sill that divides it from the floor below. */
export function* paintLanding(floor: number, px: number): Job<Relief> {
  const { W, H, SILL, DIAL } = LANDING;
  const p = new Pad(W, H, px, 71 + floor, { h: 0.4, a: 0.36, e: 0 }, false);
  yield;
  const silk = [0, 0.1, 0.15, 0.3, 0.5, 0.8, 1, 0.4][floor] as number;
  p.at(W / 2, H - SILL, () => {
    // Stone surround, stepped like a cinema's.
    for (const [g, h, a] of [[2.5, 0.5, 0.42], [2.05, 0.7, 0.5], [1.3, 0.56, 0.44], [0.85, 0.82, 0.56], [0.34, 0.6, 0.46]] as const) p.fill(opening(g), { h, a });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.rect(s * (5.62 + i * 0.4) - 0.07, -9.6, 0.14, 9.6, { h: 0.95, a: 0.6 });
  });
  yield;
  p.at(W / 2, H - SILL, () => p.within(opening(0), () => (PICTURES[floor] as Picture)(p)));
  yield;
  // The shadow the surround throws into the room.
  p.at(W / 2, H - SILL, () => p.within(opening(0), () => p.stroke(opening(0), 0.8, { a: 0 }, 0.5, false)));
  // The dial.
  const dy = H - DIAL;
  const half = (r: number, ink: Ink): void => {
    const q = new Path2D();
    q.arc(W / 2, dy, r, Math.PI, 0);
    q.closePath();
    p.fill(q, ink);
  };
  p.rect(W / 2 - 2.3, dy - 0.02, 4.6, 0.34, { h: 0.85, a: 0.6 });
  half(LANDING.DIAL_R + 0.42, { h: 0.9, a: 0.62 });
  half(LANDING.DIAL_R + 0.14, { h: 0.6, a: 0.4 });
  half(LANDING.DIAL_R, { h: 0.5, a: 0.72, e: 0.18 });
  for (let i = 0; i < 8; i++) {
    const c = Math.cos(dialAngle(i));
    const s = -Math.sin(dialAngle(i));
    p.line([[W / 2 + c * 1.18, dy + s * 1.18], [W / 2 + c * 1.46, dy + s * 1.46]], i === floor ? 0.16 : 0.08, { h: 0.2, a: 0.12, e: 0 });
  }
  // The sill runs the whole width of the shaft: this is where one floor stops and the next begins.
  p.rect(0, H - SILL, W, SILL, { h: 0.55, a: 0.42, e: 0 });
  p.rect(0, H - SILL - 0.06, W, 0.34, { h: 0.95, a: 0.62, e: 0 });
  p.rect(0, H - 0.4, W, 0.4, { h: 0.75, a: 0.36, e: 0 });
  for (let x = 0.5; x < W; x += 1) p.rect(x - 0.3, H - SILL + 0.45, 0.6, 0.5, { h: 0.72, a: 0.5 });
  yield;
  if (floor === 5) {
    // Its blanket did not stop at the door.
    p.at(W / 2, H - SILL, () => {
      const q = new Path2D();
      q.moveTo(0.62, -0.2);
      q.bezierCurveTo(0.5, 0.5, 0.75, 1, 0.3, 1.5);
      q.lineTo(1.55, 1.5);
      q.bezierCurveTo(1.5, 1, 2, 0.4, 2.2, -0.2);
      q.closePath();
      p.fill(q, { h: 0.95, a: 0.9 });
      p.line([[1.1, -0.1], [1.2, 0.6], [0.85, 1.5]], 0.09, { h: 0.5, a: 0.6 });
      p.line([[1.7, -0.1], [1.5, 0.6], [1.3, 1.5]], 0.09, { h: 0.5, a: 0.6 });
    });
  }
  for (let i = 0; i < Math.round(silk * 16); i++) {
    const s = i % 2 ? 1 : -1;
    const y = p.rng.range(1.5, H - 4);
    strand(p, W / 2 + s * p.rng.range(5, 7.2), y, W / 2 + s * p.rng.range(5.4, 7.4), y + p.rng.range(0.6, 2), 0.2, 0.05, 0.7);
  }
  if (silk > 0.2) for (const s of [-1, 1]) cobweb(p, W / 2 + s * 5, H - SILL - 11.4, 1.6 + silk * 1.6, s < 0 ? 0.1 : 1.7, s < 0 ? 1.45 : 3.05, 0.7);
  yield;
  return yield* p.bake(6);
}

/** One leaf of a lift door. The other is its reflection; x runs from the wall to the middle. */
export function* paintDoor(px: number): Job<Relief> {
  const w = LANDING.HALF;
  const h = LANDING.TALL + 0.4;
  const p = new Pad(w, h, px, 97, { h: 0.4, a: 0.34, e: 0 }, true);
  p.rect(0.16, 0.2, w - 0.32, h - 0.4, { h: 0.55, a: 0.42 });
  // A rising sun, split down the middle.
  const inset = new Path2D();
  inset.rect(0.4, 0.5, w - 0.4, h - 1);
  const y = h * 0.62;
  p.within(inset, () => {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 9) * (Math.PI / 2);
      const b = a + Math.PI / 32;
      p.poly([[w, y], [w + Math.cos(a) * 9, y + Math.sin(a) * 9], [w + Math.cos(b) * 9, y + Math.sin(b) * 9]], { h: 0.85, a: 0.58 });
    }
  });
  const sun = new Path2D();
  sun.arc(w, y, 1.4, Math.PI, Math.PI * 1.5);
  sun.lineTo(w, y);
  p.fill(sun, { h: 1, a: 0.68 });
  for (let i = 0; i < 6; i++) p.rect(0.5, h * 0.66 + i * 0.56, w - 0.7, 0.2, { h: 0.8, a: 0.5 });
  p.rect(w - 0.14, 0, 0.14, h, { h: 0.95, a: 0.6 });
  yield;
  return yield* p.bake(6);
}
