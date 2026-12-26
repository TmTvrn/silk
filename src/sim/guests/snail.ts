/** The Snail, who had taken a room for the season. The harder you run into him, the further up he goes, and you with him. */
import { retain } from "../../shared/lists.ts";
import { takeHold } from "../larva/state.ts";
import { chargeOf } from "../larva/charge.ts";
import type { Sim } from "../sim.ts";
import { GUESTS } from "../tuning.ts";
import type { Snail } from "../types.ts";
import { EDGE, foil, stopThrow, tell } from "./common.ts";

const { FUSS, SHOVE, SPEED } = GUESTS.SNAIL;

export function stepSnail(sim: Sim, g: Snail, dt: number): void {
  const { larva: l } = sim;
  g.fuss = Math.max(0, g.fuss - dt);
  if (g.push > 0) slide(sim, g, dt);
  retain(sim.thorns, (n) => n.side !== g.side || Math.abs(n.y - g.y) > 3);
  if (l.lanternId === g.id) return;
  const off = l.y - g.y;
  if (Math.abs(l.x - g.side * EDGE) >= 6.2 || off > 2.2 || off < -2.6 || l.state === "zip" || l.state === "dead") return;
  if (l.state === "soar" && off < 0) {
    const charge = chargeOf(l.power);
    if (charge === 0) {
      tell(sim, g, "bumped");
      stopThrow(sim, -9);
      return;
    }
    g.push = SHOVE[charge];
    tell(sim, g, "acts");
    takeHold(sim, g.side, g.id);
  } else if (l.state === "air" && sim.control.lastDir === g.side && g.shy <= 0 && l.slime === 0 && off < 0) {
    takeHold(sim, g.side, g.id);
    sim.emit({ type: "latch", x: l.x, y: l.y, side: g.side });
  } else if (g.push <= 0 && l.state !== "cling") {
    l.y = off > 0 ? Math.max(l.y, g.y + 2.2) : g.y - 2.6;
    if (off <= 0 && l.y < -7.5) sim.shut.pressed = true;
  }
}

/** Up the wall, and through whatever is fixed to it. */
function slide(sim: Sim, g: Snail, dt: number): void {
  const by = Math.min(g.push, SPEED * dt);
  g.push -= by;
  g.fuss = FUSS;
  // The top of a good shove. He has not been this far up since the spring.
  if (g.push <= 0 && sim.larva.lanternId === g.id) tell(sim, g, "outdone");
  g.y += by;
  // Monsieur Mantel bows, and goes on bowing. The Colonel has been waiting for that table since the spring.
  for (const n of sim.guests) {
    if (n.kind !== "maitre" || n.gone || n.side !== g.side || Math.abs(n.y - g.y) > 2.8) continue;
    tell(sim, g, "outdone", "maitre");
    foil(sim, n);
  }
  for (const b of sim.barriers) {
    if (Math.abs(b.y - g.y) > 2.2) continue;
    const was = b.x1 - b.x0;
    if (g.side < 0 && b.x0 < -9) b.x0 = -4;
    if (g.side > 0 && b.x1 > 9) b.x1 = 4;
    if (b.x1 - b.x0 === was) continue;
    b.kind = "beam";
    sim.emit({ type: "crush", x: g.side * 7, y: b.y });
  }
  retain(sim.barriers, (b) => b.x1 - b.x0 > 0.5);
  if (sim.larva.lanternId === g.id && g.y > -1) sim.shaft.momentum = Math.max(sim.shaft.momentum, 40);
}
