import { clamp, clamp01, damp, distance, ease, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Larva } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { PALE } from "../palette.ts";
import type { Pose } from "./anatomy.ts";
import { radiusAt } from "./anatomy.ts";
import type { Mind } from "./mind.ts";

const EYE: Rgb = [0.012, 0.01, 0.016];
const JAW: Rgb = [0.075, 0.045, 0.04];
/** The colour hers are. */
const HERS: Rgb = [0.72, 0.78, 0.74];
const BLUSH: Rgb = [0.9, 0.46, 0.34];
/** Along the gaze, across it, how big, and how far gone you are when it opens. */
const MORE_EYES = [[0.27, 0.1, 0.05, 0.6], [0.02, 0.3, 0.035, 0.75], [0.3, 0.27, 0.03, 0.88]] as const;
/** How far round the head from the middle of the face each eye is. */
const APART = 0.45;
/** As far as it can turn its head on its neck. */
const TWIST = 0.42;
const TURN = 0.48;

export class Face {
  /** Which way the head points: along the neck, turned toward whatever it is looking at. */
  readonly crown: Point = { x: 0, y: 1 };
  /** How far round the head its face has gone after that, in radians. */
  turn = 0;
  /** And how far down it: 1 is a good deep nod. */
  bow = 0;
  /** How far down it is looking, over its own cheeks. */
  down = 0;

  /** `held` is how little say it has in the matter, 0 to 1: rolled up, its head goes where its neck goes. */
  update(pose: Pose, gaze: Point, held: number, dt: number): void {
    const h = pose.segments[0] as Point;
    const n = pose.segments[1] as Point;
    const neck = Math.atan2(h.y - n.y, h.x - n.x);
    let turn = Math.atan2(gaze.y, gaze.x) - neck;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    const nod = clamp(turn, -TWIST, TWIST) * (1 - held);
    const { crown } = this;
    const k = lerp(damp(20, dt), 1, held);
    const x = crown.x + (Math.cos(neck + nod) - crown.x) * k;
    const y = crown.y + (Math.sin(neck + nod) - crown.y) * k;
    const d = distance(x, y);
    crown.x = d < 0.05 ? Math.cos(neck + nod) : x / d;
    crown.y = d < 0.05 ? Math.sin(neck + nod) : y / d;
    // It follows the look round, and the body a little: but it wants you to see its face.
    const round = clamp(-Math.sin(turn) * 0.62 + pose.roll * 0.16, -TURN, TURN);
    this.down += (Math.max(0, -Math.cos(turn)) - this.down) * damp(14, dt);
    this.turn += (round - this.turn) * damp(14, dt);
  }

  /** What its jaws are doing: out for a bite or not, and how wide. */
  jaws({ state }: Larva, t: number): { keen: boolean; gape: number } {
    const bite = state === "bite";
    const keen = bite || state === "fling" || state === "hauled";
    return { keen, gape: bite ? 0.07 + 0.07 * Math.sin(t * 26) : keen ? 0.17 : 0.02 };
  }

  /** Small and dark, and mostly under the head. Open when there is something to bite. */
  drawJaws(s: ShapeBatch, pose: Pose, l: Larva, t: number): void {
    if (pose.instar < 1) return;
    const { x: fx, y: fy } = this.crown;
    const h = pose.segments[0] as Point;
    const { keen, gape } = this.jaws(l, t);
    const r = radiusAt(pose, 0) * 0.84 + (keen ? 0.1 : -0.1);
    for (const o of ENDS) {
      const ax = h.x + fx * r + fy * o * 0.17;
      const ay = h.y + fy * r - fx * o * 0.17;
      const bx = h.x + fx * (r + 0.15) + fy * o * (0.13 + gape);
      const by = h.y + fy * (r + 0.15) - fx * o * (0.13 + gape);
      const cx = h.x + fx * (r + 0.25) + fy * o * gape * 0.6;
      const cy = h.y + fy * (r + 0.25) - fx * o * gape * 0.6;
      s.limb(ax, ay, bx, by, 0.09, 0.066, JAW, 0.9, 0.9);
      s.limb(bx, by, cx, cy, 0.066, 0.016, JAW, 0.9, 0.9);
    }
  }

