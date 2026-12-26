/** The others, hung up along the climbs. Touch one and it is out. */
import { retain } from "../../shared/lists.ts";
import { mendStrand } from "../larva/harm.ts";
import type { Sim } from "../sim.ts";
import { ARENA, COCOON, LIFT, LOOMING } from "../tuning.ts";

export function stepCocoons(sim: Sim, dt: number): void {
  const { larva: l } = sim;
  const down = sim.scrollV * dt;
  retain(sim.cocoons, (c) => {
    c.y -= down + (c.falls ?? 0) * dt;
    if (l.state === "dead" || Math.hypot(c.x - l.x, c.y - l.y) >= (c.falls === undefined ? COCOON.RADIUS : LOOMING.CATCH)) return c.y > ARENA.CULL_Y;
    // Their thread is yours now, whether they are still in it or not.
    if (c.open) sim.emit({ type: "cut", x: c.x, y: c.y, byLine: false });
    else {
      sim.freed.push(c.id);
      // They hold the lift for you.
      if (sim.lift) sim.lift.stallTime = LIFT.HELD;
      sim.emit({ type: "freed", id: c.id, x: c.x, y: c.y });
    }
    mendStrand(sim);
    return false;
  });
}
