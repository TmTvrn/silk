/** Losing strands, and getting one back. */
import type { Sim } from "../sim.ts";
import { LARVA } from "../tuning.ts";
import type { Hurt } from "../types.ts";
import { setLarvaState } from "./state.ts";

/** Returns whether it landed: you are spared for a while after the last one. */
export function hurt(sim: Sim, by: Hurt): boolean {
  const { larva: l, stats } = sim;
  if (l.invulnerable > 0 || l.state === "dead" || sim.act !== "fight") return false;
  l.slime = 0;
  l.hp--;
  l.invulnerable = LARVA.INVULN;
  l.power = 0;
  stats.hurts++;
  stats.hurtBy[by] = (stats.hurtBy[by] ?? 0) + 1;
  sim.emit({ type: "hurt", by, hp: l.hp, x: l.x, y: l.y });
  sim.freeze = 0.09;
  if (l.hp <= 0) {
    l.vx = -Math.sign(l.x || 1) * 5;
    l.vy = 9;
    setLarvaState(l, "dead");
    sim.slow = 0.35;
    sim.slowTime = 0.9;
    sim.emit({ type: "dead", by });
  } else if (l.state === "cling" || l.state === "fling") {
    l.vx = -Math.sign(l.x || 1) * 10;
    l.vy = 5;
    setLarvaState(l, "air");
  }
  return true;
}

/** Spikes and teeth meet the slime before they meet you. */
export function shieldedBySlime(sim: Sim): boolean {
  const { larva: l } = sim;
  if (l.slime === 0) return false;
  l.slime = 0;
  l.invulnerable = Math.max(l.invulnerable, 0.8);
  sim.emit({ type: "tore", x: l.x, y: l.y, by: "spikes" });
  return true;
}

/** Whatever it was got through to you, or at least to your slime. */
export const struckBy = (sim: Sim, by: Hurt): boolean => shieldedBySlime(sim) || hurt(sim, by);

export function mendStrand(sim: Sim): void {
  const { larva: l } = sim;
  if (l.hp >= l.maxHp || l.hp <= 0) return;
  l.hp++;
  sim.emit({ type: "mend", hp: l.hp });
}