  draw(s: ShapeBatch, pose: Pose, mind: Mind, moulting: number): void {
    const { turn } = this;
    const { x: fx, y: fy } = this.crown;
    const h = pose.segments[0] as Point;
    const old = pose.dark;
    const R = radiusAt(pose, 0);
    const size = (pose.instar === 0 ? 0.118 : 0.106) * (1 + 0.16 * moulting);
    const open = mind.open * (1 - mind.blink);
    const ink: Rgb = old > 0 ? mix3(EYE, HERS, ease((old - 0.45) * 3)) : EYE;
    const up = R * (0.17 - 0.38 * this.bow - 0.26 * this.down);
    for (const o of ENDS) {
      const a = o * APART + turn;
      const out = Math.sin(a) * R * 0.94;
      const narrow = 0.55 + 0.45 * Math.cos(a);
      const x = h.x + fx * up + fy * out;
      const y = h.y + fy * up - fx * out;
      if (pose.instar === 0 && old === 0) {
        const c = Math.sin(o * 0.86 + turn) * R * 0.86;
        s.ball(h.x - fx * 0.05 + fy * c, h.y - fy * 0.05 - fx * c, 0.075, BLUSH, 0, 0, 0.05, 0.42);
      }
      if (mind.joy > 0.5) drawShut(s, x, y, fx, fy, size * narrow, 1);
      else if (mind.wince > 0.5) drawScrewed(s, x, y, fx, fy, size * narrow, o);
      else if (open < 0.16) drawShut(s, x, y, fx, fy, size * narrow, -0.45);
      else drawOpen(s, x, y, fx, fy, size, narrow, open, o * mind.brow, ink, old);
      // And then there are more of them.
      if (old > 0) for (const [along, across, r, at] of MORE_EYES) {
        const k = ease((old - at) * 9);
        if (k > 0) s.ball(h.x + fx * along + fy * o * across, h.y + fy * along - fx * o * across, r * k, HERS, 0, 0, 0.6);
      }
    }
  }

  /** How far the puppet's head is tipped: down over its own cheeks, or a little up, toward her. */
  get tip(): number {
    return 0.42 * this.down + 0.55 * this.bow - 0.1;
  }

  /** Over the puppet's own face, once it has gone over to her: her light in its eyes, and more of them. */
  drawHers(s: ShapeBatch, pose: Pose, big: number): void {
    const { x: fx, y: fy } = this.crown;
    const h = pose.segments[0] as Point;
    const R = radiusAt(pose, 0) * big;
    const lit = ease((pose.dark - 0.45) * 3);
    const up = -Math.sin(this.tip) * R;
    for (const o of ENDS) {
      const out = Math.sin(o * APART + this.turn) * R * 0.94;
      if (lit > 0) s.ball(h.x + fx * up + fy * out, h.y + fy * up - fx * out, 0.1 * big, HERS, 0, 0, 0.6 * lit, lit);
      for (const [along, across, r, at] of MORE_EYES) {
        const k = ease((pose.dark - at) * 9);
        if (k > 0) s.ball(h.x + fx * (along * big + up) + fy * o * across * big, h.y + fy * (along * big + up) - fx * o * across * big, r * k, HERS, 0, 0, 0.6);
      }
    }
  }
}

const ENDS = [-1, 1] as const;

/** Round when it is wide awake, and a slot, slanted by the brow, when it is not. */
function drawOpen(s: ShapeBatch, x: number, y: number, fx: number, fy: number, size: number, narrow: number, open: number, slant: number, ink: Rgb, old: number): void {
  const tall = size * clamp(open, 0.3, 1.22);
  const wide = size * narrow * clamp01(1.1 - open) * 0.8;
  const c = Math.cos(slant * 0.55);
  const n = Math.sin(slant * 0.55);
  // Along the slot: across the face, dipping toward the nose when it is cross.
  const ux = (fy * c + fx * n) * wide;
  const uy = (-fx * c + fy * n) * wide;
  s.limb(x - ux, y - uy, x + ux, y + uy, tall, tall, ink, 0.2, 0.9, ease((old - 0.45) * 3) * 0.6);
  // One small light in it, or nobody would be there.
  if (open > 0.4 && old < 0.4) s.ball(x - 0.3 * size, y + 0.36 * tall, 0.27 * tall, PALE, 0, 0, 0.7);
}

/** An arch: up for joy, down for sleep. */
function drawShut(s: ShapeBatch, x: number, y: number, fx: number, fy: number, size: number, arch: number): void {
  const w = size * 0.95;
  const h = size * 0.5 * arch;
  let px = 0;
  let py = 0;
  for (let i = 0; i <= 4; i++) {
    const across = (i / 2 - 1) * w;
    const up = (1 - 2 * (i / 2 - 1) ** 2) * h;
    const nx = x + fy * across + fx * up;
    const ny = y - fx * across + fy * up;
    if (i > 0) s.line(px, py, nx, ny, 0.03, 0.03, EYE, 1);
    px = nx;
    py = ny;
  }
}

/** Tight: two arrows pointing at the nose. */
function drawScrewed(s: ShapeBatch, x: number, y: number, fx: number, fy: number, size: number, o: number): void {
  const w = size * 0.75 * o;
  const h = size * 0.62;
  for (const e of ENDS) s.line(x + fy * w + fx * h * e, y - fx * w + fy * h * e, x - fy * w * 0.7, y + fx * w * 0.7, 0.03, 0.03, EYE, 1);
}
