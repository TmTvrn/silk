import { struckBy } from "../larva/harm.ts";
import type { Sim } from "../sim.ts";
import { ARENA, GUESTS } from "../tuning.ts";
import type { LongGuest } from "../types.ts";
import { stopThrow, tell } from "./common.ts";

const W = ARENA.HALF_WIDTH;

/** Head, then forty units of slippers, then a tail. Nothing gets past while any of him is there. */
export function stepLongGuest(sim: Sim, g: LongGuest, dt: number): void {
  const { larva: l } = sim;
  const { BODY, LOOKING, SPEED, WARN } = GUESTS.LONG;
  if (!g.awake) {
    if (g.y - l.y >= (g.lost ? LOOKING : 16)) return;
    g.awake = true;
    tell(sim, g, "warns");
    return;
  }
  const was = g.clock;
  g.clock += dt;
  if (was < WARN && g.clock >= WARN) tell(sim, g, "acts");
  // From the wall he came out of: how far his head has got, and his tail.
  const head = Math.max(0, g.clock - WARN) * SPEED;
  const a = g.side * (W - Math.max(0, head - BODY));
  const b = g.side * (W - Math.min(2 * W, head));
  g.x0 = Math.min(a, b);
  g.x1 = Math.max(a, b);
  if (head - BODY > 2 * W + 1) {
    g.gone = true;
    // It was not there either. He will just go back and look where he looked before.
    if (g.lost) sim.guests.push({ ...g, id: sim.newId(), side: g.side > 0 ? -1 : 1, clock: 0, age: 0, gone: false, x: -g.x, x0: -g.side * W, x1: -g.side * W });
    return;
  }
  if (head <= 0 || l.x < g.x0 - 0.2 || l.x > g.x1 + 0.2 || Math.abs(l.y - g.y) > 1.2 || l.state === "zip" || l.state === "dead") return;
  if (l.y > g.y) {
    l.y = g.y + 1.2;
    l.vy = Math.max(l.vy, 6);
  } else if (l.invulnerable <= 0 && struckBy(sim, "slippers")) stopThrow(sim, -13);
  else l.y = Math.min(l.y, g.y - 1.2);
}
