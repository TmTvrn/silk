/** Spiked crawlers. They cannot be cut; they own the stretch of wall they are on. */
import { retain } from "../../shared/lists.ts";
import { hurt, shieldedBySlime } from "../larva/harm.ts";
import { knockAway } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { ARENA, LARVA, LINE, THORN } from "../tuning.ts";
import { shed } from "./clearing.ts";

export function stepThorns(sim: Sim, dt: number): void {
  const { larva: l } = sim;
  // They keep still until you are on your way.
  const crawl = sim.phase === "rest" ? 0 : sim.plan.thornCrawl;
  const touchable = l.state === "air" || l.state === "cling" || l.state === "tumble" || (l.state === "soar" && l.power < LINE.TAUT);
  retain(sim.thorns, (n) => {
    n.age += dt;
    n.y -= (sim.scrollV + crawl) * dt;
    const touching = touchable && l.invulnerable <= 0 && !l.lanternId
      && ARENA.HALF_WIDTH - n.side * l.x < THORN.DEPTH + LARVA.RADIUS * 0.6
      && Math.abs(n.y - l.y) < THORN.HALF_HEIGHT + LARVA.RADIUS * 0.6;
    if (touching) {
      if (shieldedBySlime(sim)) {
        shed(sim, n);
        knockAway(l, -n.side);
        return false;
      }
      if (hurt(sim, "thorn")) knockAway(l, -n.side);
    }
    return n.y > ARENA.CULL_Y;
  });
}
