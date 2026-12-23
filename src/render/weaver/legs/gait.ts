/**
 * The logic of a climb.
 *
 * She hangs head down from her own line. The last pair works that line hand over
 * hand, feeding the spool; the other three brace across the shaft and haul. Two
 * sets take turns, locked to `sim.weaver.stride`: one is planted and pulling
 * while the other lifts, reaches, feels for a hold and grips. A planted foot
 * belongs to whatever it is holding, and moves only as that moves.
 */
import { clamp, damp, distance, smooth } from "../../../shared/math.ts";
import { ARENA } from "../../../sim/tuning.ts";
import { REACH, pairOf, setOf, sideOf } from "../anatomy.ts";
import type { Dragline } from "../dragline.ts";
import type { Leg } from "./leg.ts";

/** What a leg has been asked to do. */
export type Goal =
  | { kind: "free"; x: number; y: number; rate: number }
  /** Grip the side of the shaft, about this far above her middle. */
  | { kind: "wall"; y: number }
  /** Grip her own line, about this far above the spinnerets. */
  | { kind: "rope"; h: number };

export interface Stride {
  dt: number;
  /** Her middle, and how it is moving on screen. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  scroll: number;
  scrollV: number;
  /** Seconds in half a turn of the stride; large when she is not climbing. */
  half: number;
  /** The set told to reach on this frame, or -1. */
  turn: number;
  line: Dragline;
  tipY: number;
  /** Tiredness, 0 to 1: she takes longer to find each hold. */
  tired: number;
}

/**
 * What there is to hold, nearest the wall first: the wall itself, the lift's
 * guide rail, the pilaster, the jamb of the doorway. Each goes past at the pace
 * of the layer it is painted on (hotel.ts). Never the dark of the doorway.
 */
const HOLDS = [
  { x: ARENA.HALF_WIDTH - 0.06, pace: 1 },
  { x: 8.55, pace: 0.86 },
  { x: 6.5, pace: 0.62 },
  { x: 4.1, pace: 0.62 }
] as const;

const span = (l: Leg): number => distance(l.x - l.hip[0], l.y - l.hip[1]);

function beginStep(l: Leg, i: number, g: Goal, c: Stride): void {
  const fresh = l.state === "free";
  const moving = c.half < 5;
  l.fromX = l.x;
  l.fromY = l.y;
  l.stepTime = fresh ? 0.13 + pairOf(i) * 0.03 : moving ? clamp(c.half * (0.66 + 0.16 * c.tired), 0.07, 0.42) : 0.2;
  l.step = 0;
  l.state = "swing";
  const s = sideOf(i);
  const vy = clamp(c.vy, -26, 26);
  const stance = moving ? 2 * c.half - l.stepTime : 0.2;
  if (g.kind === "rope") {
    l.rope = true;
    l.pace = 1;
    l.alt = c.tipY + vy * l.stepTime * 0.8 + g.h + clamp((c.scrollV + vy) * stance * 0.5, -1.3, 1.35) + c.scroll + c.scrollV * l.stepTime;
    l.toX = c.x;
  } else if (g.kind === "wall") {
    l.rope = false;
    const x = c.x + c.vx * 0.3;
    for (const h of HOLDS) {
      let y = g.y + clamp((c.scrollV * h.pace + vy) * stance * 0.5, -3.2, 3.2);
      const wide = Math.max(0, h.x - s * x - 1.1);
      // Close to a wall she reaches along it rather than folding up.
      const want = REACH * 0.64;
      if (wide < want && Math.abs(g.y) > 2) y += Math.sign(g.y) * Math.max(0, Math.sqrt(want * want - wide * wide) - Math.abs(g.y)) * 0.75;
      l.pace = h.pace;
      l.toX = s * h.x;
      l.alt = c.y + vy * l.stepTime * 0.8 + y + Math.sin(i * 7.3 + c.scroll) * 0.3 + (c.scroll + c.scrollV * l.stepTime) * h.pace;
      if (distance(wide, y) < REACH * 0.93) break;
    }
  }
}

/** Moves one leg. Returns true on the frame its foot takes hold. */
export function stepLeg(legs: readonly Leg[], alive: readonly number[], i: number, g: Goal, moved: { x: number; y: number }, c: Stride): boolean {
  const l = legs[i] as Leg;
  if (g.kind === "free") {
    // A foot in the air travels with her, then finds its place.
    const k = damp(g.rate, c.dt);
    const cx = l.x + moved.x;
    const cy = l.y + moved.y;
    l.x = cx + (g.x - cx) * k;
    l.y = cy + (g.y - cy) * k;
    l.state = "free";
    l.load += (0 - l.load) * Math.min(1, c.dt * 12);
    return false;
  }
  if (l.state === "free" || l.rope !== (g.kind === "rope")) beginStep(l, i, g, c);
  if (l.state === "plant") {
    l.y = l.alt - c.scroll * l.pace;
    const h = l.y - c.tipY;
    if (l.rope) l.x = c.line.at(h).x;
    l.load += (1 - l.load) * Math.min(1, c.dt * 14);
    const far = span(l);
    const astray = l.rope ? h < 0.12 || h > 4.8 : far > REACH || Math.abs(l.y - c.y - (g.kind === "wall" ? g.y : 0)) > 6.4;
    const p = pairOf(i);
    const b = i < 4 ? 0 : 4;
    // Neighbours take turns, unless this one cannot wait.
    const busy = [p - 1, p + 1].some((q) => q >= 0 && q < 4 && (alive[b + q] as number) > 0 && (legs[b + q] as Leg).state === "swing");
    if (c.turn !== setOf(i) && !(astray && (!busy || l.rope || far > REACH * 1.05))) return false;
    beginStep(l, i, g, c);
  }
  // Lift, reach past it, feel, grip.
  l.step = Math.min(1, l.step + c.dt / l.stepTime);
  l.load += (0 - l.load) * Math.min(1, c.dt * 16);
  l.fromX += moved.x * 0.5;
  l.fromY += moved.y * 0.5;
  const ty = l.alt - c.scroll * l.pace;
  if (l.rope) l.toX = c.line.at(ty - c.tipY).x;
  const s = sideOf(i);
  const k = smooth(Math.min(1, l.step / 0.74));
  const off = Math.sin(Math.min(1, l.step / 0.8) * Math.PI);
  const feel = l.step > 0.7 && l.step < 1 ? Math.abs(Math.sin((l.step - 0.7) * 21)) * 0.3 * (1 - (l.step - 0.7) / 0.3) : 0;
  l.x = l.fromX + (l.toX - l.fromX) * k + (l.rope ? s * (off * 1.5 + feel) : -s * (off * 1.7 + feel));
  l.y = l.fromY + (ty - l.fromY) * k + off * 0.35 + Math.sin(k * Math.PI * 0.5) * 0.4 * (1 - l.step);
  if (l.step < 1) return false;
  l.state = "plant";
  l.x = l.toX;
  l.y = ty;
  return true;
}
