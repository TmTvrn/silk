import { distance } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Larva } from "../../sim/types.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, WET } from "../palette.ts";
import type { Pose } from "./anatomy.ts";
import { SEGMENTS, radiusAt } from "./anatomy.ts";

const BAND = mix3(WET, BONE, 0.5);

/** The slime you are in, with one band of silk round you for every wriggle still to go. */
export function drawSlimeCoat(s: ShapeBatch, pose: Pose, l: Larva, t: number): void {
  if (l.state === "cling") {
    // Strings of it hold you to the wall, thinner as they stretch.
    for (let i = 0; i < 6; i++) {
      const a = pose.segments[Math.min(SEGMENTS - 1, i)] as Point;
      const y = a.y + Math.sin(i * 2.4) * 0.7 + 0.2;
      const wall = l.side * ARENA.HALF_WIDTH;
      const mx = (a.x + wall) / 2;
      s.limb(a.x, a.y, mx, (a.y + y) / 2 - 0.05, 0.14, 0.055, WET, 0.5, 1.1, 0.06, 0.9);
      s.limb(mx, (a.y + y) / 2 - 0.05, wall, y, 0.055, 0.2, WET, 0.5, 1.1, 0.06, 0.9);
    }
  }
  for (let i = SEGMENTS - 1; i >= 0; i--) {
    const a = pose.segments[i] as Point;
    const wob = 1 + 0.07 * Math.sin(t * 6 + i * 1.3) + pose.squash * 0.25;
    s.ball(a.x, a.y, (radiusAt(pose, i) + 0.2) * wob, WET, 0.8, 1.5, 0, i ? 0.24 : 0.14);
  }
  for (let j = 0; j < l.slime; j++) {
    const i = 1 + Math.min(SEGMENTS - 3, Math.round((j * (SEGMENTS - 2)) / Math.max(4, l.slime)));
    const a = pose.segments[i] as Point;
    const b = pose.segments[i - 1] as Point;
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const d = distance(dx, dy) || 1;
    const tilt = j % 2 ? 0.55 : -0.55;
    const nx = -dy / d + (dx / d) * tilt;
    const ny = dx / d + (dy / d) * tilt;
    const r = radiusAt(pose, i) + 0.13;
    s.limb(a.x - nx * r, a.y - ny * r, a.x + nx * r, a.y + ny * r, 0.07, 0.07, BAND, 0.6, 1.2, 0.12);
    // Its loose end hangs in a curl.
    const o = j % 2 ? 1 : -1;
    let ex = a.x + nx * r * o;
    let ey = a.y + ny * r * o;
    for (let k = 1; k <= 4; k++) {
      const an = -1.57 + Math.sin(k * 1.1 + t * 3 + j) * 0.7;
      const qx = ex + Math.cos(an) * 0.12;
      const qy = ey + Math.sin(an) * 0.12;
      s.line(ex, ey, qx, qy, 0.032, 0.03, WET, 0.8);
      ex = qx;
      ey = qy;
    }
  }
  s.glow((pose.segments[2] as Point).x, (pose.segments[2] as Point).y, 1.5, [0.7, 0.8, 0.8], 0.07);
}
