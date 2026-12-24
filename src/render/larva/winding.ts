/** Your own line, wound round your own middle: a turn for every turn you have taken. */
import { clamp, clamp01, ease, lerp, vary } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Rgb } from "../engine/colour.ts";
import { BONE } from "../palette.ts";
import type { Pose } from "./anatomy.ts";
import type { Roll } from "./roll.ts";

/** More than this and they lie on top of each other. */
const MOST = 9;
/** Pieces to the half of a turn you can see. */
const PIECES = 9;
const THICK = 0.062;
const UNDER: Rgb = [0.2, 0.15, 0.11];

/** `solid` is how far each bead reaches. */
export function drawWinding(s: ShapeBatch, pose: Pose, roll: Roll, solid: (i: number) => number): void {
  const { turns, tight } = roll;
  if (turns < 0.02) return;
  const curled = ease(tight);
  // One lies across you for every half turn: that is when you hear it.
  const halves = turns * 2;
  const last = Math.ceil(halves);
  for (let j = Math.max(0, last - MOST); j < last; j++) drawTurn(s, pose, roll, solid, j, ease(clamp01(halves - j)), curled);
  if (curled > 0.6) drawComing(s, roll, turns % 1, clamp01((curled - 0.6) / 0.3));
}

/** One that is on: over the back of the ball, and under the chin of it. Uncurled, it is a belt. */
function drawTurn(s: ShapeBatch, pose: Pose, roll: Roll, solid: (i: number) => number, j: number, there: number, curled: number): void {
  if (there <= 0) return;
  const at = 2.6 + ((j * 0.62) % 2.9);
  const i = Math.floor(at);
  const a = pose.segments[i] as Point;
  const b = pose.segments[i + 1] as Point;
  const u = at - i;
  const [cx, cy] = [lerp(a.x, b.x, u), lerp(a.y, b.y, u)];
  const [nx, ny] = [pose.across[i * 2] as number, pose.across[i * 2 + 1] as number];
  const r = lerp(solid(i), solid(i + 1), u) * 1.04;
  const sag = (0.2 + 0.25 * vary(j, 1)) * (j % 2 ? 1 : -1);

  // It crosses in front on the side away from the face.
  const turn = roll.head + Math.PI / 2 + (vary(j, 2) - 0.5) * 1.3;
  const [c, d] = [Math.cos(turn), Math.sin(turn)];
  const wide = roll.spool * (1.02 - 0.05 * (j % 3));
  const deep = wide * (0.28 + 0.62 * vary(j, 3));
  let px = 0;
  let py = 0;
  for (let k = 0; k <= PIECES * 2; k++) {
    const q = (k / (PIECES * 2)) * Math.PI;
    const [cos, sin] = [Math.cos(q), Math.sin(q)];
    const x = lerp(cx + nx * cos * r - ny * -sin * sag * r, roll.at.x + c * cos * wide - d * sin * deep, curled);
    const y = lerp(cy + ny * cos * r + nx * -sin * sag * r, roll.at.y + d * cos * wide + c * sin * deep, curled);
    if (k > 0) lay(s, px, py, x, y, THICK * (0.7 + 0.3 * sin), there, j + k * 0.1);
    [px, py] = [x, y];
  }
}

/** The one that is coming on: from where the line meets it, back round the way it has gone. */
function drawComing(s: ShapeBatch, roll: Roll, part: number, curled: number): void {
  const from = Math.atan2(roll.tangent.y - roll.at.y, roll.tangent.x - roll.at.x);
  const pieces = Math.max(2, Math.ceil(part * 18));
  let [px, py] = [roll.tangent.x, roll.tangent.y];
  for (let k = 1; k <= pieces; k++) {
    const q = from - roll.way * part * Math.PI * 2 * (k / pieces);
    const x = roll.at.x + Math.cos(q) * roll.spool;
    const y = roll.at.y + Math.sin(q) * roll.spool;
    lay(s, px, py, x, y, THICK, curled, k * 0.2);
    [px, py] = [x, y];
  }
}

function lay(s: ShapeBatch, ax: number, ay: number, bx: number, by: number, r: number, a: number, along: number): void {
  // No further out than the wall you are on.
  const edge = ARENA.HALF_WIDTH - r;
  [ax, bx] = [clamp(ax, -edge, edge), clamp(bx, -edge, edge)];
  s.line(ax + 0.02, ay - 0.045, bx + 0.02, by - 0.045, r * 1.45, r * 1.45, UNDER, a * 0.7);
  s.cord(ax, ay, bx, by, r, r, BONE, a, 0.12, along, 4.6, 0.6);
}
