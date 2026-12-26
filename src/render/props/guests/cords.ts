/** What somebody hung from goes a little after they do, below: a cord that vanished with them would be seen to, and one that stayed would be taken for silk. */
import { clamp01 } from "../../../shared/math.ts";
import type { Guest } from "../../../sim/types.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { View } from "../view.ts";
import type { GuestMind } from "./mind.ts";

const THREAD: Rgb = [0.42, 0.33, 0.25];
const CRIMSON: Rgb = [0.2, 0.025, 0.035];
/** From them to the ceiling, which nobody has ever seen, and how far below they are when there is no more to see of it. */
const LONG = 60;
const FADES = 9;

/** For those out of the picture below. A line is all that is left of them, so there is no need to stand the whole puppet up for it. */
export function drawCord(s: ShapeBatch, g: Guest, m: GuestMind, view: View): void {
  const seen = 1 - clamp01((view.low - 3 - g.y) / FADES);
  if (seen <= 0) return;
  if (g.kind === "sleeper" && !g.awake) {
    const lean = -0.06 * Math.sin(m.clock * 0.8);
    s.line(g.x, g.y + 1.5, g.x + lean * LONG, g.y + 1.5 + LONG, 0.03, 0.03, THREAD, seen, 0, seen);
  } else if (g.kind === "bellhop" && g.mood === "waits") s.line(g.x + 1, g.y, g.x + 1, g.y + LONG, 0.04, 0.04, CRIMSON, seen, 0, seen);
}
