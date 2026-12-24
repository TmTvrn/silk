/** Dangling: you steer, she reels, and the line only lets you go so far. */
import { approach, clamp } from "../../shared/math.ts";
import type { Sim } from "../sim.ts";
import { ARENA, LARVA, LINE, SLIME, YANK } from "../tuning.ts";
import type { Dir, Larva } from "../types.ts";
import { catchWall, touchWall } from "./state.ts";

/** Her body is solid, but harmless unless she is dropping. */
const BODY_RADIUS = 2.3;

export function stepAir(sim: Sim, dir: Dir, dt: number): void {
  const { larva: l, weaver } = sim;
  // Leaving a low grip must never teleport you back up to the play area.
  const floor = Math.min(ARENA.FLOOR, l.y);
  swing(sim, l, dir, dt);

  const bx = l.x - weaver.x;
  const by = l.y - weaver.y;
  const bd = Math.hypot(bx, by) || 1;
  if (bd < BODY_RADIUS) {
    l.x += (bx / bd) * (BODY_RADIUS - bd);
    l.y += (by / bd) * (BODY_RADIUS - bd);
  }
  if (l.y < floor) {
    l.y = floor;
    l.vy = Math.max(0, l.vy);
  }
  if (l.y > ARENA.TOP - 1) {
    l.y = ARENA.TOP - 1;
    l.vy = Math.min(0, l.vy);
  }
  const wall = touchWall(l);
  if (wall === 0) return;
  if (dir === wall && l.state === "air") catchWall(sim, wall);
  else l.vx = -l.vx * 0.35;
}

/** One step at the end of the line, for you or for a picture of you. */
export function swing(sim: Sim, l: Larva, dir: Dir, dt: number): void {
  const slimed = l.slime > 0;
  steer(l, dir, slimed, dt);
  l.slack = slackAfter(sim, l, dir, slimed, dt);
  pullOfTheLine(sim, l, dt);
  if (sim.reeling) l.vy = Math.min(l.vy, LINE.REEL_IN);
  l.x += l.vx * dt;
  l.y += l.vy * dt;
}

function steer(l: Larva, dir: Dir, slimed: boolean, dt: number): void {
  l.vy += LARVA.GRAVITY * (dir === 0 || slimed ? 1 : LARVA.STEER_GRAVITY) * dt;
  l.vx += dir * LARVA.STEER * (slimed ? SLIME.STEER : 1) * dt;
  l.vx *= Math.exp(-(LARVA.AIR_DRAG + (dir === 0 ? LARVA.IDLE_DRAG : 0)) * dt);
  l.vy *= Math.exp(-0.9 * dt);
  l.vx = clamp(l.vx, -LARVA.MAX_VX - 6, LARVA.MAX_VX + 6);
  l.vy = clamp(l.vy, -30, 34);
}

/** She pays line out while you pull for a wall, and takes it back when you do not. */
function slackAfter(sim: Sim, { slack }: Larva, dir: Dir, slimed: boolean, dt: number): number {
  if (sim.reeling) return Math.min(slack, approach(slack, LINE.SHORT_HANG - LINE.HANG, LINE.REEL_IN * dt));
  if (slimed && sim.weaver.mode === "reel") {
    const rate = LINE.HANG / (sim.plan.reelTime * sim.patience);
    return approach(slack, YANK.BITE_RADIUS * 0.6 - LINE.HANG, rate * dt);
  }
  if (slimed || dir === 0) return approach(slack, 0, LINE.REEL_RATE * dt);
  return approach(slack, LINE.PAYOUT, LINE.PAYOUT_RATE * dt);
}

function pullOfTheLine({ mouth, shaft }: Sim, l: Larva, dt: number): void {
  const dx = mouth.x - l.x;
  const dy = mouth.y - l.y;
  const d = Math.hypot(dx, dy) || 1;
  const length = LINE.HANG + shaft.lead + l.slack;
  if (d <= length) return;
  const nx = dx / d;
  const ny = dy / d;
  const toward = l.vx * nx + l.vy * ny;
  const force = Math.max(0, (d - length) * LINE.STIFFNESS - toward * LINE.DAMPING);
  l.vx += nx * force * dt;
  l.vy += ny * force * dt;
}
