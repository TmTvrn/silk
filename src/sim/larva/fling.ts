/** Letting go in a duel: straight at her, and what comes of getting there. */
import { clamp, damp } from "../../shared/math.ts";
import { smashThrough } from "../hazards/clearing.ts";
import type { Sim } from "../sim.ts";
import { ARENA, FLING, LARVA, LINE, SLIME, WEAVER } from "../tuning.ts";
import type { Dir } from "../types.ts";
import { damageLeg } from "../weaver/damage.ts";
import { sinkTeeth } from "./bite.ts";
import { leap } from "./cling.ts";
import { hurt } from "./harm.ts";
import { startHaul } from "./hauled.ts";
import { bounceOff, setLarvaState } from "./state.ts";

export function stepFling(sim: Sim, dir: Dir, dt: number): void {
  const { larva: l, weaver: w, control } = sim;
  if (w.mode === "dropWindup" && dir === -l.side && control.releaseTime + l.stateTime < LARVA.SECOND_THOUGHT) {
    leap(sim);
    return;
  }
  // Turned toward her without losing any speed, so it only misses if she moves faster than you do.
  const dx = w.x - l.x;
  const dy = w.y - l.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.hypot(l.vx, l.vy);
  const k = damp(FLING.STEER, dt);
  l.vx += ((dx / d) * speed - l.vx) * k;
  l.vy += ((dy / d) * speed - l.vy) * k;
  l.x += l.vx * dt;
  l.y += l.vy * dt;
  l.x = clamp(l.x, -ARENA.HALF_WIDTH + LARVA.RADIUS, ARENA.HALF_WIDTH - LARVA.RADIUS);
  if (l.power >= LINE.TAUT) smashThrough(sim);
  if (d < WEAVER.HIT_RADIUS) strike(sim, dx / d, dy / d, dir);
  else if (l.stateTime > FLING.MAX_TIME) setLarvaState(l, "air");
}

function strike(sim: Sim, nx: number, ny: number, dir: Dir): void {
  const { larva: l, weaver: w } = sim;
  const { power } = l;
  // Punish only flings released after the tell was there to read.
  const fair = w.modeTime - l.stateTime > 0.16;
  // Bared claws: the one moment she must not be touched.
  if ((w.mode === "dropWindup" && fair) || w.mode === "drop") {
    bounceOff(l, nx, ny, 0.6);
    hurt(sim, "claws");
    return;
  }
  // She already has the line: you only deliver yourself.
  if (w.mode === "yankWindup" && fair) {
    startHaul(sim);
    return;
  }

  const counter = (w.mode === "spitWindup" || w.mode === "weaveWindup") && power >= LINE.TAUT;
  const open = sim.exposed || counter;
  const damage = damageOf(sim, power, open);
  sim.emit({ type: "hit", x: w.x - nx * 1.4, y: w.y - ny * 1.4, dx: nx, dy: ny, power, damage, counter, open });
  bounceOff(l, nx, ny, power);
  l.invulnerable = Math.max(l.invulnerable, 0.7);
  if (damage === 0) {
    sim.freeze = 0.03;
    return;
  }
  sim.stats.hits++;
  if (counter) sim.stats.counters++;
  w.flinch = 1;
  w.vx += nx * 7 * power;
  w.vy += ny * 5 * power;
  sim.freeze = 0.035 + damage * 0.022;
  damageLeg(sim, damage, counter);
  // Bite only what is still there to be bitten.
  const stillThere = sim.phase === "duel" && sim.act === "fight" && sim.weaver.mode !== "shift";
  if (l.instar >= 1 && dir !== 0 && stillThere) sinkTeeth(sim, dir, nx, ny, open);
}

/** A slack line does nothing to her, and nothing does anything while she is only passing through. */
function damageOf(sim: Sim, power: number, open: boolean): number {
  const { mode } = sim.weaver;
  if (power < LINE.TAUT || mode === "shift" || mode === "wake" || mode === "enter") return 0;
  return (power >= SLIME.OVERFULL ? 3 : power >= LINE.FULL ? 2 : 1) + (open ? 2 : 0);
}
