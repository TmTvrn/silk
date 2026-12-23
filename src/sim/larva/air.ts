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
  const slimed = l.slime > 0;
  steer(l, dir, slimed, dt);
  l.slack = slackAfter(sim, dir, slimed, dt);
  pullOfTheLine(sim, dt);
  l.x += l.vx * dt;
  l.y += l.vy * dt;

  const bx = l.x - weaver.x;
  const by = l.y - weaver.y;
  const bd = Math.hypot(bx, by) || 1;
  if (bd < BODY_RADIUS) {
    l.x += (bx / bd) * (BODY_RADIUS - bd);
    l.y += (by / bd) * (BODY_RADIUS - bd);
  }
  if (l.y < ARENA.FLOOR) {
    l.y = ARENA.FLOOR;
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

function steer(l: Larva, dir: Dir, slimed: boolean, dt: number): void {
  l.vy += LARVA.GRAVITY * (dir === 0 || slimed ? 1 : LARVA.STEER_GRAVITY) * dt;
  l.vx += dir * LARVA.STEER * (slimed ? SLIME.STEER : 1) * dt;
  l.vx *= Math.exp(-(LARVA.AIR_DRAG + (dir === 0 ? LARVA.IDLE_DRAG : 0)) * dt);
  l.vy *= Math.exp(-0.9 * dt);
  l.vx = clamp(l.vx, -LARVA.MAX_VX - 6, LARVA.MAX_VX + 6);
  l.vy = clamp(l.vy, -30, 34);
}

/** She pays line out while you pull for a wall, and takes it back when you do not. */
function slackAfter(sim: Sim, dir: Dir, slimed: boolean, dt: number): number {
  const { slack } = sim.larva;
  if (slimed && sim.weaver.mode === "reel") {
    const rate = LINE.HANG / (sim.plan.reelTime * sim.patience);
    return approach(slack, YANK.BITE_RADIUS * 0.6 - LINE.HANG, rate * dt);
  }
  if (slimed || dir === 0) return approach(slack, 0, LINE.REEL_RATE * dt);
  return approach(slack, LINE.PAYOUT, LINE.PAYOUT_RATE * dt);
}

function pullOfTheLine(sim: Sim, dt: number): void {
  const { larva: l, mouth } = sim;
  const dx = mouth.x - l.x;
  const dy = mouth.y - l.y;
  const d = Math.hypot(dx, dy) || 1;
  const length = LINE.HANG + sim.shaft.lead + l.slack;
  if (d <= length) return;
  const nx = dx / d;
  const ny = dy / d;
  const toward = l.vx * nx + l.vy * ny;
  const force = Math.max(0, (d - length) * LINE.STIFFNESS - toward * LINE.DAMPING);
  l.vx += nx * force * dt;
  l.vy += ny * force * dt;
}
