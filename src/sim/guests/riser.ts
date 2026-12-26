import { approach } from "../../shared/math.ts";
import { hurt } from "../larva/harm.ts";
import type { Sim } from "../sim.ts";
import { GUESTS } from "../tuning.ts";
import type { Riser } from "../types.ts";
import { latch, near } from "./common.ts";

/** Hold on, for once. But not for long: it is going to the light. */
export function stepRiser(sim: Sim, g: Riser, dt: number): void {
  const { larva: l } = sim;
  const { DRIFT, LIFT } = GUESTS.RISER;
  if (l.lanternId === g.id) {
    if (g.x < 13) g.x += DRIFT * dt;
    g.y = approach(g.y + sim.scrollV * dt, 0.5, 12 * dt);
    sim.shaft.momentum = Math.max(sim.shaft.momentum, LIFT);
    if (g.x <= 9.4) return;
    g.outside += dt;
    if (g.outside <= 0.6) return;
    hurt(sim, "light");
    g.gone = true;
  } else if (g.shy > 0 || g.outside > 0) {
    // Left: on up, without you.
    g.outside += dt;
    g.y += 16 * dt;
    g.x += 5 * dt;
    if (g.y > 24) g.gone = true;
  } else latch(sim, g, near(sim, g, 1.8));
}
