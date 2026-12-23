/** Up the shaft along your own line. Things she left hanging give way; beams do not. */
import { clamp01, smooth } from "../../shared/math.ts";
import { smashThrough } from "../hazards/clearing.ts";
import type { Sim } from "../sim.ts";
import { ARENA, LINE, SOAR } from "../tuning.ts";
import type { Dir } from "../types.ts";
import { catchWall, setLarvaState, touchWall } from "./state.ts";

export function stepSoar(sim: Sim, dir: Dir, dt: number): void {
  const { larva: l } = sim;
  l.vx += dir * SOAR.STEER * dt;
  l.vx *= Math.exp(-1.6 * dt);
  l.vy = (l.vy - SOAR.GRAVITY * dt) * Math.exp(-SOAR.DRAG * dt);
  // The higher you are on screen, the more of your speed the shaft takes instead.
  const k = smooth(clamp01((l.y - ARENA.FLOOR) / (SOAR.CEILING - ARENA.FLOOR)));
  l.y += l.vy * (1 - k) * dt;
  sim.shaft.momentum = Math.max(0, l.vy * k);
  l.x += l.vx * dt;
  const wall = touchWall(l);
  if (wall !== 0) {
    if (dir === wall && l.stateTime > 0.12) {
      catchWall(sim, wall);
      return;
    }
    l.vx = 0;
  }
  if (l.power >= LINE.TAUT) smashThrough(sim);
  if (l.vy < 4) {
    l.vy = 4;
    setLarvaState(l, "air");
  }
}
