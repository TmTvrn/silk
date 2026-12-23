import { distance, ease } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Larva } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Pose } from "./anatomy.ts";
import { radiusAt, shedding } from "./anatomy.ts";

const EYE: Rgb = [0.012, 0.01, 0.016];
const JAW: Rgb = [0.05, 0.034, 0.036];
/** The colour hers are. */
const HERS: Rgb = [0.72, 0.78, 0.74];
/** Along the gaze, across it, how big, and how far gone you are when it opens. */
const MORE_EYES = [[0.27, 0.1, 0.05, 0.6], [0.02, 0.3, 0.035, 0.75], [0.3, 0.27, 0.03, 0.88]] as const;

export function drawFace(s: ShapeBatch, pose: Pose, sim: Sim, t: number): void {
  const [fx, fy] = gazeOf(pose, sim);
  if (pose.instar >= 1) drawJaws(s, pose, sim.larva, fx, fy, t);
  drawEyes(s, pose, sim.larva, fx, fy, t);
}

/** Looks along the line, at her; or where it is going, if it is going anywhere. */
function gazeOf(pose: Pose, sim: Sim): [number, number] {
  const l = sim.larva;
  const m = sim.act === "finale" || sim.act === "won" ? sim.weaver : sim.mouth;
  const h = pose.segments[0] as Point;
  let fx = m.x - h.x;
  let fy = m.y - h.y;
  if (l.state === "soar" || l.state === "zip") {
    fx = l.vx;
    fy = l.vy;
  }
  const fd = distance(fx, fy) || 1;
  const g = pose.glance;
  fx = fx / fd + g * 0.6;
  fy = fy / fd - Math.abs(g) * 0.1;
  const f2 = distance(fx, fy) || 1;
  return [fx / f2, fy / f2];
}

/** Small and dark. Open a little when there is something to bite. */
function drawJaws(s: ShapeBatch, pose: Pose, l: Larva, fx: number, fy: number, t: number): void {
  const h = pose.segments[0] as Point;
  const gape = l.state === "bite" ? 0.05 + 0.05 * Math.sin(t * 26) : l.state === "fling" ? 0.16 : 0.08;
  const r = radiusAt(pose, 0) * 0.86;
  for (const o of [-1, 1]) {
    const ax = h.x + fx * r - fy * o * 0.15;
    const ay = h.y + fy * r + fx * o * 0.15;
    const bx = h.x + fx * (r + 0.13) - fy * o * (0.1 + gape);
    const by = h.y + fy * (r + 0.13) + fx * o * (0.1 + gape);
    const cx = h.x + fx * (r + 0.25) - fy * o * gape * 0.5;
    const cy = h.y + fy * (r + 0.25) + fx * o * gape * 0.5;
    s.limb(ax, ay, bx, by, 0.075, 0.06, JAW, 0.8, 0.8);
    s.limb(bx, by, cx, cy, 0.06, 0.016, JAW, 0.8, 0.8);
  }
}

function drawEyes(s: ShapeBatch, pose: Pose, l: Larva, fx: number, fy: number, t: number): void {
  const h = pose.segments[0] as Point;
  const shed = shedding(l);
  const old = pose.dark;
  const joy = l.state === "soar" && l.power > 0.4;
  const tight = l.state === "bite" || (l.slime > 0 && pose.squash > 0.2) || (l.state === "cling" && l.overfill > 0.12) || (l.moult > 0 && shed < 0.62 && shed > 0.12);
  const blink = Math.sin(t * 0.9) > 0.985 || l.state === "tumble" || l.state === "dead";
  const size = (pose.instar === 0 ? 0.1 : 0.09) * (l.moult > 0 && shed > 0.62 ? 1.2 : 1);
  const ink: Rgb = old > 0 ? mix3(EYE, HERS, ease((old - 0.45) * 3)) : EYE;
  for (const o of [-1, 1]) {
    const ex = h.x + fx * 0.14 - fy * o * 0.19;
    const ey = h.y + fy * 0.14 + fx * o * 0.19;
    if (joy) {
      // Eyes shut, for the pleasure of it.
      s.line(ex - 0.085, ey - 0.03, ex, ey + 0.045, 0.026, 0.026, EYE, 1);
      s.line(ex, ey + 0.045, ex + 0.085, ey - 0.03, 0.026, 0.026, EYE, 1);
    } else if (tight) {
      // Screwed up tight.
      s.line(ex - o * 0.07, ey + 0.055, ex + o * 0.05, ey, 0.025, 0.025, EYE, 1);
      s.line(ex + o * 0.05, ey, ex - o * 0.07, ey - 0.055, 0.025, 0.025, EYE, 1);
    } else if (blink) s.line(ex - 0.07, ey, ex + 0.07, ey, 0.025, 0.025, EYE, 1);
    else s.ball(ex, ey, size, ink, 0.2, 0.9, ease((old - 0.45) * 3) * 0.6);
    if (pose.instar === 0 && old === 0) s.ball(h.x - fx * 0.03 - fy * o * 0.29, h.y - fy * 0.03 + fx * o * 0.29, 0.06, [0.95, 0.5, 0.36], 0, 0, 0.1, 0.4);
    // And then there are more of them.
    for (const [a, b, r, at] of MORE_EYES) {
      const k = ease((old - at) * 9);
      if (k > 0) s.ball(h.x + fx * a - fy * o * b, h.y + fy * a + fx * o * b, r * k, HERS, 0, 0, 0.6);
    }
  }
}
