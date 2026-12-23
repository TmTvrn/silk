/**
 * The logic of a climb.
 *
 * She hangs head down from her own line. The last pair works that line hand over
 * hand, feeding the spool; the other three brace across the shaft and haul. Two
 * sets take turns, locked to `sim.weaver.stride`: one is planted and pulling
 * while the other lets go, reaches past, feels for a hold and grips. Within a set
 * the step runs forward from the back of her, so no two feet ever land together.
 * A planted foot belongs to whatever it is holding, and moves only as that moves.
 */
import { clamp, distance, hash, smooth, wrap } from "../../../shared/math.ts";
import { ARENA } from "../../../sim/tuning.ts";
import { pairOf, setOf, sideOf } from "../anatomy.ts";
import type { Dragline } from "../dragline.ts";
import { pull } from "../spring.ts";
import type { Footing } from "./footing.ts";
import { angleOf } from "./footing.ts";
import type { Leg } from "./leg.ts";
import { reachOf } from "./leg.ts";

/** What a leg has been asked to do. */
export type Goal =
  /** Be here, in the air. `damping` under 1 lets it swing past and come back. */
  | { kind: "free"; x: number; y: number; rate: number; damping?: number }
  /** Take hold of whatever there is about here. `within` is how far off it may drift before it has to move. */
  | { kind: "hold"; x: number; y: number; within: number }
  /** Grip her own line, about this far above the spinnerets. `slides` if she lets it run through her claws rather than climb it. */
  | { kind: "rope"; h: number; slides?: boolean };

export interface Stride {
  dt: number;
  footing: Footing;
  /** How she is moving on screen. */
  vx: number;
  vy: number;
  scroll: number;
  scrollV: number;
  /** Seconds in half a turn of the stride; large when she is not climbing. */
  half: number;
  /** Where the stride was, and is, or -1 when she is not climbing. */
  from: number;
  to: number;
  line: Dragline;
  tipX: number;
  tipY: number;
  /** Tiredness, 0 to 1: she takes longer to find each hold. */
  tired: number;
  /** Nothing on her mind: a foot may shift for no reason. */
  idle: boolean;
}

const WALL = ARENA.HALF_WIDTH - 0.02;
/** How long after the back of the set each pair lifts, in turns of the stride. */
const WAVE = [0.15, 0.075, 0, 0.03] as const;
const liftsAt = (i: number): number => setOf(i) * 0.5 + (WAVE[pairOf(i)] as number) + hash(i * 3.1) * 0.03;
/** Where the parts of a step begin and end: letting go, reaching, feeling about, and the grip. */
const PEEL = 0.13;
const THERE = 0.7;
const SURE = 0.88;

export const holdY = (l: Leg, scroll: number): number => l.grip.alt - scroll * l.grip.pace;
const spanOf = (l: Leg): number => distance(l.x - l.hip[0], l.y - l.hip[1]);
const alive = (legHp: readonly number[], i: number): boolean => (legHp[i] as number) > 0;

/** The angle of the leg in front of this one or behind it, or past anything if there is none. */
function neighbour(legs: readonly Leg[], legHp: readonly number[], i: number, step: -1 | 1, scroll: number): number {
  const base = i < 4 ? 0 : 4;
  for (let q = pairOf(i) + step; q >= 0 && q < 3; q += step) {
    if (!alive(legHp, base + q)) continue;
    const l = legs[base + q] as Leg;
    if (l.state === "free") continue;
    return angleOf(sideOf(i), l.grip.x - l.hip[0], holdY(l, scroll) - l.hip[1]);
  }
  return step * 9;
}

