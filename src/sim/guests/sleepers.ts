/** The dormitory. A tight throw wakes everyone above it, and they come to see. */
import { struckBy } from "../larva/harm.ts";
import type { Sim } from "../sim.ts";
import { GUESTS, LINE } from "../tuning.ts";
import type { Sleeper } from "../types.ts";
import { atSpeed, foil, lineNear, moving, near, tell } from "./common.ts";

export function wake(sim: Sim, g: Sleeper): void {
  if (g.awake) return;
  g.awake = true;
  g.clock = 0;
  tell(sim, g, "stirs");
}
export function wakeNear(sim: Sim, y: number, reach: number): void {
  for (const n of sim.guests) if (n.kind === "sleeper" && Math.abs(n.y - y) < reach) wake(sim, n);
}
/** You let go, and they heard the twang. */
export function heardThrow(sim: Sim): void {
  const { HEARS_UP, HEARS_DOWN } = GUESTS.SLEEPER;
  for (const n of sim.guests) {
    const off = n.y - sim.larva.y;
    if (n.kind === "sleeper" && off < HEARS_UP && off > -HEARS_DOWN) wake(sim, n);
  }
}

export function stepSleeper(sim: Sim, g: Sleeper, dt: number): void {
  const { larva: l } = sim;
  const { STIR, STAY, SPEED } = GUESTS.SLEEPER;
  if (!g.awake) {
    if (!moving(l) || !near(sim, g, 1.1)) return;
    if (atSpeed(l)) foil(sim, g);
    else wake(sim, g);
    return;
  }
  const was = g.clock;
  g.clock += dt;
  if (g.clock < STIR) return;
  if (was < STIR) tell(sim, g, "acts");
  if (g.clock > STAY) {
    g.gone = true;
    tell(sim, g, "leaves");
    return;
  }
  const dx = l.x - g.x;
  const dy = l.y - g.y;
  const d = Math.hypot(dx, dy) || 1;
  g.x += (dx / d) * SPEED * dt;
  g.y += (dy / d) * SPEED * dt + sim.scrollV * dt * 0.7;
  if ((atSpeed(l) && d < 1.6) || (l.tension >= LINE.TAUT && lineNear(sim, g.x, g.y, 0.7))) {
    foil(sim, g);
    return;
  }
  if (d < 1.05 && !atSpeed(l) && l.invulnerable <= 0 && struckBy(sim, "woken")) g.gone = true;
}
