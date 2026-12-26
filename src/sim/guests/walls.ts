/** Where there is a wall to hold, and where there is only daylight. */
import { hurt } from "../larva/harm.ts";
import type { Sim } from "../sim.ts";
import { GUESTS, OUTSIDE, ROW_HALF } from "../tuning.ts";

/** Whether the building has lost its right side at this height above the landing. It has it at both ends of the climb. */
export const openAt = (sim: Sim, y: number): boolean => {
  const up = y - sim.landing;
  return sim.way.open === true && up > OUTSIDE.STARTS && up < sim.climbHeight - OUTSIDE.ENDS;
};

/** A letter of the sign can be held where there is no wall. */
export function wallThere(sim: Sim, side: number, y: number): boolean {
  let gone = side > 0 && openAt(sim, y);
  for (const g of sim.guests) {
    if (g.side !== side) continue;
    const off = Math.abs(g.y - y);
    if (g.kind === "letter" && off < GUESTS.LETTER.HALF_HEIGHT) return true;
    if (g.kind === "sky" && off < ROW_HALF) gone = true;
  }
  return !gone;
}

/** Out of the shaft, in the light. Your line brings you back, and it had better not take long. */
export function stepOutside(sim: Sim, dt: number): void {
  const { larva: l } = sim;
  if (Math.abs(l.x) <= OUTSIDE.FROM || l.state === "dead") {
    sim.outside = Math.max(0, sim.outside - dt * 2);
    return;
  }
  sim.outside += dt;
  if (sim.outside > OUTSIDE.BEARS && hurt(sim, "light")) sim.outside = 0;
  l.vx -= Math.sign(l.x) * OUTSIDE.PULL * dt;
}
