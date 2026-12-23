/** A sheet the size of a handkerchief. It is silk, of course; it is all silk. */
import { distance } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE } from "../palette.ts";

/** The drawing of it, in shaders/shell.ts. */
const LINEN = 8;

/** Hung between two feet, and let down as far as `there`, 0 to 1. The nearer they come together the deeper it folds. */
export function drawCloth(s: ShapeBatch, a: Point, b: Point, there: number, t: number): void {
  if (there <= 0.02) return;
  const slack = Math.max(0, 1 - distance(b.x - a.x, b.y - a.y) / 5.4);
  const drop = (2.7 - slack * 1.2) * there;
  s.carved(LINEN, a.x, a.y, b.x, b.y, 0.4, 0.4, BONE, drop, drop + slack * 0.5, t, slack);
}