/** Sets out for a new hold. Returns false if there is nothing there to be had. */
function beginStep(legs: readonly Leg[], legHp: readonly number[], i: number, g: Goal, c: Stride): boolean {
  const l = legs[i] as Leg;
  const fresh = l.state === "free";
  const moving = c.half < 5;
  const time = fresh ? 0.17 + pairOf(i) * 0.045 : moving ? clamp(c.half * (0.72 + 0.14 * c.tired), 0.07, 0.46) : 0.34 + 0.2 * c.tired;
  const stance = moving ? 2 * c.half - time : 0;
  const vy = clamp(c.vy, -26, 26);
  if (!fresh) {
    Object.assign(l.left, l.grip);
    l.peel = l.rope ? 0 : 1;
  }
  if (g.kind === "rope") {
    const y = c.tipY + g.h + vy * time * 0.8 + clamp((c.scrollV + vy) * stance * 0.5, -1.3, 1.35);
    Object.assign(l.grip, { x: c.tipX, alt: y + c.scroll + c.scrollV * time, pace: 1, tx: 0, ty: 1 });
  } else if (g.kind === "hold") {
    const ahead = time * 0.8;
    const drift = c.scrollV * (time + stance * 0.92) + vy * stance * 0.5;
    const found = c.footing.find({
      hipX: l.hip[0] + c.vx * ahead, hipY: l.hip[1] + vy * ahead, pair: pairOf(i), side: sideOf(i),
      x: g.x + c.vx * ahead, y: g.y + vy * ahead + drift * 0.42, drift,
      front: neighbour(legs, legHp, i, -1, c.scroll), back: neighbour(legs, legHp, i, 1, c.scroll)
    });
    if (!found) return false;
    // Nothing better than where it is.
    if (!fresh && !l.rope && distance(found.x - l.x, found.y - l.y) < 0.7) return false;
    Object.assign(l.grip, { x: found.x, alt: found.y + c.scroll * found.pace, pace: found.pace, tx: found.tx, ty: found.ty });
  }
  l.rope = g.kind === "rope";
  l.fromX = l.x;
  l.fromY = l.y;
  l.stepTime = time;
  l.step = 0;
  l.state = "swing";
  return true;
}

/** Keeps a foot no farther off than the leg is long. */
function tether(l: Leg, i: number): void {
  const most = reachOf(i) * 0.985;
  const d = spanOf(l);
  if (d <= most) return;
  l.x = l.hip[0] + ((l.x - l.hip[0]) * most) / d;
  l.y = l.hip[1] + ((l.y - l.hip[1]) * most) / d;
}

/** From above her to below her, or back, a foot goes round by the outside. */
function roundabout(l: Leg, i: number, x: number, y: number): readonly [number, number] {
  const s = sideOf(i);
  const [hx, hy] = l.hip;
  const from = angleOf(s, l.x - hx, l.y - hy);
  const to = angleOf(s, x - hx, y - hy);
  if (from * to > 0 || Math.abs(from) < 0.3 || Math.abs(to - from) < 1.5) return [x, y];
  const far = reachOf(i) * 0.66;
  return [hx + s * far, hy + Math.sign(to) * far * 0.35];
}

/** A foot in the air travels with her, and finds its place on a spring. */
function drift(l: Leg, i: number, x: number, y: number, rate: number, damping: number, moved: { x: number; y: number }, dt: number): void {
  const [tx, ty] = roundabout(l, i, x, y);
  const across = { x: l.x + moved.x, v: l.vx };
  const along = { x: l.y + moved.y, v: l.vy };
  l.x = clamp(pull(across, tx, rate, damping, dt), -WALL, WALL);
  l.y = pull(along, ty, rate, damping, dt);
  l.vx = across.v;
  l.vy = along.v;
  l.state = "free";
  l.rope = false;
  l.load += (0 - l.load) * Math.min(1, dt * 12);
  pull(l.give, 0, 16, 0.6, dt);
  tether(l, i);
}

/** With nothing to hold she keeps it folded by her, ready. */
const TUCK = [[2.9, -3.4], [3.9, -0.8], [3.2, 3], [2.2, 5]] as const;
function tuck(l: Leg, i: number, moved: { x: number; y: number }, dt: number): void {
  const [out, along] = TUCK[pairOf(i)] as readonly [number, number];
  drift(l, i, l.hip[0] + sideOf(i) * out, l.hip[1] + along, 13, 0.7, moved, dt);
}

/** Whether a planted foot ought to be somewhere else: 0 it is well, 1 it will have to move, 2 it cannot stay. */
function strayed(l: Leg, i: number, g: Goal, c: Stride): 0 | 1 | 2 {
  if (g.kind === "rope") {
    const h = l.y - c.tipY;
    return h < 0.12 || h > g.h + 3.4 ? 2 : 0;
  }
  const span = spanOf(l) / reachOf(i);
  if (span > 0.985) return 2;
  if (g.kind !== "hold") return 0;
  return span > 0.95 || span < 0.34 || distance(l.x - g.x, l.y - g.y) > g.within ? 1 : 0;
}

/** Moves one leg. Returns true on the frame its foot takes hold. */
export function stepLeg(legs: readonly Leg[], legHp: readonly number[], i: number, g: Goal, moved: { x: number; y: number }, c: Stride): boolean {
  const l = legs[i] as Leg;
  const { dt } = c;
  l.peel = Math.max(0, l.peel - dt * 5);
  if (g.kind === "free") {
    drift(l, i, g.x, g.y, g.rate, g.damping ?? 0.75, moved, dt);
    return false;
  }
  if (l.state === "free" || l.rope !== (g.kind === "rope")) {
    if (!beginStep(legs, legHp, i, g, c)) {
      tuck(l, i, moved, dt);
      return false;
    }
  }
  if (l.state === "plant" && !stand(legs, legHp, i, g, c)) return false;
  if (l.state !== "swing") {
    tuck(l, i, moved, dt);
    return false;
  }
  return swing(l, i, moved, c);
}

