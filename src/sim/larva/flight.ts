/** Flying: picturing it before letting go, and steering on the way. */
import { clamp, distance } from "../../shared/math.ts";
import { slideSpan } from "../hazards/barriers.ts";
import type { Sim } from "../sim.ts";
import { ARENA, BARRIER, BROOD, LARVA, LINE, SOAR, THORN } from "../tuning.ts";
import type { Barrier, Dir } from "../types.ts";
import { swing } from "./air.ts";
import { soarSpeed } from "./charge.ts";
import { givingWay } from "./line.ts";

const FAR = 99;
/** Seconds on the other wall before a leap can be said to have worked. */
const LAND = 0.4;
/** How quickly she gets going again once you have let go. */
const PICK_UP = 18;

/** Whoever is flying. */
export interface Hand {
  /** Seconds before they start to steer. */
  delay: number;
  /** How wide of a beam they mean to keep. */
  berth: number;
}

/** Which way to lean on the way up: for the gap in the beam you are coming to. */
export function steer(x: number, vx: number, y: number, beams: readonly Barrier[]): Dir {
  const next = beams.reduce((m, n) => (n.y > y - 0.5 ? Math.min(m, n.y) : m), FAR);
  if (next - y > 24) return 0;
  let from: number = -ARENA.HALF_WIDTH;
  let aim = 0;
  let best = -FAR;
  const row = beams.filter((b) => Math.abs(b.y - next) < 0.5).sort((a, b) => a.x0 - b.x0);
  for (const n of [...row, { x0: ARENA.HALF_WIDTH, x1: ARENA.HALF_WIDTH }]) {
    const lo = from + 1.2;
    const hi = n.x0 - 1.2;
    if (hi > lo) {
      const to = clamp(x, lo, hi);
      if (-Math.abs(to - x) > best) [best, aim] = [-Math.abs(to - x), to];
    }
    from = n.x1;
  }
  return toward(aim - x - vx * 0.1, 0.3);
}

/** Pictures the flight before letting go: would it get there without touching anything? */
export const wouldGetThrough = (sim: Sim, beams: readonly Barrier[], hand: Hand): boolean =>
  pictureThrow(sim, beams, hand, sim.larva.tension + sim.larva.overfill).clean;

export interface Picture {
  /** It touches nothing. */
  clean: boolean;
  /** How far up the shaft it takes you, and for how long. */
  rise: number;
  time: number;
}
/** The same for any strength of throw from here. */
export function pictureThrow({ larva: l, weaver: w, plan, scrollV }: Sim, beams: readonly Barrier[], hand: Hand, power: number): Picture {
  const d = Math.hypot(w.x - l.x, w.y - l.y) || 1;
  const v = soarSpeed(power);
  const dt = 1 / 60;
  let { x, y } = l;
  let vx = ((w.x - l.x) / d) * v;
  let vy = ((w.y - l.y) / d) * v;
  const edge = ARENA.HALF_WIDTH - LARVA.RADIUS;
  const berth = LARVA.RADIUS * 0.55 + hand.berth * 0.6;
  const then = beams.map((n) => ({ ...n }));
  let t = 0;
  for (; vy > 4 && t < 3; t += dt) {
    for (const n of then) if (n.kind === "slide") [n.x0, n.x1] = slideSpan(n, t);
    if (t > hand.delay) vx += steer(x, vx, y, then) * SOAR.STEER * dt;
    vx *= Math.exp(-1.6 * dt);
    vy = (vy - SOAR.GRAVITY * dt) * Math.exp(-SOAR.DRAG * dt);
    x = clamp(x + vx * dt, -edge, edge);
    // Your weight had all but stopped her: she needs a moment to be going again.
    const up = (vy + Math.min(plan.haulSpeed, scrollV + PICK_UP * t)) * dt;
    y += up;
    if (then.some((n) => Math.abs(n.y - y) < BARRIER.HALF_HEIGHT + 0.3 + up && x > n.x0 - berth && x < n.x1 + berth)) return { clean: false, rise: y - l.y, time: t };
  }
  return { clean: true, rise: y - l.y, time: t };
}

/** The same for a leap to the other wall, `wait` seconds from now: is there anything in the way, or waiting where you land? */
export function wouldGetAcross(sim: Sim, wait: number): boolean {
  const { barriers, brood, plan, thorns } = sim;
  const pace = sim.phase === "climb" ? plan.haulSpeed : plan.climbSpeed;
  // Let go, and she is soon going at her own pace again.
  const passed = (t: number): number => sim.scrollV * Math.min(t, wait + 0.1) + pace * Math.max(0, t - wait - 0.1);
  const l = { ...sim.larva };
  const way = l.side > 0 ? -1 : 1;
  const edge = ARENA.HALF_WIDTH - LARVA.RADIUS;
  l.y -= givingWay(l) * wait;
  l.vx = way * LARVA.LEAP_VX;
  l.vy = LARVA.LEAP_VY;
  l.slack = LINE.PAYOUT;
  const dt = 1 / 60;
  let landed = 0;
  for (let t = wait; landed < LAND && t < wait + 2; t += dt) {
    if (landed || l.x * way >= edge) {
      landed += dt;
      l.x = way * edge;
      l.y -= LINE.PULL * dt;
    } else swing(sim, l, way, dt);
    const { x, y } = l;
    const beam = barriers.some((n) => {
      const [x0, x1] = n.kind === "slide" ? slideSpan(n, t) : [n.x0, n.x1];
      return Math.abs(n.y - passed(t) - y) < BARRIER.HALF_HEIGHT + LARVA.RADIUS && x > x0 - LARVA.RADIUS && x < x1 + LARVA.RADIUS;
    });
    const thorn = thorns.some((n) => Math.abs(n.y - passed(t) - plan.thornCrawl * t - y) < THORN.HALF_HEIGHT + LARVA.RADIUS
      && ARENA.HALF_WIDTH - n.side * x < THORN.DEPTH + LARVA.RADIUS && (n.side === way || t > wait + 0.1));
    if (beam || thorn || brood.some((n) => distance(n.x - x, n.y - passed(t) - y) < BROOD.RADIUS + LARVA.RADIUS + 0.2)) return false;
  }
  return true;
}

/** The way to push to close a distance, or neither if it is near enough. */
export const toward = (off: number, enough: number): Dir => (Math.abs(off) < enough ? 0 : off > 0 ? 1 : -1);
