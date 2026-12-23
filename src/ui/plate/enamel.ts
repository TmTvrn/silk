/** The dark face of the plate, with a web in its corners and a vine along its foot. */
import { vary } from "../../shared/math.ts";
import type { Brush, Pt } from "./brushes.ts";
import { blend, blot, curve, line, stroke } from "./brushes.ts";
import type { PlateShape } from "./shape.ts";
import { outline } from "./shape.ts";

const INLAY = "#b7a684";
const SILK = "#d9d3c4";
/** The inlay, where it has gone dull. */
const DULL = "#7a6f5a";

/** `inner` is where the brass gives way to it. */
export function paintEnamel(c: Brush, shape: PlateShape, inner: Path2D, scale: number): void {
  const { w, h, cx, cy, r, rim } = shape;
  c.fillStyle = blend(c, [0, 0], [0, h], [[0, "#1a2429"], [0.36, "#11181d"], [1, "#0a0e12"]]);
  c.fillRect(0, 0, w, h);
  // There is a lamp behind the dial.
  blot(c, cx, cy, r * 1.9, "#c9a87434");
  // Fired by hand: specks in it, and one long soft reflection.
  for (let i = 0; i < (w * h) / 520; i++) {
    c.fillStyle = vary(i, 11) < 0.5 ? "#ffffff0b" : "#0000002e";
    const size = 0.6 + vary(i, 14) * 1.1;
    c.fillRect(vary(i, 12) * w, vary(i, 13) * h, size, size);
  }
  c.fillStyle = blend(c, [0, h * 0.1], [w * 0.8, h * 0.72], [
    [0.2, "#dfeaf000"], [0.38, "#dfeaf008"], [0.46, "#dfeaf00e"], [0.5, "#dfeaf005"], [0.55, "#dfeaf008"], [0.7, "#dfeaf000"]
  ]);
  c.fillRect(0, 0, w, h);

  corners(c, shape);
  mended(c, shape);
  if (shape.lying) line(c, [shape.hole.x - 14, 23], [shape.hole.x - 14, h - 28], 0.9, blend(c, [0, 23], [0, h - 28], [[0, `${INLAY}60`], [1, `${INLAY}10`]]));
  else vine(c, w / 2, h - rim - 21);
  c.globalAlpha = 0.42;
  stroke(c, new Path2D(outline(shape, rim + 6.5)), 0.9, INLAY);
  c.globalAlpha = 1;

  // It lies lower than the brass, which throws a shadow on it.
  c.save();
  c.shadowColor = "#000";
  c.shadowBlur = 15 * scale;
  c.shadowOffsetY = 5 * scale;
  for (let i = 0; i < 2; i++) stroke(c, inner, 5, "#050403");
  c.restore();
}

/** Somebody has been busy in the corners. */
function corners(c: Brush, { w, h, rim, shoulder, lying, hole }: PlateShape): void {
  const at = rim + 2;
  if (lying) web(c, w - at, h - at, -1, -1, 74, 0.2);
  else {
    web(c, at, shoulder + at, 1, 1, hole.x + 34, 0.3);
    web(c, w - at, shoulder + at, -1, 1, 46, 0.2);
  }
}
function web(c: Brush, x: number, y: number, dx: number, dy: number, size: number, alpha: number): void {
  const spokes = 6;
  const spoke = (i: number, k: number): Pt => {
    const a = (i / (spokes - 1)) * (Math.PI / 2);
    const reach = size * (0.82 + 0.3 * vary(i + x, 21)) * k;
    return [x + dx * Math.cos(a) * reach, y + dy * Math.sin(a) * reach];
  };
  c.globalAlpha = alpha;
  for (let i = 0; i < spokes; i++) line(c, [x, y], spoke(i, 1), 0.6, SILK);
  for (let ring = 1; ring <= 6; ring++) {
    for (let i = 0; i < spokes - 1; i++) {
      const [a, b] = [spoke(i, (ring / 6.6) ** 0.86), spoke(i + 1, (ring / 6.6) ** 0.86)];
      // Each length hangs in a little toward the corner.
      const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      c.beginPath();
      c.moveTo(...a);
      c.quadraticCurveTo(mx + (x - mx) * 0.13, my + (y - my) * 0.13, ...b);
      c.lineWidth = 0.5;
      c.strokeStyle = SILK;
      c.stroke();
    }
  }
  c.globalAlpha = 1;
}

/** It cracked once. She could not leave it like that. */
function mended(c: Brush, { h, rim, lying }: PlateShape): void {
  const y = lying ? h * 0.6 : h - rim - 74;
  const crack = ([[0, 0], [9, 5], [15, 2], [25, 11], [32, 12], [42, 23], [47, 24]] as const).map(([a, b]): Pt => [rim + a, y + b]);
  curve(c, crack.map(([a, b]) => [a, b + 1.2]), 1.4, 0.5, "#c3ced26e");
  curve(c, crack, 2.4, 0.6, "#000000");
  c.globalAlpha = 0.85;
  for (let i = 0; i < 6; i++) {
    const [a, b] = [crack[i] as Pt, crack[i + 1] as Pt];
    const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const lean = 0.6 - vary(i, 31) * 1.1;
    const half = 5 - i * 0.5;
    line(c, [mx - half * lean * 0.6, my - half], [mx + half * lean * 0.6, my + half], 0.9, SILK);
  }
  c.globalAlpha = 1;
}

/** A mulberry branch, with somebody asleep in the middle of it. */
function vine(c: Brush, cx: number, y: number): void {
  for (const s of [-1, 1]) {
    const x = (d: number): number => cx + s * d;
    const out = (turn: number): number => s * turn + (s < 0 ? Math.PI : 0);
    curve(c, [[x(11), y], [x(34), y + 4], [x(62), y - 4], [x(92), y + 2], [x(118), y - 3], [x(134), y + 1]], 1.5, 0.5, DULL);
    curve(c, [[x(46), y + 1], [x(56), y - 9], [x(70), y - 10], [x(72), y - 4]], 1, 0.4, DULL);
    curve(c, [[x(84), y], [x(96), y + 9], [x(108), y + 7], [x(107), y + 2]], 0.9, 0.4, DULL);
    leaf(c, x(72), y - 5, out(0.5), 9);
    leaf(c, x(30), y + 3, out(-0.6), 8);
    leaf(c, x(136), y + 1, out(0), 10);
  }
  c.beginPath();
  c.ellipse(cx, y, 4.6, 8, 0, 0, Math.PI * 2);
  c.fillStyle = "#11171b";
  c.fill();
  c.lineWidth = 0.9;
  c.strokeStyle = DULL;
  c.stroke();
  for (const o of [-4, -0.5, 3]) line(c, [cx - 4.2, y + o + 1.4], [cx + 4.2, y + o - 1.2], 0.7, DULL);
}
function leaf(c: Brush, x: number, y: number, angle: number, size: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(size * 0.4, -size * 0.52, size, 0);
  c.quadraticCurveTo(size * 0.4, size * 0.52, 0, 0);
  c.fillStyle = "#3a362d";
  c.fill();
  c.lineWidth = 0.8;
  c.strokeStyle = DULL;
  c.stroke();
  line(c, [0, 0], [size * 0.8, 0], 0.5, DULL);
  c.restore();
}
