import { clamp, clamp01 } from "../../shared/math.ts";
import { snap } from "../larva/rescue.ts";
import type { Sim } from "../sim.ts";
import { GUESTS, LINE } from "../tuning.ts";
import type { Silverfish } from "../types.ts";
import { foil, lineX, tell } from "./common.ts";

export function stepSilverfish(sim: Sim, g: Silverfish): void {
  const { larva: l } = sim;
  if (!g.on) {
    if (l.state === "cling" && g.y - l.y < GUESTS.SILVERFISH.REACH) {
      g.on = true;
      g.run = 0;
      tell(sim, g, "stirs");
    } else if (g.y < l.y - 4) g.gone = true;
    return;
  }
  g.y = l.y + (1 - g.run) * 12;
  g.x = lineX(sim, g.y);
}
/** Runs down a tight line, and bites it through when it gets to you. Called while you hold on. Returns true if that was the end of the line. */
export function runDownLine(sim: Sim, g: Silverfish, dt: number): boolean {
  const { larva: l, mouth } = sim;
  if (!g.on) return false;
  // The good sheets are better eating than you are. While there is one in reach he has no time for anybody.
  const sheet = sim.guests.find((n) => n.kind === "sheet" && !n.gone && n.y > l.y + 1 && n.y < l.y + 13);
  if (sheet?.kind === "sheet") {
    g.run += clamp(clamp01(1 - (sheet.y - l.y) / 12) - g.run, -4 * dt, 4 * dt);
    if (l.tension >= LINE.TAUT) sheet.cut += dt / GUESTS.SILVERFISH.EATS;
    if (sheet.cut > 1) {
      foil(sim, sheet, "silverfish");
      g.run = 0;
    }
    return false;
  }
  if (l.tension >= LINE.TAUT) g.run += dt / GUESTS.SILVERFISH.RUN;
  if (g.run < 1) return false;
  g.run = 0.25;
  g.bites++;
  tell(sim, g, "acts");
  l.gripLength = Math.hypot(mouth.x - l.x, mouth.y - l.y) + l.sunk;
  l.tension = 0.15;
  l.overfill = l.strainTime = 0;
  if (g.bites < GUESTS.SILVERFISH.BITES) return false;
  g.gone = true;
  snap(sim);
  return true;
}
/** A tight throw shakes it off. After a loose one it has further to come. */
export function shakeOff(sim: Sim, g: Silverfish, hard: boolean): void {
  if (!g.on) return;
  if (hard) foil(sim, g);
  else g.run = Math.min(g.run, 0.3);
}
