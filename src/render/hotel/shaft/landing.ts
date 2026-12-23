/** A lift doorway, the dial over it, and through it one lit picture (doorways/). */
import type { Job } from "../../../shared/job.ts";
import type { Relief } from "../../engine/relief.ts";
import { decorOf } from "../floors/index.ts";
import { run } from "../paint/age.ts";
import { bake } from "../paint/bake.ts";
import { Pad } from "../paint/pad.ts";
import type { Pigment } from "../paint/pigments.ts";
import { SOOT } from "../paint/pigments.ts";
import { cobweb, strand, tendril } from "../paint/surfaces.ts";
import { paintDial } from "./dial.ts";

/** Size of a landing, and of the opening in it, in world units. The opening stands on the sill, and the doors run behind its head. */
export const LANDING = { W: 28, H: 17.6, SILL: 1.5, HALF: 5, TALL: 11.6, HEAD: 1.35, DIAL: 14.6 } as const;

/** The outline of the opening, let out by `g`. */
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

/** Stone surround, stepped like a cinema's, with somebody's idea of a garden carved into it. */
function surround(p: Pad, body: Pigment, trim: Pigment): void {
  p.at(0.25, 0.3, () => p.stroke(opening(2.5), 0.9, { a: 0.02 }, 0.34, false));
  for (const [g, h, a] of [[2.5, 0.5, 0.42], [2.05, 0.7, 0.5], [1.3, 0.56, 0.44], [0.85, 0.82, 0.5], [0.34, 0.6, 0.46]] as const) p.fill(opening(g), { h, a, t: g === 0.85 ? trim : body });
  p.stroke(opening(2.05), 0.07, { h: 0.95, a: 0.64 });
  p.stroke(opening(0.85), 0.06, { h: 1, a: 0.68, t: trim });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      p.rect(s * (5.62 + i * 0.4) - 0.07, -9.6, 0.14, 9.6, { h: 0.95, a: 0.58 });
      p.oval(s * (5.62 + i * 0.4), -9.75, 0.13, 0.13, { h: 1, a: 0.6 });
    }
    p.rect(s * 6.22 - 0.95, -1.1, 1.9, 1.1, { h: 0.86, a: 0.48 });
    p.poly([[s * 6.22 - 0.5, -0.55], [s * 6.22, -0.95], [s * 6.22 + 0.5, -0.55], [s * 6.22, -0.15]], { h: 0.62, a: 0.36 });
    tendril(p, s * 5.7, -10.6, 0.95, s, { h: 0.86, a: 0.56, t: trim });
    // Everybody leaned here to wait, and nobody has for years.
    p.wash("C", s * 5.9, -5.2, 1, 1.6, 1, 0.12);
    run(p, s * 5.4, -11.4, 4.4, 0.3, SOOT, 0.6);
  }
}

/** The head of the doorway: it is what the doors run behind. */
function head(p: Pad, body: Pigment, trim: Pigment): void {
  const { HALF, HEAD, TALL } = LANDING;
  const y = -TALL;
  p.fade("C", -HALF, y + HEAD, HALF * 2, 1.1, 0, 0.62, 0);
  p.rect(-HALF, y, HALF * 2, HEAD, { h: 0.74, a: 0.36, e: 0, t: body });
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.72;
    p.poly([[x - 0.3, y + 0.94], [x, y + 0.34], [x + 0.3, y + 0.94]], { h: 0.95, a: 0.44, t: trim });
    p.poly([[x - 0.16, y + 0.94], [x, y + 0.6], [x + 0.16, y + 0.94]], { h: 0.5, a: 0.24 });
  }
  p.rect(-HALF, y + HEAD - 0.26, HALF * 2, 0.26, { h: 0.98, a: 0.52, t: trim });
  p.rect(-HALF, y + HEAD - 0.08, HALF * 2, 0.08, { h: 0.3, a: 0.16 });
}

/** The sill runs the whole width of the shaft: this is where one floor stops and the next begins. */
function sill(p: Pad, body: Pigment, trim: Pigment): void {
  const { W, H, SILL, HALF } = LANDING;
  p.rect(0, H - SILL, W, SILL, { h: 0.55, a: 0.42, e: 0, t: body });
  p.rect(0, H - SILL - 0.06, W, 0.34, { h: 0.95, a: 0.6, e: 0 });
  p.rect(0, H - 0.4, W, 0.4, { h: 0.75, a: 0.36, e: 0 });
  for (let x = 0.5; x < W; x += 1) p.rect(x - 0.3, H - SILL + 0.45, 0.6, 0.5, { h: 0.72, a: 0.5 });
  // The plate you step over, with the groove the doors run in, hollowed by feet.
  p.rect(W / 2 - HALF, H - SILL - 0.06, HALF * 2, 0.34, { h: 0.98, a: 0.52, t: trim });
  for (const v of [0.05, 0.15]) p.rect(W / 2 - HALF, H - SILL + v, HALF * 2, 0.04, { h: 0.2, a: 0.16 });
  p.wash("C", W / 2, H - SILL + 0.1, 2.8, 0.3, 1, 0.4);
  p.wash("H", W / 2, H - SILL, 2.6, 0.2, 0.5, 0.5);
  p.fade("C", 0, H - SILL + 0.28, W, 0.5, 0, 0.42, 0);
}

/** The doorway of a floor, with its picture inside it, and the sill that divides it from the floor below. */
export function* paintLanding(floor: number, px: number): Job<Relief> {
  const { W, H, SILL, HALF, HEAD, TALL } = LANDING;
  const { doorSilk: silk, frame: [body, trim], picture, spill } = decorOf(floor);
  const p = new Pad(W, H, px, 71 + floor, { h: 0.4, a: 0.36, e: 0, t: body }, false);
  yield;
  const doorway = (draw: () => void): void => p.at(W / 2, H - SILL, draw);
  doorway(() => surround(p, body, trim));
  yield;
  doorway(() => p.within(opening(0), () => {
    picture(p);
    // Every room stands one step further back than its brightest thing would like: you hang in front of it.
    p.rect(-HALF, -TALL, HALF * 2, TALL, { a: 0 }, 0.13, false);
  }));
  yield;
  doorway(() => p.within(opening(0), () => {
    head(p, body, trim);
    // The shadow the surround throws into the room.
    p.stroke(opening(0), 0.8, { a: 0 }, 0.5, false);
  }));
  paintDial(p, W / 2, H - LANDING.DIAL, floor, body, trim);
  sill(p, body, trim);
  yield;
  if (spill) doorway(() => spill(p));
  for (let i = 0; i < Math.round(silk * 16); i++) {
    const s = i % 2 ? 1 : -1;
    const y = p.rng.range(1.5, H - 4);
    strand(p, W / 2 + s * p.rng.range(5, 7.2), y, W / 2 + s * p.rng.range(5.4, 7.4), y + p.rng.range(0.6, 2), 0.2, 0.05, 0.7);
  }
  if (silk > 0.2) for (const s of [-1, 1]) cobweb(p, W / 2 + s * 5, H - SILL - TALL + HEAD, 1.6 + silk * 1.6, s < 0 ? 0.1 : 1.7, s < 0 ? 1.45 : 3.05, 0.7);
  yield;
  return yield* bake(p, 6);
}
