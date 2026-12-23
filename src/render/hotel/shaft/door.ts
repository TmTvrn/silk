/** The lift doors. Half the hotel's guests remembered them as a sunrise, and the other half as a web. */
import type { Job } from "../../../shared/job.ts";
import type { Relief } from "../../engine/relief.ts";
import { bake } from "../paint/bake.ts";
import { Pad } from "../paint/pad.ts";
import { GILT, IRON, SILK, SOOT, ZINC } from "../paint/pigments.ts";
import { strand } from "../paint/surfaces.ts";
import { claws } from "../paint/traces.ts";
import { LANDING } from "./landing.ts";

/** One leaf. The other is its reflection; x runs from the wall to the middle. */
export function* paintDoor(px: number): Job<Relief> {
  const [w, h] = [LANDING.HALF, LANDING.TALL + 0.4];
  const p = new Pad(w, h, px, 97, { h: 0.4, a: 0.32, e: 0, t: IRON }, true);
  p.rect(0.16, 0.2, w - 0.32, h - 0.4, { h: 0.55, a: 0.4, t: ZINC });
  const y = h * 0.62;
  // A rising sun, split down the middle: long rays and short ones.
  const inset = new Path2D();
  inset.rect(0.4, 0.5, w - 0.4, y - 0.5);
  p.fill(inset, { h: 0.42, a: 0.26, t: IRON });
  p.within(inset, () => {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 9) * (Math.PI / 2);
      const ray = (from: number, to: number, r: number, ink: { h: number; a: number; t?: typeof GILT }): void => {
        p.poly([[w, y], [w + Math.cos(a + from) * r, y + Math.sin(a + from) * r], [w + Math.cos(a + to) * r, y + Math.sin(a + to) * r]], ink);
      };
      ray(0, 0.098, 9.4, { h: 0.82, a: 0.52, t: i % 2 ? GILT : ZINC });
      ray(0, 0.022, 9.4, { h: 1, a: 0.74 });
      ray(0.125, 0.15, 5.6, { h: 0.7, a: 0.4, t: GILT });
    }
    // The rings across them are what made people look twice.
    for (const [r, k] of [[2.3, 0.07], [3.5, 0.06], [4.9, 0.05], [6.5, 0.05]] as const) {
      const q = new Path2D();
      for (let i = 0; i <= 9; i++) {
        const a = Math.PI + (i / 9) * (Math.PI / 2);
        const m = a - Math.PI / 36;
        if (i) q.quadraticCurveTo(w + Math.cos(m) * r * 0.93, y + Math.sin(m) * r * 0.93, w + Math.cos(a) * r, y + Math.sin(a) * r);
        else q.moveTo(w - r, y);
      }
      p.stroke(q, k, { h: 0.98, a: 0.62, t: GILT });
    }
  });
  p.stroke(inset, 0.1, { h: 0.95, a: 0.52, t: GILT });
  for (const [r, ink] of [[1.4, { h: 0.94, a: 0.6, t: GILT }], [1.12, { h: 0.7, a: 0.4, t: IRON }], [0.96, { h: 1, a: 0.62, t: GILT }]] as const) {
    const sun = new Path2D();
    sun.arc(w, y, r, Math.PI, Math.PI * 1.5);
    sun.lineTo(w, y);
    p.fill(sun, ink);
  }
  for (let i = 0; i < 6; i++) {
    p.rect(0.5, h * 0.66 + i * 0.56, w - 0.7, 0.2, { h: 0.8, a: 0.46, t: ZINC });
    p.rect(0.5, h * 0.66 + i * 0.56, w - 0.7, 0.05, { h: 1, a: 0.66 });
  }
  // Kicked along the bottom, and polished at the edge by hands.
  p.wash("C", w * 0.6, h, w * 0.8, 1.2, 0.04, 0.6);
  p.wash("C", w - 0.3, h * 0.72, 0.7, 1.4, 1, 0.24);
  // Somebody tried to have them open. Somebody has made that good.
  claws(p, w - 1.5, h * 0.69, 0.62, 1, 0.76);
  p.rect(w - 0.14, 0, 0.14, h, { h: 0.95, a: 0.56, t: SOOT });
  for (let i = 0; i < 9; i++) strand(p, w, h * 0.3 + i * 0.42 + (i % 3) * 0.2, w - 0.5 - (i % 4) * 0.22, h * 0.29 + i * 0.44, 0.03, 0.035, 0.6);
  p.rect(w - 0.1, h * 0.28, 0.1, 4.4, { h: 1, a: 0.66, t: SILK }, 0.45);
  yield;
  return yield* bake(p, 6);
}
