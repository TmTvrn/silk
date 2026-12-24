/**
 * The painted plate, cut to the window's shape. The corners, the arch and the
 * lettering keep their own proportions; only the plain stretches between them give.
 */
import type { PlateShape } from "./shape.ts";

/** A painting is `w` by `h` of the plate's own pixels, with its dial's rim `r` out and `side` given to the dial. */
const UPRIGHT = { w: 440, h: 824, r: 126, shoulder: 126 * 0.74 };
const LYING = { w: 820, h: 460, side: 314 };
/** How far from the hub the lamps are painted, and the part of the enamel the dial's own picture covers. */
const LAMPS = 80.8;
const DIAL = { left: -104, top: -114, width: 208, height: 128 };
/** Past this, a stretched part looks stretched, and the plate that is drawn by code does better. */
const [LEAST, MOST] = [0.66, 1.5];

type Cuts = readonly (readonly [from: number, to: number])[];

function cuts({ lying, w, h, cx, r, shoulder, hole }: PlateShape): [Cuts, Cuts] {
  if (lying) {
    const side = hole.x - 14;
    return [
      [[0, 0], [70, 70], [LYING.side - 20, side - 20], [LYING.side + 30, side + 30], [LYING.w - 90, w - 90], [LYING.w, w]],
      [[0, 0], [60, 60], [LYING.h - 100, h - 100], [LYING.h, h]]
    ];
  }
  const mid = UPRIGHT.w / 2;
  return [
    [[0, 0], [60, 60], [mid - UPRIGHT.r, cx - r], [mid + UPRIGHT.r, cx + r], [UPRIGHT.w - 60, w - 60], [UPRIGHT.w, w]],
    [[0, 0], [UPRIGHT.shoulder, shoulder], [UPRIGHT.shoulder + 80, shoulder + 80], [UPRIGHT.h - 90, h - 90], [UPRIGHT.h, h]]
  ];
}

const bends = (at: Cuts): boolean => at.every(([from, to], i) => {
  if (i === 0) return true;
  const [f0, t0] = at[i - 1] as readonly [number, number];
  const k = (to - t0) / (from - f0);
  return k >= LEAST && k <= MOST;
});

/** Whether the painting can be made this shape. */
export const suits = (shape: PlateShape): boolean => cuts(shape).every(bends);

/** `scale` is device pixels to one of the plate's own. */
export function paintPainted(canvas: HTMLCanvasElement, shape: PlateShape, scale: number, base: HTMLImageElement, dial: HTMLImageElement): void {
  canvas.width = Math.round(shape.w * scale);
  canvas.height = Math.round(shape.h * scale);
  const c = canvas.getContext("2d");
  if (!c) return;
  c.imageSmoothingQuality = "high";
  const painted = shape.lying ? LYING : UPRIGHT;
  const [fx, fy] = [base.naturalWidth / painted.w, base.naturalHeight / painted.h];
  const [kx, ky] = [canvas.width / shape.w, canvas.height / shape.h];
  const [xs, ys] = cuts(shape);
  for (let j = 1; j < ys.length; j++) {
    const [[v0, y0], [v1, y1]] = [ys[j - 1] as readonly [number, number], ys[j] as readonly [number, number]];
    for (let i = 1; i < xs.length; i++) {
      const [[u0, x0], [u1, x1]] = [xs[i - 1] as readonly [number, number], xs[i] as readonly [number, number]];
      // Whole device pixels, so that no seam shows between one piece and the next.
      const [left, top] = [Math.round(x0 * kx), Math.round(y0 * ky)];
      c.drawImage(base, u0 * fx, v0 * fy, (u1 - u0) * fx, (v1 - v0) * fy, left, top, Math.round(x1 * kx) - left, Math.round(y1 * ky) - top);
    }
  }
  // The dial goes exactly where the live parts of it will be.
  const s = (shape.r - shape.rim - 32) / LAMPS;
  c.drawImage(dial, (shape.cx + DIAL.left * s) * kx, (shape.cy + DIAL.top * s) * ky, DIAL.width * s * kx, DIAL.height * s * ky);
}
