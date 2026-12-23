/** Caught by a yank: straight up the line and into her mouth. */
import type { Sim } from "../sim.ts";
import { YANK } from "../tuning.ts";
import { setWeaverMode } from "../weaver/state.ts";
import { hurt } from "./harm.ts";
import { setLarvaState } from "./state.ts";

export function startHaul(sim: Sim): void {
  sim.larva.power = 0;
  setLarvaState(sim.larva, "hauled");
  setWeaverMode(sim, "yank");
}

export function stepHauled(sim: Sim, dt: number): void {
  const { larva: l, mouth } = sim;
  const dx = mouth.x - l.x;
  const dy = mouth.y - l.y;
  const d = Math.hypot(dx, dy) || 1;
  l.vx = (dx / d) * YANK.HAUL_SPEED;
  l.vy = (dy / d) * YANK.HAUL_SPEED;
  l.x += l.vx * dt;
  l.y += l.vy * dt;
  if (d >= YANK.BITE_RADIUS && l.stateTime <= 0.8) return;
  setLarvaState(l, "air");
  sim.emit({ type: "bite" });
  hurt(sim, "yank");
  if (l.hp > 0) {
    l.vx = -(dx / d) * 10;
    l.vy = -17;
  }
}
