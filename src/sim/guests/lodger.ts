import { clamp } from "../../shared/math.ts";
import { hurt } from "../larva/harm.ts";
import type { Sim } from "../sim.ts";
import { GUESTS } from "../tuning.ts";
import type { Chandelier, Guest, Lodger } from "../types.ts";
import { atSpeed, EDGE, foil, onWall, tell } from "./common.ts";

export function stepLodger(sim: Sim, g: Lodger, dt: number): void {
  const { larva: l } = sim;
  const { BITE, JUMP, STAY } = GUESTS.LODGER;
  if (!g.awake) {
    if (g.y - l.y > 9) return;
    g.awake = true;
    g.age = 0;
    if (onWall(l) && l.side !== 0) g.side = l.side > 0 ? -1 : 1;
    tell(sim, g, "stirs");
  }
  if (g.swings > 0) {
    swing(sim, g, dt);
    return;
  }
  // Coming up on another one, thrown or not: after them.
  if (atSpeed(l) && g.jump <= 0 && l.vy > 12) reachForLight(sim, g);
  const letter = g.light ? sim.guests.find((n) => n.id === g.light && n.kind === "letter") : undefined;
  if (letter) g.y += clamp(letter.y - g.y, -90 * dt, 90 * dt);
  else g.y += clamp(l.y - g.y, -90 * dt, 90 * dt) + (Math.abs(l.y - g.y) < 3 ? sim.scrollV * dt : 0);
  if (g.jump > 0) {
    g.jump -= dt;
    g.x = g.side * EDGE * (1 - (2 * Math.max(0, g.jump)) / JUMP);
    const under = sim.guests.some((b) => b.kind === "gate" && b.open < 0.9 && Math.abs(b.y - g.y) < 1.2 && g.x > b.x0 && g.x < b.x1);
    const tricked = sim.barriers.some((b) => Math.abs(b.y - g.y) < 1.2 && g.x > b.x0 && g.x < b.x1) ||
      sim.brood.some((b) => Math.hypot(b.x - g.x, b.y - g.y) < 1.5) ||
      // Let go under a gate, and it comes down on whoever is crossing.
      under ||
      sim.shuttles.some((b) => b.wait <= 0 && Math.abs(b.y - g.y) < 1.4 && Math.abs(b.x - g.x) < 2.2);
    if (tricked) {
      foil(sim, g, under ? "gate" : undefined);
      return;
    }
  } else g.x = g.side * EDGE;
  if (letter && g.jump <= 0 && sitsOn(sim, g, letter, dt)) return;
  if (g.age > STAY) {
    g.gone = true;
    tell(sim, g, "leaves");
    return;
  }
  if (g.jump > 0 || !onWall(l) || l.side !== g.side) {
    g.bite = 0;
    return;
  }
  if (g.bite === 0) tell(sim, g, "warns");
  g.bite += dt;
  if (g.bite <= BITE) return;
  g.bite = 0;
  hurt(sim, "lodger");
  cross(sim, g);
}
/** They have the letter you were holding: it was the one wall with nobody on it. If it comes on under them, that is that; if it does not, they are up and after you again. */
function sitsOn(sim: Sim, g: Lodger, letter: Guest, dt: number): boolean {
  if (letter.kind === "letter" && letter.light === "lit") {
    foil(sim, g, "letter");
    // And the whole sign goes with them, for a while.
    for (const n of sim.guests) if (n.kind === "letter") n.age = -n.id * GUESTS.LETTER.APART - GUESTS.LETTER.FUSED;
    return true;
  }
  g.sits -= dt;
  if (g.sits <= 0) g.light = 0;
  return g.sits > 0;
}
/** The next light above a place, near enough to be jumped for. */
const lightOver = (sim: Sim, y: number): Chandelier | undefined => {
  let next: Chandelier | undefined;
  for (const n of sim.guests) if (n.kind === "chandelier" && !n.gone && n.y > y + 1 && n.y < y + GUESTS.LODGER.LIGHT && n.y < (next?.y ?? Infinity)) next = n;
  return next;
};
function reachForLight(sim: Sim, g: Lodger): boolean {
  const light = lightOver(sim, sim.larva.y);
  if (!light) return false;
  g.light = light.id;
  g.swings = GUESTS.LODGER.SWINGS;
  g.jump = g.bite = 0;
  tell(sim, g, "acts");
  return true;
}
/** Hanging from a light, which tips it. They can't hold on to it for long; but if you go by, they go on ahead of you to the next. */
function swing(sim: Sim, g: Lodger, dt: number): void {
  const { larva: l } = sim;
  const { JUMP, SPRING, SWINGS } = GUESTS.LODGER;
  let light = sim.guests.find((n) => n.id === g.light && n.kind === "chandelier" && !n.gone);
  // On your way through: out of your way, and it goes on swinging for a moment after them.
  if (light?.kind === "chandelier" && l.y > light.y - (l.state === "soar" ? 4 : -1)) {
    if (light.hung > 0) light.hung = 0.5;
    light = lightOver(sim, light.y);
    if (light) {
      g.light = light.id;
      g.swings = SWINGS;
    }
  }
  if (light?.kind !== "chandelier" || g.swings <= dt) {
    // Down on to whichever wall you have not got.
    if (l.side !== 0) g.side = l.side > 0 ? -1 : 1;
    g.swings = g.age = 0;
    g.jump = JUMP / 2;
    return;
  }
  const [dx, dy] = [light.x - g.x, light.y - 1.7 - g.y];
  const far = Math.hypot(dx, dy);
  const by = Math.min(1, (SPRING * dt) / Math.max(far, 0.01));
  g.x += dx * by;
  g.y += dy * by;
  // It has begun to tip before they are quite there: you are never thrown on to a light that somebody is on their way to.
  if (light.hung === 0) tell(sim, light, "bumped", "lodger");
  light.hung = Math.max(light.hung, 0.12);
  if (far > 1.5) return;
  // Nobody lets go of anything with somebody coming at them at that speed.
  if (!atSpeed(l)) g.swings -= dt;
}
/** To the other wall. They go when you go: unless there is a light on over your heads, which nobody could sleep under. They go for that. */
export function cross(sim: Sim, g: Lodger): void {
  if (!g.awake || g.jump > 0 || g.swings > 0) return;
  if (reachForLight(sim, g)) return;
  g.side = g.side > 0 ? -1 : 1;
  g.jump = GUESTS.LODGER.JUMP;
  g.bite = 0;
  g.light = sim.guests.find((n) => n.kind === "letter" && n.side === g.side && Math.abs(n.y - sim.larva.y) < GUESTS.LETTER.HALF_HEIGHT)?.id ?? 0;
  g.sits = GUESTS.LODGER.SITS;
  tell(sim, g, "acts");
}
