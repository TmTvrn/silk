/** Raw silk. It holds you until you wriggle out of it, and takes the next blow for you if you have not. */
import type { Sim } from "../sim.ts";
import { SLIME } from "../tuning.ts";
import { leaveLantern } from "./cling.ts";
import { setLarvaState } from "./state.ts";

/** Hit by a shot. It carries you off whatever you were holding. */
export function wrapInSlime(sim: Sim): void {
  const { larva: l } = sim;
  if (!coat(sim, false)) return;
  if (l.state === "cling") {
    leaveLantern(sim, false);
    l.vx = -l.side * 7;
    l.vy = -4;
  }
  l.strainTime = 0;
  setLarvaState(l, "air");
}

/** Holding the wall where there is some on it. */
export function glueToWall(sim: Sim): void {
  coat(sim, true);
}

function coat(sim: Sim, wall: boolean): boolean {
  const { larva: l } = sim;
  if (l.state === "dead" || l.state === "hauled" || l.state === "bite" || (l.slime > 0 && l.slimeTime < 0.3)) return false;
  if (l.slime === 0) sim.stats.slimed++;
  l.slime = l.slime > 0 ? Math.min(SLIME.MAX_WRIGGLES, l.slime + SLIME.MORE_WRIGGLES) : SLIME.WRIGGLES;
  l.slimeTime = 0;
  sim.emit({ type: "slimed", x: l.x, y: l.y, wall });
  return true;
}

export function wriggle(sim: Sim): void {
  const { larva: l } = sim;
  l.slime--;
  sim.emit({ type: "wriggle", x: l.x, y: l.y, left: l.slime });
  if (l.slime > 0) return;
  sim.emit({ type: "tore", x: l.x, y: l.y, by: "wriggle" });
  l.strainTime = 0;
  sim.control.leapGrace = SLIME.GRACE;
  if (l.state !== "air") return;
  l.vy = Math.max(l.vy, 7);
  l.invulnerable = Math.max(l.invulnerable, 0.35);
  l.slack = Math.max(l.slack, 0);
}
