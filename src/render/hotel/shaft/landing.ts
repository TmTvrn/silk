/** A lift doorway, the dial over it, and through it one lit picture (floors/). */
import type { Job } from "../../../shared/job.ts";
import type { Relief } from "../../engine/relief.ts";
import { decorOf } from "../floors/index.ts";
import { bake } from "../paint/bake.ts";
import type { Ink } from "../paint/pad.ts";
import { Pad } from "../paint/pad.ts";
import { cobweb, strand } from "../paint/surfaces.ts";

/** Size of a landing, and of the opening in it, in world units. The opening stands on the sill. */
export const LANDING = { W: 28, H: 17.6, SILL: 1.5, HALF: 5, TALL: 11.6, DIAL: 14.6, DIAL_R: 1.62 } as const;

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

/** Where on the dial a floor is: ground on the left, sky on the right. */
export const dialAngle = (floor: number): number => Math.PI * (1 - (floor + 0.6) / 8.2);

/** The doorway of a floor, with its picture inside it, and the sill that divides it from the floor below. */
export function* paintLanding(floor: number, px: number): Job<Relief> {
  const { W, H, SILL, DIAL } = LANDING;
  const { doorSilk: silk, frame: [body, trim], picture, spill } = decorOf(floor);
  const p = new Pad(W, H, px, 71 + floor, { h: 0.4, a: 0.36, e: 0, t: body }, false);
  yield;
  p.at(W / 2, H - SILL, () => {
    // Stone surround, stepped like a cinema's.
    for (const [g, h, a] of [[2.5, 0.5, 0.42], [2.05, 0.7, 0.5], [1.3, 0.56, 0.44], [0.85, 0.82, 0.56], [0.34, 0.6, 0.46]] as const) p.fill(opening(g), { h, a, t: g === 0.85 ? trim : body });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.rect(s * (5.62 + i * 0.4) - 0.07, -9.6, 0.14, 9.6, { h: 0.95, a: 0.6 });
  });
  yield;
  p.at(W / 2, H - SILL, () => p.within(opening(0), () => picture(p)));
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
  if (spill) p.at(W / 2, H - SILL, () => spill(p));
  for (let i = 0; i < Math.round(silk * 16); i++) {
    const s = i % 2 ? 1 : -1;
    const y = p.rng.range(1.5, H - 4);
    strand(p, W / 2 + s * p.rng.range(5, 7.2), y, W / 2 + s * p.rng.range(5.4, 7.4), y + p.rng.range(0.6, 2), 0.2, 0.05, 0.7);
  }
  if (silk > 0.2) for (const s of [-1, 1]) cobweb(p, W / 2 + s * 5, H - SILL - 11.4, 1.6 + silk * 1.6, s < 0 ? 0.1 : 1.7, s < 0 ? 1.45 : 3.05, 0.7);
  yield;
  return yield* bake(p, 6);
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
  return yield* bake(p, 6);
}
