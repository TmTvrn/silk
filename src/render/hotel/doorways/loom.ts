import { distance } from "../../../shared/math.ts";
import type { Pad } from "../paint/pad.ts";
import { IRON, OAK, SHELL, SILK, SOOT, WALNUT } from "../paint/pigments.ts";
import type { Picture } from "../paint/stage.ts";
import { lamp } from "../paint/stage.ts";
import { strand } from "../paint/surfaces.ts";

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

/** The unfinished one is woven this far down; `life/loom.ts` is still at it. */
export const WOVEN = -3.6;

/** Weft picked in row by row: whole on the left, still going on the right. */
function wings(p: Pad): void {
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
        if (was >= 0 && to - from > 0.05) p.line([[s * from, y], [s * to, y]], 0.075, { h: 0.9, a: was, t: was > 0.9 || was < 0.4 ? SHELL : SILK });
        from = to;
      };
      for (let x = inn; x <= end; x += 0.11) {
        const d = distance(x - ex, y - ey);
        const hem = out - x;
        const tone = d < er * 0.45 ? 0.2 : d < er ? 0.96 : d < er * 1.35 ? 0.3 : hem < 0.24 ? 0.92 : hem < 0.6 ? 0.42 : hem < 0.76 ? 0.86 : 0.64;
        if (tone === was) continue;
        pick(x);
        was = tone;
      }
      pick(end);
      if (done < 1 && done > 0 && i % 2) p.line([[s * end, y], [s * (end + 0.3), y + 0.5]], 0.03, { h: 1, a: 0.9, t: SILK });
    }
  }
}

/** Loom: a moth with no body yet. You hang where it would go. */
export const loomRoom: Picture = (p) => {
  p.rect(-5, -12, 10, 12.2, { h: 0.1, a: 0.16, e: 0, t: SOOT });
  for (let i = 0; i < 7; i++) p.rect(-5 + i * 1.5, -12, 1.4, 11, { h: 0.16, a: 0.18 + (i % 3) * 0.02, t: WALNUT });
  p.fade("C", -5, -12, 10, 5, 0, 0.6, 0);
  p.poly([[-5, 0], [-3.8, -1.3], [3.8, -1.3], [5, 0]], { h: 0.4, a: 0.26, t: OAK });
  for (let i = -3; i <= 3; i++) p.line([[i * 1.45, 0], [i * 1.1, -1.3]], 0.05, { h: 0.1, a: 0.1 });
  for (let i = 0; i <= 78; i++) p.line([[-4.3 + i * 0.11, -11.4], [-4.3 + i * 0.11, -0.9]], 0.032, { h: 0.7, a: i % 6 ? 0.42 : 0.62, t: SILK }, 0.8);
  wings(p);
  p.wash("E", 0, -6, 4.4, 4.6, 1, 0.24);
  const wood = { h: 0.7, a: 0.3, e: 0, t: OAK };
  for (const [y, w] of [[-11.1, 0.7], [-0.9, 0.6]] as const) {
    p.rect(-5, y - w / 2, 10, w, wood);
    p.rect(-5, y - w / 2, 10, 0.1, { h: 1, a: 0.5, e: 0 });
    for (let x = -4.4; x < 4.5; x += 0.55) p.rect(x, y - w / 2, 0.06, w, { h: 0.4, a: 0.2 });
  }
  for (const s of [-1, 1]) {
    p.rect(s * 4.68 - 0.3, -12, 0.6, 12, { ...wood, h: 0.75, a: 0.32 });
    p.rect(s * 4.68 - 0.3, -12, 0.1, 12, { h: 1, a: 0.5, e: 0 });
    for (const y of [-10.2, -6, -1.8]) p.oval(s * 4.68, y, 0.12, 0.12, { h: 1, a: 0.4, t: IRON });
  }
  // The basket under the loom: one of everybody's threads.
  p.poly([[-4.2, -1.05], [-2.4, -1.05], [-2.6, -0.2], [-4, -0.2]], { h: 0.8, a: 0.34, t: OAK });
  for (let i = 0; i < 5; i++) p.oval(-3.95 + i * 0.32, -1.16 - (i % 2) * 0.12, 0.24, 0.22, { h: 0.95, a: 0.6 + (i % 3) * 0.12, t: i % 2 ? SHELL : SILK });
  strand(p, -3.3, -1.3, -2.2, -2.7, 0.3, 0.04, 0.9);
  lamp(p, -4.3, -0.9, 2.2, 0.5);
};

/** Ends. Nobody has ever needed them. */
export const ends = (p: Pad): void => {
  for (let i = 0; i < 9; i++) {
    const x = 1 + i * 0.27 + p.rng.range(-0.1, 0.1);
    strand(p, x - 0.3, -0.5, x, 0.04, -0.1, 0.045, 0.8);
    strand(p, x, 0.02, x + p.rng.range(-0.3, 0.3), p.rng.range(0.6, 1.6), 0.1, 0.045, 0.85);
  }
};
