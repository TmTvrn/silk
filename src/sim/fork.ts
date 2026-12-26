import { Rng } from "./rng.ts";
import { Sim } from "./sim.ts";

/** The same moment again, to be played out some other way. Nobody hears what happened before it. */
export function fork(s: Sim): Sim {
  const { events } = s;
  s.events = [];
  const n = Object.setPrototypeOf(structuredClone(s), Sim.prototype) as Sim;
  Object.setPrototypeOf(n.rng, Rng.prototype);
  s.events = events;
  return n;
}
