/** The outline of the lift's plate: a clock case with the dial in its arch, or lying on its side. */
import { clamp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { low, rem, wide } from "../window.ts";

export interface PlateShape {
  /** On its side, for a window with no height to spare. */
  lying: boolean;
  /** How many pixels there are to one of the plate's own. Everything below is in its own. */
  k: number;
  /** The whole of it, and how broad its brass rim is. */
  w: number;
  h: number;
  rim: number;
  /** The dial: its middle, and how far out the rim is. */
  cx: number;
  cy: number;
  r: number;
  /** Where the shoulders are, either side of the arch. */
  shoulder: number;
  /** The hole that her thread comes out of. */
  hole: Point;
}

const NOTCH = 13;

/** Less than this, and it will not stand up with all of a page written on it. */
const STANDS = 760;

/** The most of it a window has room for, in a window this many pixels across and down. */
export function shapeFor(across: number, down: number): PlateShape {
  // It grows with the page. Where only the letters are large, they need the room and the brass does not.
  const k = clamp(rem(1) / 16, 1, Math.max(1, Math.min(across / 440, down / STANDS)));
  const [width, height] = [across / k, down / k];
  if ((wide() || low()) && height < STANDS && width >= 480) {
    const w = Math.min(820, width - 24);
    const h = Math.min(580, height - 20);
    const r = clamp(Math.min(h * 0.32, w * 0.16), 78, 126);
    const side = r * 2 + 62;
    return { lying: true, k, w, h, rim: 11, cx: side / 2 + 3, cy: Math.max(r + 28, h * 0.42), r, shoulder: 0, hole: { x: side + 14, y: 27 } };
  }
  const w = Math.min(440, width - 16);
  const h = Math.min(824, height - 16);
  const r = clamp(h * 0.16, 78, 126);
  const shoulder = r * 0.74;
  return { lying: false, k, w, h, rim: 13, cx: w / 2, cy: r, r, shoulder, hole: { x: 33, y: shoulder + 33 } };
}

/** The edge of it, brought in by `d`, as an SVG path. The corners are bitten out, as on a nameplate. */
export function outline({ lying, w, h, cx, r, shoulder }: PlateShape, d: number): string {
  const q = NOTCH + d;
  const k = Math.sqrt(q * q - d * d);
  const bite = (x: number, y: number): string => `A${q} ${q} 0 0 0 ${x} ${y}`;
  const top = shoulder + d;
  const R = r - d;
  const neck = Math.sqrt(Math.max(0, R * R - (r - top) ** 2));
  const arch = lying ? "" : `L${cx - neck} ${top}A${R} ${R} 0 0 1 ${cx + neck} ${top}`;
  return `M${d} ${shoulder + k}${bite(k, top)}${arch}L${w - k} ${top}${bite(w - d, shoulder + k)}L${w - d} ${h - k}${bite(w - k, h - d)}L${k} ${h - d}${bite(d, h - k)}Z`;
}

/** Where it is screwed to nothing any more. */
export const screwsOf = ({ w, h, rim, shoulder }: PlateShape): readonly Point[] => {
  const o = rim + 12;
  return [{ x: o, y: shoulder + o }, { x: w - o, y: shoulder + o }, { x: o, y: h - o }, { x: w - o, y: h - o }];
};
