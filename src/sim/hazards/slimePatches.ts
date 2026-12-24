/** What missed you stays on the wall and comes down with it. */
import { retain } from "../../shared/lists.ts";
import { glueToWall } from "../larva/slime.ts";
import type { Sim } from "../sim.ts";
import { ARENA, SLIME } from "../tuning.ts";

export function stepSlimePatches(sim: Sim, dt: number): void {
  const { larva: l } = sim;
  retain(sim.patches, (p) => {
    p.age += dt;
    p.y -= sim.scrollV * dt;
    const onIt = l.state === "cling" && !l.lanternId && l.side === p.side && Math.abs(p.y - l.y) < SLIME.PATCH_RADIUS;
    if (onIt && l.slime === 0 && p.age > 0.25) {
      glueToWall(sim);
      return false;
    }
    return (p.age < SLIME.PATCH_LIFETIME || p.y > 0) && p.y > ARENA.CULL_Y;
  });
}
