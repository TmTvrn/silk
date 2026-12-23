/** A sheet the size of a handkerchief. It is silk, of course; it is all silk. */
import { distance } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE } from "../palette.ts";

const SHEET: Rgb = [BONE[0] * 0.46, BONE[1] * 0.5, BONE[2] * 0.58];
const DEEP: Rgb = [SHEET[0] * 0.5, SHEET[1] * 0.5, SHEET[2] * 0.54];
const HEM: Rgb = [BONE[0] * 0.72, BONE[1] * 0.75, BONE[2] * 0.8];
const FOLDS = 9;

/** Hung between two feet, and let down as far as `there`, 0 to 1. The nearer they come together the deeper it folds. */
export function drawCloth(s: ShapeBatch, a: Point, b: Point, there: number, t: number): void {
  if (there <= 0.02) return;
  const wide = distance(b.x - a.x, b.y - a.y);
  const slack = Math.max(0, 1 - wide / 5.4);
  const drop = (2.7 - slack * 1.2) * there;
  const r = (wide / FOLDS) * 0.6 + 0.05;
  const top = (u: number): [number, number] => [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * (0.12 + slack * 0.5)];
  const stir = (u: number): number => Math.sin(t * 2.1 + u * 6) * 0.06 + (u - 0.5) * slack * 0.4;
  // Every other fold lies behind.
  for (const back of [1, 0]) {
    for (let i = back; i < FOLDS; i += 2) {
      const u = (i + 0.5) / FOLDS;
      const [x, y] = top(u);
      s.tube(x, y - r * 0.8 * there, x + stir(u), y - drop + r * 0.8 * there, r, r * 1.05, back ? DEEP : SHEET, 0.18, 0);
    }
  }
  const n = FOLDS;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = top(i / n);
    const [bx, by] = top((i + 1) / n);
    const wave = 0.05 * (i % 2 ? 1 : -1);
    s.line(ax, ay, bx, by, 0.035, 0.035, HEM, 0.9);
    s.line(ax + stir(i / n), ay - drop - wave, bx + stir((i + 1) / n), by - drop + wave, 0.045, 0.045, HEM, 0.9);
  }
}
