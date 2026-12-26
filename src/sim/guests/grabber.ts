import { clamp } from "../../shared/math.ts";
import { setLarvaState } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { GUESTS } from "../tuning.ts";
import type { Grabber } from "../types.ts";
import { lineNear, lineX, moving, near, tell } from "./common.ts";

/** They come for your line, not for you. How many are pulling is how hard you go. */
export function stepGrabber(sim: Sim, g: Grabber, dt: number): void {
  const { larva: l } = sim;
  const { PANICS, REACH, SPEED, TAKES } = GUESTS.GRABBER;
  if (!g.on) {
    const off = g.y - l.y;
    // Not one of them can abide a whistle. They all want to be pulled up at once, and there you are, with a line.
    const boiler = sim.guests.some((n) => n.kind === "kettle" && n.mood === "whistles" && Math.abs(n.y - g.y) < REACH);
    const speed = SPEED * (boiler ? PANICS : 1);
    if (boiler && !g.frightened) {
      g.frightened = true;
      tell(sim, g, "stirs", "kettle");
    }
    if (sim.way.slack && l.state === "cling" && off > 0 && off < REACH) g.home += clamp(lineX(sim, g.y) - g.home, -speed * dt, speed * dt);
    g.x = g.home + Math.sin(g.age * 1.4 + g.id) * 0.5;
    g.clock = g.y - l.y < REACH && lineNear(sim, g.x, g.y, 1.9) ? g.clock + dt : Math.min(0, g.clock + dt);
    if (g.clock > TAKES) {
      g.on = true;
      tell(sim, g, "acts");
    } else if (moving(l) && l.state !== "soar" && near(sim, g, 1.1)) {
      l.vx = (l.x < g.x ? -1 : 1) * 12;
      l.vy = -6;
      tell(sim, g, "bumped");
    }
    return;
  }
  g.y += (sim.scrollV - 3.4) * dt;
  g.x = lineX(sim, g.y);
  if (l.state !== "cling") {
    g.on = false;
    g.home = g.x;
    g.clock = -0.5;
    return;
  }
  if (g.y - l.y >= 1.3) return;
  for (const n of sim.guests) if (n.kind === "grabber" && n.on) n.gone = true;
  tell(sim, g, "bumped");
  l.vx = -l.side * 13;
  l.vy = -8;
  l.tension = 0;
  setLarvaState(l, "tumble");
}
