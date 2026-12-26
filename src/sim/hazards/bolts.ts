/** Her spit in flight. It wraps you, or it stops on a lantern, or it stays where it met the wall. */
import { retain } from "../../shared/lists.ts";
import { wrapInSlime } from "../larva/slime.ts";
import type { Sim } from "../sim.ts";
import { ARENA, LANTERN, LARVA, LINE, SPIT } from "../tuning.ts";
import type { Dir } from "../types.ts";

export function stepBolts(sim: Sim, dt: number): void {
  const { larva: l } = sim;
  retain(sim.bolts, (b) => {
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const hittable = (l.state === "air" || l.state === "cling" || l.state === "tumble" || (l.state === "soar" && l.power < LINE.TAUT)) && l.invulnerable <= 0;
    if (hittable && Math.hypot(b.x - l.x, b.y - l.y) < SPIT.RADIUS + LARVA.RADIUS) {
      sim.emit({ type: "splat", x: b.x, y: b.y });
      wrapInSlime(sim);
      return false;
    }
    const lantern = sim.lanterns.find((n) => Math.hypot(b.x - n.x, b.y - n.y) < LANTERN.RADIUS + 0.3);
    if (lantern) {
      // Cover, of a kind.
      sim.emit({ type: "splat", x: b.x, y: b.y });
      lantern.vy -= 7;
      return false;
    }
    if (Math.abs(b.x) > ARENA.HALF_WIDTH - 0.2) {
      const side: Dir = b.x > 0 ? 1 : -1;
      const x = side * ARENA.HALF_WIDTH;
      sim.emit({ type: "splat", x, y: b.y });
      sim.patches.push({ id: sim.newId(), x, y: b.y, side, age: 0 });
      return false;
    }
    return b.age < SPIT.LIFETIME && b.y > ARENA.CULL_Y && b.y < 32;
  });
}
