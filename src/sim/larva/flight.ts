/** Flying: picturing it before letting go, and steering on the way. */
import { clamp } from "../../shared/math.ts";
import { slideSpan } from "../hazards/barriers.ts";
import type { Sim } from "../sim.ts";
import { ARENA, BARRIER, LARVA, SOAR } from "../tuning.ts";
import type { Barrier, Dir } from "../types.ts";

const FAR = 99;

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
export function wouldGetThrough({ larva: l, weaver: w, plan }: Sim, beams: readonly Barrier[], hand: Hand): boolean {
  const d = Math.hypot(w.x - l.x, w.y - l.y) || 1;
  const v = SOAR.SPEED + SOAR.SPEED_PER_TENSION * (l.tension + l.overfill);
  const dt = 1 / 60;
  let { x, y } = l;
  let vx = ((w.x - l.x) / d) * v;
  let vy = ((w.y - l.y) / d) * v;
  const edge = ARENA.HALF_WIDTH - LARVA.RADIUS;
  const berth = LARVA.RADIUS * 0.55 + hand.berth * 0.6;
  const then = beams.map((n) => ({ ...n }));
  for (let t = 0; vy > 4 && t < 3; t += dt) {
    for (const n of then) if (n.kind === "slide") [n.x0, n.x1] = slideSpan(n, t);
    if (t > hand.delay) vx += steer(x, vx, y, then) * SOAR.STEER * dt;
    vx *= Math.exp(-1.6 * dt);
    vy = (vy - SOAR.GRAVITY * dt) * Math.exp(-SOAR.DRAG * dt);
    x = clamp(x + vx * dt, -edge, edge);
    const up = (vy + plan.haulSpeed) * dt;
    y += up;
    if (then.some((n) => Math.abs(n.y - y) < BARRIER.HALF_HEIGHT + 0.3 + up && x > n.x0 - berth && x < n.x1 + berth)) return false;
  }
  return true;
}

/** The way to push to close a distance, or neither if it is near enough. */
export const toward = (off: number, enough: number): Dir => (Math.abs(off) < enough ? 0 : off > 0 ? 1 : -1);
