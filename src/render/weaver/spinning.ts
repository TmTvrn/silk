import { distance, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Weaver } from "../../sim/types.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, NIB, PALE } from "../palette.ts";

/** Barbed thread, tied off at the wall she started from and still coming out of her. */
export function drawSpunThread(s: ShapeBatch, w: Weaver, from: -1 | 1, hand: Point, tip: Point, t: number): void {
  const k = Math.min(1, w.modeTime / 0.2);
  const end = { x: lerp(hand.x, from * ARENA.HALF_WIDTH, k), y: lerp(hand.y, w.y - 1.2, k) };
  s.line(tip.x, tip.y, hand.x, hand.y, 0.08, 0.08, NIB, 0.6);
  s.cord(tip.x, tip.y, hand.x, hand.y, 0.052, 0.052, PALE, 1, 0, 0, 4.6);
  const sag = 0.5 + 1.9 * (1 - w.modeTime / w.modeLength) * Math.min(1, w.modeTime * 3) + Math.sin(t * 19) * 0.12;
  const n = 18;
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    return {
      x: lerp(hand.x, end.x, u),
      y: lerp(hand.y, end.y, u) - Math.sin(u * Math.PI) * sag + Math.sin(u * 14 - t * 26) * 0.09 * (1 - u)
    };
  });
  for (const ink of [0.03, 0]) {
    const colour = ink ? NIB : BONE;
    let far = 0;
    for (let i = 1; i <= n; i++) {
      const p = pts[i - 1] as Point;
      const q = pts[i] as Point;
      if (ink) s.line(p.x, p.y, q.x, q.y, 0.05 + ink, 0.05 + ink, colour, 0.6);
      else s.cord(p.x, p.y, q.x, q.y, 0.055, 0.055, colour, 1, 0, far, 4.6);
      far += distance(q.x - p.x, q.y - p.y);
      if (i % 2 && i < n) for (const o of [-1, 1]) s.line(q.x, q.y, q.x + 0.16 * o, q.y + 0.3 * o, 0.035 + ink, 0.008 + ink * 0.7, colour, 0.95);
    }
  }
  s.glow(tip.x, tip.y, 1.2, GOLD, 0.3);
}
