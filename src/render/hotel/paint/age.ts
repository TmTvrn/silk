/** What the years have done: damp, dirt, cracks, and what came away. */
import type { Job } from "../../../shared/job.ts";
import { Rng } from "../../../sim/rng.ts";
import type { Pad } from "./pad.ts";
import type { Pigment } from "./pigments.ts";
import { DAMP, OAK, SOOT } from "./pigments.ts";
import { STOREY } from "./sizes.ts";

export interface Weather {
  /** How much has run down the walls, and how often they have given way. */
  stains: number;
  cracks: number;
  /** What the stains are of. */
  of?: Pigment;
}

/** Something ragged, about `r` across. */
export function ragged(p: Pad, x: number, y: number, r: number, tall = 1): Path2D {
  const q = new Path2D();
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const k = r * p.rng.range(0.6, 1.1);
    q.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k * tall);
  }
  q.closePath();
  return q;
}

/** What has run down from an edge, year after year: a soft head and a long thin tail. */
export function run(p: Pad, x: number, y: number, len: number, w: number, t: Pigment, k: number): void {
  p.wash("C", x, y + len * 0.2, w * 1.8, len * 0.4, 0.05, 0.4 * k);
  p.wash("C", x, y + len * 0.5, w, len * 0.55, 0.05, 0.34 * k);
  p.stain(x, y + len * 0.4, w * 2, len * 0.6, t, 0.8 * k);
}

/** A flake gone from paper or plaster: laths behind it, and a pale curl along its lower edge. */
export function flake(p: Pad, x: number, y: number, r: number, a = 0.24): void {
  const q = ragged(p, x, y, r, 1.5);
  p.at(0, 0.07, () => p.stroke(q, 0.1, { h: 0.9, a: Math.min(1, a * 2.6) }, 0.7, false));
  p.fill(q, { h: 0.28, a, t: OAK }, 0.95, false);
  p.within(q, () => {
    for (let v = -r * 1.6; v < r * 1.7; v += 0.3) p.line([[x - r * 1.3, y + v], [x + r * 1.3, y + v + 0.04]], 0.06, { h: 0.12, a: a * 0.55 }, 0.85, false);
  });
}

export function* age(p: Pad, { stains, cracks, of = DAMP }: Weather, seed: number): Job<void> {
  p.rng = new Rng(seed);
  for (let i = 0; i < stains; i++) {
    // Most of it starts at a ledge.
    const x = p.rng.next() * p.uw;
    const y = i % 4 ? Math.floor((p.rng.next() * p.uh) / STOREY) * STOREY + 0.7 : p.rng.next() * p.uh;
    const [len, w, k] = [p.rng.range(2, 6.5), p.rng.range(0.16, 0.7), p.rng.range(0.35, 1)];
    p.wrap(() => run(p, x, y, len, w, of, k));
    if (i % 5 === 4) yield;
  }
  for (let i = 0; i < cracks; i++) {
    let x = p.rng.range(2, p.uw - 2);
    let y = p.rng.next() * p.uh;
    const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < 7; k++) {
      x += p.rng.range(-0.55, 0.55);
      y += p.rng.range(0.35, 0.95);
      pts.push([x, y]);
    }
    p.wrap(() => {
      p.line(pts, 0.06, { h: 0.05, a: 0.12, t: SOOT }, 1, false);
      p.line(pts.map(([a, b]) => [a + 0.06, b + 0.03] as const), 0.04, { h: 0.8, a: 0.55 }, 0.5, false);
    });
  }
  yield;
}
