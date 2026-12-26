/** The second skin: tap twice in the air and you cross to that wall on a thread of your own. */
import type { Sim } from "../sim.ts";
import { ARENA, ZIP } from "../tuning.ts";
import { catchWall, setLarvaState, touchWall } from "./state.ts";

export function tryZip(sim: Sim, dir: -1 | 1): void {
  const { larva: l, control } = sim;
  if (l.instar < 2 || control.zipsLeft < 1 || l.slime > 0 || (l.state !== "air" && l.state !== "soar")) return;
  if (sim.act !== "fight" || barrierInTheWay(sim, dir)) return;
  control.zipsLeft--;
  sim.stats.zips++;
  l.vx = dir * ZIP.SPEED;
  l.vy = Math.max(0, Math.min(6, l.vy));
  l.power = 0;
  l.side = dir;
  sim.emit({ type: "zip", x: l.x, y: l.y, side: dir });
  setLarvaState(l, "zip");
}

/** Two quick nudges near a beam were not a wish to be thrown into it. */
function barrierInTheWay({ barriers, larva: { x, y } }: Sim, dir: -1 | 1): boolean {
  const wall = dir * ARENA.HALF_WIDTH;
  return barriers.some((n) =>
    Math.abs(n.y - y) < 1.5 && Math.max(n.x0, Math.min(x, wall)) < Math.min(n.x1, Math.max(x, wall)));
}

export function stepZip(sim: Sim, dt: number): void {
  const { larva: l } = sim;
  l.x += l.vx * dt;
  l.y += l.vy * dt;
  const wall = touchWall(sim);
  if (wall === 0) return;
  catchWall(sim, wall);
  // It pulls tight as it takes your weight.
  l.forced = ZIP.JOLT;
}
