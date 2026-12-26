/** The two little arms by her mouth. They have your line, and they give her away. */
import { clamp01, distance, ease, lerp, smooth } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { RESCUE, WEAVER } from "../../sim/tuning.ts";
import type { Weaver } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import { NEEDLE, PEG } from "../engine/shaders/carapace.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BODY_SCALE } from "./anatomy.ts";
import type { Posture } from "./posture.ts";

/** How far along your line each hand is, and how far off it to the side. */
type Hold = [along: number, aside: number];

export class Palps {
  private hands: [Point, Point] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];

  /** Where your line is held. */
  get grip(): Point {
    return this.hands[1];
  }

  update(sim: Sim, posture: Posture, talking: number, t: number): void {
    const l = sim.larva;
    const [mx, my] = posture.onHead(0, WEAVER.MOUTH / BODY_SCALE);
    const dx = l.x - mx;
    const dy = l.y - my;
    const d = distance(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    const place = (o: -1 | 1): Point => {
      const [r, out] = holdFor(sim.weaver, o, 0.3 + talking * 0.16 * o, d, t);
      return { x: mx + ux * r - uy * out, y: my + uy * r + ux * out };
    };
    this.hands = [place(-1), place(1)];
  }

  /** Hand over hand when she hauls. */
  draw(s: ShapeBatch, posture: Posture, low: Rgb): void {
    this.hands.forEach((h, i) => {
      const o = i ? 1 : -1;
      const a = posture.onHead(o * 0.68, 1.5);
      const e = posture.onHead(o * 1.16, 1.96);
      const far = clamp01((distance(h.x - a[0], h.y - a[1]) - 1.9) / 2);
      const ex = lerp(e[0], (a[0] + h.x) / 2 + (e[0] - a[0]) * 0.35, far);
      const ey = lerp(e[1], (a[1] + h.y) / 2, far);
      // A bone needle, with your line through the eye of it, held in half a clothes peg.
      link(s, NEEDLE, ex, ey, h.x, h.y, 0.2, 0.05, low, i * 5);
      link(s, PEG, a[0], a[1], ex, ey, 0.3, 0.1, low, i * 3 + 1);
    });
  }
}

/** One piece from joint to joint, and `past` each of them. */
function link(s: ShapeBatch, kind: number, ax: number, ay: number, bx: number, by: number, half: number, past: number, low: Rgb, seed: number): void {
  const l = distance(bx - ax, by - ay) || 1;
  const ux = (bx - ax) / l;
  const uy = (by - ay) / l;
  const long = l / 2 + past;
  s.drawn(kind, (ax + bx) / 2, (ay + by) / 2, uy * half, -ux * half, ux * long, uy * long, low, seed);
}

/** `o` is which hand, `rest` where it would be with nothing to do, `d` how far away you are. */
function holdFor(w: Weaver, o: -1 | 1, rest: number, d: number, t: number): Hold {
  switch (w.mode) {
    case "rescue": {
      const u = (w.modeTime - RESCUE.FALL) / (RESCUE.TIED - RESCUE.FALL);
      if (u < 0 || u > 1) return [rest, 0];
      return [rest + 0.45 * Math.sin(u * Math.PI), o * 0.62 * Math.sin(u * Math.PI * 4)];
    }
    case "yankWindup":
    case "yank":
      return [rest + o * Math.sin(t * 15) * 0.42, 0];
    case "reel":
      return [rest + o * Math.sin(t * 9) * 0.42, 0];
    case "perch":
      // Working your line between them, the way anyone would a loose thread.
      return [rest + o * Math.sin(t * 2.3) * 0.26, o * Math.max(0, Math.sin(t * 2.3 + 1)) * 0.16];
    case "slackWindup":
      return [rest + o * Math.sin(t * 17) * 0.45, 0.1 * o];
    case "slack":
    case "dangles":
    case "falls":
    case "reaches":
      // Both hands open.
      return [rest + 0.3, o * 0.55];
    case "heaves":
    case "swallow":
      return [0.05, o * 0.22];
    case "spitWindup":
      // Out of the way.
      return o > 0 ? [rest, 0] : [rest, -0.5 * ease((w.modeTime / w.modeLength) * 3)];
    case "stagger":
    case "dropped":
      // One has let go of everything.
      return o > 0 ? [rest, 0] : [rest + 0.45, -0.5 + 0.12 * Math.sin(t * 4.1)];
    case "hang": {
      // One holds on. The other reaches.
      if (o > 0) return [rest, 0];
      const k = ease(w.modeTime * 0.8);
      return [0.3 + k * (1.7 + 0.5 * Math.sin(t * 1.7)), -0.5 * k];
    }
    case "fall": {
      const k = ease(w.modeTime * 2);
      return [0.4 + k * 1.6, o * k * 0.7];
    }
    case "kept": {
      const v = (t * 0.75 + (o > 0 ? 0.5 : 0)) % 1;
      const near = ease((w.modeTime - 2.6) / 1.2);
      const u = v < 0.35 ? smooth(v / 0.35) : 1 - (v - 0.35) / 0.65;
      return [lerp(0.3 + u * 2.0, Math.min(2.6, d - 0.3), near), o * (v < 0.35 ? 0.3 : 0) * (1 - near) + o * 0.34 * near];
    }
    default:
      return [rest, 0];
  }
}
