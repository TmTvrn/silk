import { clamp, distance, smooth } from "../../../shared/math.ts";
import type { Point } from "../../../shared/point.ts";
import type { Sim } from "../../../sim/sim.ts";
import { ARENA } from "../../../sim/tuning.ts";
import type { WeaverMode } from "../../../sim/types.ts";
import { isArm, pairOf } from "../anatomy.ts";
import type { Posture } from "../posture.ts";
import type { Temper } from "../temper.ts";
import type { Goal } from "./gait.ts";

/** What each leg is trying to do, by what she is doing. Anything not listed here, it holds on. */
export interface Reach {
  /** Which leg: its number, its side, its pair, and whether it is serving as an arm. */
  i: number;
  side: -1 | 1;
  pair: number;
  arm: boolean;
  sim: Sim;
  posture: Posture;
  temper: Temper;
  /** Where she holds your line, and where her own begins. */
  grip: Point;
  tip: Point;
  t: number;
}

const WALL = ARENA.HALF_WIDTH - 0.12;
/** How far above her middle each bracing pair likes to grip, front (toward you) to back. */
const RISE = [-4.6, 0.4, 4.7] as const;

/** Somewhere in the air, measured from her middle and outward. */
const free = ({ side, posture }: Reach, dx: number, dy: number, rate = 14): Goal => ({
  kind: "free", x: clamp(posture.x + side * dx, -WALL, WALL), y: posture.y + dy, rate
});
const brace = (y: number): Goal => ({ kind: "wall", y });
const hold = (pair: number): Goal => (pair === 3 ? { kind: "rope", h: 1.55 } : brace(RISE[pair] as number));

export function goalOf(r: Reach): Goal {
  if (r.temper.rake > 0 && r.arm) {
    // Straight through where you are.
    const u = 1 - r.temper.rake;
    return { kind: "free", x: r.posture.x + r.side * (5.4 - 9 * u), y: r.posture.y - 1.5 - 4 * Math.sin(u * 2.4), rate: 34 };
  }
  return GOALS[r.sim.weaver.mode]?.(r) ?? hold(r.pair);
}

/** Hand over hand down your line: a quick reach, a long pull. */
function haulIn({ side, pair, sim, grip: m, t }: Reach, speed: number): Goal | null {
  if (pair !== 0) return null;
  const l = sim.larva;
  const d = distance(l.x - m.x, l.y - m.y) || 1;
  const v = (t * speed + (side > 0 ? 0.5 : 0)) % 1;
  const u = v < 0.28 ? smooth(v / 0.28) : 1 - smooth((v - 0.28) / 0.72);
  const r = 0.7 + u * 3.1;
  const off = v < 0.28 ? Math.sin((v / 0.28) * Math.PI) * 0.8 : 0;
  return { kind: "free", x: m.x + ((l.x - m.x) / d) * r + side * (0.1 + off), y: m.y + ((l.y - m.y) / d) * r, rate: 26 };
}

