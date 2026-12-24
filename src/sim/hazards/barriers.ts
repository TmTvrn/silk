/** Beams, slides and her webs: spikes across the shaft with a gap in them. */
import { retain } from "../../shared/lists.ts";
import { clamp } from "../../shared/math.ts";
import { struckBy } from "../larva/harm.ts";
import { setLarvaState } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { ARENA, BARRIER, LARVA, LINE, WEAVER, WEB } from "../tuning.ts";
import type { Barrier } from "../types.ts";

/** Where a slide is, or will be `ahead` seconds from now. */
export function slideSpan(n: Barrier, ahead = 0): [x0: number, x1: number] {
  const half = (n.x1 - n.x0) / 2;
  const mid = Math.sin((n.age + ahead) * BARRIER.SLIDE_RATE) * (ARENA.HALF_WIDTH - half);
  return [mid - half, mid + half];
}

/** The spaces between the barriers at this height, from left to right. */
function gapsAt(barriers: readonly Barrier[], y: number): [from: number, to: number][] {
  const row = barriers.filter((n) => Math.abs(n.y - y) < 0.5).sort((a, b) => a.x0 - b.x0);
  const gaps: [number, number][] = [];
  let from: number = -ARENA.HALF_WIDTH;
  for (const n of row) {
    gaps.push([from, n.x0]);
    from = n.x1;
  }
  gaps.push([from, ARENA.HALF_WIDTH]);
  return gaps;
}

/** Middle of the gap at this height that is easiest to reach from `x`. */
export function gapNear(barriers: readonly Barrier[], y: number, x: number): number {
  let best = 0;
  let bestScore = -Infinity;
  for (const [from, to] of gapsAt(barriers, y)) {
    const width = to - from;
    const mid = (to + from) / 2;
    const score = width - Math.abs(mid - x) * 0.2;
    if (width > 1.5 && score > bestScore) [best, bestScore] = [mid, score];
  }
  return clamp(best, -WEAVER.X_LIMIT, WEAVER.X_LIMIT);
}

/** They are fixed to the shaft, so they pass as you climb. */
export function stepBarriers(sim: Sim, dt: number): void {
  const { larva: l } = sim;
  const down = sim.scrollV * dt;
  const touchable = l.state !== "dead" && l.state !== "hauled" && l.state !== "bite" && l.state !== "fling";
  retain(sim.barriers, (n) => {
    n.y -= down;
    n.age += dt;
    if (n.kind === "slide") [n.x0, n.x1] = slideSpan(n);
    const dx = Math.max(n.x0 - l.x, 0, l.x - n.x1);
    if (n.kind === "web") {
      if (n.age < WEB.SET_TIME) return true;
      if (l.state === "fling" && l.power >= LINE.TAUT && dx === 0 && Math.abs(n.y - l.y) < 0.8) {
        tear(sim, n);
        return false;
      }
    }
    const touching = dx < LARVA.RADIUS * 0.55 && Math.abs(n.y - l.y) < BARRIER.HALF_HEIGHT + LARVA.RADIUS * 0.6;
    if (touchable && l.invulnerable <= 0 && touching) runInto(sim, n);
    return n.y > ARENA.CULL_Y;
  });
}

/** A hard enough fling goes through a web, and spends itself doing so. */
function tear(sim: Sim, web: Barrier): void {
  const { larva: l } = sim;
  l.power = Math.max(LINE.TAUT, l.power * WEB.TORN_SPEED);
  l.vx *= WEB.TORN_SPEED;
  l.vy *= WEB.TORN_SPEED;
  sim.emit({ type: "tear", x: l.x, y: web.y });
}

/** Thrown back the way you came, and toward the gap. */
function runInto(sim: Sim, n: Barrier): void {
  const { larva: l } = sim;
  const under = l.y < n.y;
  if (!struckBy(sim, n.kind === "web" ? "web" : "barrier")) return;
  l.vx = (gapNear(sim.barriers, n.y, l.x) > l.x ? 1 : -1) * 9;
  l.vy = under ? -12 : 8;
  sim.shaft.momentum = 0;
  l.slack = LINE.PAYOUT * 0.4;
  if (l.state !== "dead") setLarvaState(l, "air");
}
