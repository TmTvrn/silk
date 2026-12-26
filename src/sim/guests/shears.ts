import { clamp } from "../../shared/math.ts";
import { hurt } from "../larva/harm.ts";
import { snap } from "../larva/rescue.ts";
import type { Sim } from "../sim.ts";
import { GUESTS, LINE } from "../tuning.ts";
import type { Shears } from "../types.ts";
import { atSpeed, foil, inSight, lineNear, lineX, near, tell } from "./common.ts";

export function stepShears(sim: Sim, g: Shears, dt: number): void {
  const { larva: l } = sim;
  const { RAIL, REACH, SPEED } = GUESTS.SHEARS;
  // For a tight thread she will go as far as her rail does. For a thread with a good sheet across it she will cross the room, and does not wait to be asked.
  // And for what ate the last one, she would cross the street.
  // And for somebody trailing a lace across it.
  const sheet = sim.guests.some((n) => !n.gone && ((n.kind === "sheet" && Math.abs(n.y - g.y) < 5) || (n.kind === "silverfish" && n.on) || (n.kind === "longGuest" && n.lost && n.x1 > n.x0 && Math.abs(n.y - g.y) < 5)));
  const comes = l.state === "cling" && (sheet || l.tension >= LINE.TAUT) && g.y > l.y + 1.2 && g.y < sim.mouth.y && inSight(g);
  const at = lineX(sim, g.y);
  if (g.blades < 0) g.blades = Math.min(0, g.blades + dt);
  else if (comes && (sheet || Math.abs(at - g.home) < RAIL + 1)) {
    const fastest = (sheet ? 2 : 1) * SPEED * dt;
    const step = clamp(at - g.x, -fastest, fastest);
    if (step !== 0) g.side = step < 0 ? -1 : 1;
    g.x += step;
    if (Math.abs(at - g.x) >= REACH) g.blades = Math.max(0, g.blades - dt * 3.6);
  } else g.blades = Math.max(0, g.blades - dt * 3.6);
  if (atSpeed(l) && near(sim, g, 1.6)) foil(sim, g);
  else if (l.state !== "soar" && near(sim, g, 1.4)) hurt(sim, "shears");
}
/** They close on a tight line. Cloth in the way of the blades is cut first: it is what they are for. Returns true if the line went. */
export function trim(sim: Sim, g: Shears, dt: number): boolean {
  const { CLOSE, REACH, REST, SPITE } = GUESTS.SHEARS;
  if (g.blades < 0 || !inSight(g) || sim.larva.tension < LINE.TAUT || !lineNear(sim, g.x, g.y, REACH)) return false;
  if (g.blades === 0) tell(sim, g, "warns");
  const pest = sim.guests.find((n) => n.kind === "silverfish" && n.on && !n.gone);
  g.blades += dt / (pest ? SPITE : CLOSE);
  if (g.blades <= 1) return false;
  g.blades = -REST;
  tell(sim, g, "acts");
  // The thread can wait. She has been after him ever since the pillowcases.
  if (pest) {
    foil(sim, pest, "shears");
    return false;
  }
  // And whoever is dawdling through it. She has never been able to tell where he stops and the hem begins.
  const work = sim.guests.filter((n) => Math.abs(n.y - g.y) < 5 && (n.kind === "sheet" || n.kind === "cloth" || (n.kind === "longGuest" && n.awake && n.x0 < g.x && n.x1 > g.x)));
  if (work.length) {
    for (const n of work) foil(sim, n, "shears");
    return false;
  }
  snap(sim);
  return true;
}
