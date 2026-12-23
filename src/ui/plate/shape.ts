/** The outline of the lift's plate: a clock case with the dial in its arch, or lying on its side. */
import { clamp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";

export interface PlateShape {
  /** On its side, for a window with no height to spare. */
  wide: boolean;
  /** In pixels: the whole of it, and how broad its brass rim is. */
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

/** The most of it a window has room for. */
export function shapeFor(width: number, height: number): PlateShape {
  if (height < 620 && width > height * 1.25) {
    const w = Math.min(780, width - 24);
    const h = Math.min(460, height - 20);
    const r = clamp(h * 0.34, 84, 112);
    const side = r * 2 + 62;
    return { wide: true, w, h, rim: 11, cx: side / 2 + 3, cy: r + 28, r, shoulder: 0, hole: { x: side + 14, y: 27 } };
  }
  const w = Math.min(424, width - 16);
  const h = Math.min(744, height - 22);
  const r = clamp(h * 0.172, 78, 126);
  const shoulder = r * 0.74;
  return { wide: false, w, h, rim: 13, cx: w / 2, cy: r, r, shoulder, hole: { x: 33, y: shoulder + 33 } };
}

/** The edge of it, brought in by `d`, as an SVG path. The corners are bitten out, as on a nameplate. */
export function outline({ wide, w, h, cx, r, shoulder }: PlateShape, d: number): string {
  const q = NOTCH + d;
  const k = Math.sqrt(q * q - d * d);
  const bite = (x: number, y: number): string => `A${q} ${q} 0 0 0 ${x} ${y}`;
  const top = shoulder + d;
  const R = r - d;
  const neck = Math.sqrt(Math.max(0, R * R - (r - top) ** 2));
  const arch = wide ? "" : `L${cx - neck} ${top}A${R} ${R} 0 0 1 ${cx + neck} ${top}`;
  return `M${d} ${shoulder + k}${bite(k, top)}${arch}L${w - k} ${top}${bite(w - d, shoulder + k)}L${w - d} ${h - k}${bite(w - k, h - d)}L${k} ${h - d}${bite(d, h - k)}Z`;
}

/** Where it is screwed to nothing any more. */
export const screwsOf = ({ w, h, rim, shoulder }: PlateShape): readonly Point[] => {
  const o = rim + 12;
  return [{ x: o, y: shoulder + o }, { x: w - o, y: shoulder + o }, { x: o, y: h - o }, { x: w - o, y: h - o }];
};
