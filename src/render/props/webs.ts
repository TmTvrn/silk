import { WEB } from "../../sim/tuning.ts";
import type { Barrier } from "../../sim/types.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, RED } from "../palette.ts";
import { WALL, quirk } from "./ironwork.ts";

/** Barbed thread, run out from the wall as she passes. */
export function drawWeb(s: ShapeBatch, n: Barrier, t: number): void {
  const k = Math.min(1, n.age / WEB.SET_TIME);
  const side = n.x0 <= -WALL + 0.01 ? -1 : 1;
  const from = side * WALL;
  const free = side < 0 ? n.x1 : n.x0;
  const to = from + (free - from) * k;
  const hum = Math.sin(t * 34) * 0.05 * Math.max(0, 1 - n.age * 1.4);
  const span = Math.abs(to - from);
  const at = (u: number, l: number): [number, number] => [from + (to - from) * u, n.y + l * 0.3 * (1 - u * 0.4) - Math.sin(u * Math.PI) * 0.18 + hum * Math.sin(u * 9)];
  s.glowLine(from, n.y, to, n.y, 0.7, 0.7, RED, 0.07 * k);
  for (const l of [-1, 0, 1]) {
    let [px, py] = at(0, l);
    for (let i = 1; i <= 8; i++) {
      const [x, y] = at(i / 8, l);
      s.line(px, py, x, y, 0.05, 0.05, BONE, 0.95, 0.12);
      px = x;
      py = y;
    }
  }
  const c = Math.round(span / 0.72);
  for (let i = 0; i < c; i++) {
    const u = (i + 0.6) / Math.max(1, c);
    const [x, y] = at(u, ((i * 2) % 3) - 1);
    const a = quirk(n.id, i) * 3.14;
    for (const o of [0, 1.5708, 3.1416, 4.7124]) {
      const l = 0.4 * k;
      s.line(x, y, x + Math.cos(a + o) * l, y + Math.sin(a + o) * l, 0.055, 0.008, RED, 1, 0.35);
    }
    s.glow(x, y, 0.42, RED, 0.38 * k);
  }
  // The free end is tied off up and down the shaft: the gap has an edge.
  if (k >= 1) {
    s.line(free, n.y, free + side * 0.5, n.y + 7, 0.04, 0.02, BONE, 0.8, 0.1, 0);
    s.line(free, n.y, free + side * 0.5, n.y - 5, 0.04, 0.02, BONE, 0.7, 0.1, 0);
    s.ball(free, n.y, 0.16, BONE, 0.6, 0.4);
  }
}