const GOALS: { readonly [M in WeaverMode]?: (r: Reach) => Goal | null } = {
  sleep: (r) => free(r, 0.3 + r.pair * 0.12, -2.9 + r.pair * 0.5, 9),

  spitWindup(r) {
    // Reared, arms wide round what she is about to say to you.
    const w = r.sim.weaver;
    const k = w.modeTime / w.modeLength;
    return r.pair === 0 ? free(r, 5.8 - k * 1.5, -0.9 + k * 0.9 + Math.sin(r.t * 24) * 0.05, 11) : null;
  },
  spit: (r) => (r.pair === 0 && r.sim.weaver.modeTime < 0.24 ? free(r, 6.6, 1.6, 26) : null),

  dropWindup(r) {
    if (r.arm) return free(r, 1.55, -5.4 + Math.sin(r.t * 31 + r.i) * 0.1, 15);
    // The last thing to let go is her hold on the line.
    if (r.pair === 3) return r.sim.weaver.aimLocked ? free(r, 3.1, 9.6, 16) : null;
    return brace((RISE[r.pair] as number) + 1.4);
  },
  drop: (r) => (r.arm ? free(r, 1.3, -5.6, 26) : free(r, 1.7 + r.pair * 0.55, 4.2 + r.pair * 1.7, 26)),
  dropped: ({ pair }) => (pair === 3 ? { kind: "rope", h: 2.6 } : brace([-2.6, 1.6, 5.4][pair] as number)),
  climbBack(r) {
    // Kick off, and let the spool take her.
    const w = r.sim.weaver;
    const k = w.modeTime / w.modeLength;
    return r.pair < 3 && k > 0.07 && k < 0.5 ? free(r, 2.6 + r.pair * 1.0, -6.4 + r.pair * 1.5 + Math.sin(r.t * 20 + r.i) * 0.2, 13) : null;
  },

  yankWindup: (r) => haulIn(r, 2.3),
  reel: (r) => haulIn(r, 1.35),

  stagger(r) {
    if (r.pair !== 0 && r.pair !== 2 && r.i !== 3) return null;
    const limp = Math.sin(r.t * 6 + r.i * 1.9) * 0.6;
    return free(r, [4.0, 0, 5.4, 3.2][r.pair] as number, ([-4.6, 0, -2.4, 7.4][r.pair] as number) + limp, 7);
  },
  bitten(r) {
    const { arm, i, pair, t } = r;
    if (r.sim.clawing && (arm || pair === 1)) return free(r, pair === 1 ? 6.8 : 4.5, (pair === 1 ? 0.6 : -1.5) + Math.sin(t * 60 + i) * 0.12, 24);
    // Batting at something she cannot quite reach.
    return pair === 0 ? free(r, 3.2 + Math.sin(t * 13 + i) * 1.6, -3.4 + Math.cos(t * 17 + i * 2) * 1.9, 18) : null;
  },

  perch(r) {
    // Washing her face, with whichever foreleg she has left.
    const { groom } = r.temper;
    const washer = (r.sim.weaver.legHp[4] as number) > 0 ? 4 : 0;
    if (groom <= 0 || r.i !== washer) return null;
    const u = 1 - groom;
    const [x, y] = r.posture.onHead(r.side * (0.45 + 0.12 * Math.sin(u * 30)), 2.3 + 0.55 * Math.sin(u * 22));
    return { kind: "free", x, y, rate: u > 0.85 ? 6 : 9 };
  },

  weaveWindup({ pair, side, sim, tip, t }) {
    if (pair !== 3) return null;
    // Drawing it out of herself in long pulls, one leg and then the other.
    const v = (t * 2.6 + (side > 0 ? 0.5 : 0)) % 1;
    const u = v < 0.7 ? smooth(v / 0.7) : 1 - smooth((v - 0.7) / 0.3);
    return { kind: "free", x: tip.x + sim.mind.weaveFrom * (0.3 + 2.9 * u), y: tip.y + 0.3 + Math.sin(u * Math.PI) * 0.9 - u * 0.5, rate: 24 };
  },
  weave({ pair, side, sim, tip }) {
    const { modeTime } = sim.weaver;
    if (pair !== 3 || modeTime > 0.42) return null;
    const early = modeTime < 0.12;
    return { kind: "free", x: tip.x + side * (early ? 0.8 : 3.6), y: tip.y + (early ? 0.6 : -0.6), rate: 26 };
  }
};

/** How much of a weapon the end of this leg is, 0 to 1. */
export function clawOf(sim: Sim, temper: Temper, i: number): number {
  const { mode, legHp } = sim.weaver;
  const arm = isArm(legHp, i);
  if (temper.rake > 0) return arm ? 1 : 0;
  if (mode === "dropWindup" || mode === "drop") return arm ? temper.menace : 0;
  return sim.clawing && (arm || pairOf(i) === 1) ? temper.menace : 0;
}
