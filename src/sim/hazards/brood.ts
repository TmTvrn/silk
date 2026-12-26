/** Her young, letting themselves down on threads. A taut line cuts them, and so do you at speed. */
import { retain } from "../../shared/lists.ts";
import { clamp } from "../../shared/math.ts";
import { struckBy } from "../larva/harm.ts";
import type { Sim } from "../sim.ts";
import { ARENA, BROOD, LARVA, LINE } from "../tuning.ts";
import type { Brood } from "../types.ts";

export function stepBrood(sim: Sim, dt: number): void {
  if (sim.brood.length === 0) return;
  const { larva: l } = sim;
  // In a duel they let themselves down to you; on a climb you come up to them.
  const fall = sim.phase === "duel" ? BROOD.FALL_SPEED + sim.scrollV * 0.12 : sim.scrollV;
  const taut = l.state === "cling" && l.tension >= LINE.TAUT;
  retain(sim.brood, (b) => {
    b.age += dt;
    b.y -= fall * dt;
    b.x += Math.cos(b.age * 1.6 + b.sway) * 0.7 * dt;
    const byLine = taut && lineCuts(sim, b);
    const d = Math.hypot(b.x - l.x, b.y - l.y);
    const rushing = l.state === "fling" || (l.state === "soar" && l.power >= LINE.TAUT) || l.state === "zip";
    if (byLine || (rushing && d < 1.6)) {
      sim.stats.cuts++;
      sim.emit({ type: "cut", x: b.x, y: b.y, byLine });
      return false;
    }
    const touching = l.state !== "hauled" && l.state !== "bite" && l.invulnerable <= 0 && d < BROOD.RADIUS + LARVA.RADIUS * 0.8;
    if (touching && struckBy(sim, "brood")) return false;
    return b.y > ARENA.CULL_Y;
  });
}

/** Is it on the line between you and her, and not just on you? */
function lineCuts({ larva: l, mouth }: Sim, b: Brood): boolean {
  const ex = mouth.x - l.x;
  const ey = mouth.y - l.y;
  const u = clamp(((b.x - l.x) * ex + (b.y - l.y) * ey) / (ex * ex + ey * ey), 0, 1);
  return Math.hypot(b.x - l.x - ex * u, b.y - l.y - ey * u) < LINE.CUT_RADIUS && u > 0.06;
}