/** Holds on, until it is this foot's turn. Returns true when it lets go. */
function stand(legs: readonly Leg[], legHp: readonly number[], i: number, g: Goal, c: Stride): boolean {
  const l = legs[i] as Leg;
  const { dt } = c;
  const slides = g.kind === "rope" && g.slides === true;
  if (slides) l.grip.alt = pull({ x: l.grip.alt - c.scroll, v: 0 }, c.tipY + g.h, 9, 1, dt) + c.scroll;
  l.x = l.grip.x;
  l.y = holdY(l, c.scroll);
  if (l.rope) l.x = c.line.at(l.y - c.tipY).x;
  l.load += (1 - l.load) * Math.min(1, dt * 14);
  pull(l.give, 0.35 * l.load, 26, 0.35, dt);
  const stray = strayed(l, i, g, c);
  const p = pairOf(i);
  const b = i < 4 ? 0 : 4;
  // Neighbours take turns, unless this one cannot wait.
  const busy = [p - 1, p + 1].some((q) => q >= 0 && q < 4 && alive(legHp, b + q) && (legs[b + q] as Leg).state === "swing");
  const turn = !slides && c.to >= 0 && wrap(liftsAt(i) - c.from, 1) < wrap(c.to - c.from, 1);
  l.restless -= dt;
  const bored = c.idle && l.restless < 0 && !busy && !l.rope;
  if (!turn && !bored && stray < 2 && !(stray === 1 && !busy)) {
    tether(l, i);
    return false;
  }
  if (bored) l.restless = 4 + Math.random() * 7;
  if (!beginStep(legs, legHp, i, g, c)) l.state = stray === 2 ? "free" : "plant";
  return l.state !== "plant";
}

/** Let go, reach past it, feel for it, grip. */
function swing(l: Leg, i: number, moved: { x: number; y: number }, c: Stride): boolean {
  const s = sideOf(i);
  l.step = Math.min(1, l.step + c.dt / l.stepTime);
  l.load += (0 - l.load) * Math.min(1, c.dt * 20);
  pull(l.give, 0, 20, 0.7, c.dt);
  const { step } = l;
  l.fromX += moved.x * Math.min(1, step * 2.5);
  l.fromY += moved.y * Math.min(1, step * 2.5);
  const ty = holdY(l, c.scroll);
  const tx = l.rope ? c.line.at(ty - c.tipY).x : l.grip.x;
  const x = l.x;
  const y = l.y;
  // It sticks for a moment, and then comes away all at once.
  const reach = clamp((step - PEEL) / (THERE - PEEL), 0, 1);
  const k = 0.04 * Math.min(1, step / PEEL) + 0.96 * smooth(reach);
  const dx = tx - l.fromX;
  const dy = ty - l.fromY;
  const d = distance(dx, dy) || 1;
  // Always round the outside of her, and higher the farther it has to go.
  const high = Math.sin(Math.PI * Math.pow(reach, 0.8)) * (0.75 + 0.17 * d);
  const o = l.rope ? s : dx * -s > 0 ? -s : s;
  const nx = l.rope ? s * 0.95 : (-dy / d) * o * 0.8 - s * 0.45;
  const ny = l.rope ? 0.3 : (dx / d) * o * 0.8 + 0.35;
  // Two small taps, further off each time she is tired, before she trusts it.
  const feel = step > THERE && step < SURE ? (step - THERE) / (SURE - THERE) : 0;
  const tap = Math.abs(Math.sin(feel * Math.PI * 2)) * (0.42 + 0.3 * c.tired);
  const stray = Math.sin(feel * Math.PI) * (0.35 + 0.5 * c.tired) * (hash(i + Math.floor(l.grip.alt * 3)) > 0.5 ? 1 : -1);
  const off = l.rope ? s : -s;
  l.x = l.fromX + dx * k + nx * high + tap * off * Math.abs(l.grip.ty) + stray * l.grip.tx;
  l.y = l.fromY + dy * k + ny * high + tap * Math.abs(l.grip.tx) + stray * l.grip.ty;
  tether(l, i);
  if (c.dt > 0) {
    l.vx = (l.x - x) / c.dt;
    l.vy = (l.y - y) / c.dt;
  }
  if (step < 1) return false;
  l.state = "plant";
  l.x = tx;
  l.y = ty;
  l.give.v = 9;
  tether(l, i);
  return true;
}
