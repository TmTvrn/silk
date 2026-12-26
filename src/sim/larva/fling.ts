/** Letting go in a duel: straight at her, and what comes of getting there. */
import { clamp, damp } from "../../shared/math.ts";
import { smashThrough } from "../hazards/clearing.ts";
import type { Sim } from "../sim.ts";
import { ARENA, FLING, GUARD, LARVA, WEAVER } from "../tuning.ts";
import type { Dir } from "../types.ts";
import { damageLeg } from "../weaver/damage.ts";
import { wouldCatch } from "../weaver/guard.ts";
import { isLast, lastDamage, lastHit } from "../weaver/last.ts";
import { onThree } from "../weaver/moves.ts";
import { sinkTeeth } from "./bite.ts";
import { chargeOf } from "./charge.ts";
import { lanternNear, leap } from "./cling.ts";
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
  // A loose one does tire, and has time for a lantern on the way.
  const loose = chargeOf(l.power) === 0;
  const to = (loose && lanternNear(sim)) || w;
  const dx = to.x - l.x;
  const dy = to.y - l.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.max(0, Math.hypot(l.vx, l.vy) - (loose ? FLING.LOOSE_DRAG * dt : 0));
  const k = damp(FLING.STEER, dt);
  l.vx += ((dx / d) * speed - l.vx) * k;
  l.vy += ((dy / d) * speed - l.vy) * k;
  l.x += l.vx * dt;
  l.y += l.vy * dt;
  l.x = clamp(l.x, -ARENA.HALF_WIDTH + LARVA.RADIUS, ARENA.HALF_WIDTH - LARVA.RADIUS);
  smashThrough(sim);
  if (to === w && d < WEAVER.HIT_RADIUS) strike(sim, dx / d, dy / d, dir);
  else if (l.stateTime > FLING.MAX_TIME || speed < 8) setLarvaState(l, "air");
}

function strike(sim: Sim, nx: number, ny: number, dir: Dir): void {
  const { larva: l, weaver: w } = sim;
  const { power } = l;
  const fair = couldTell(sim, l.stateTime);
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

  const counter = countering(sim, power, l.stateTime);
  const open = sim.exposed || counter;
  const damage = damageOf(sim, power, l.stateTime);
  sim.emit({ type: "hit", x: w.x - nx * 1.4, y: w.y - ny * 1.4, dx: nx, dy: ny, power, damage, counter, open });
  if (isLast(sim)) lastHit(sim, chargeOf(power));
  if (l.state === "dead") return;
  const caught = damage === 0 && !open && sim.guard.had;
  bounceOff(l, nx, ny, power);
  l.invulnerable = Math.max(l.invulnerable, 0.7);
  if (damage === 0) {
    // No harm done, on either side: you are back on your line, and ready.
    sim.control.zipsLeft = 1;
    sim.freeze = 0.03;
    if (caught) flick(sim);
    return;
  }
  sim.stats.hits++;
  // It was her other side you got past: the leg comes back to where you came from.
  sim.guard.at = l.side;
  if (counter) sim.stats.counters++;
  w.flinch = 1;
  w.vx += nx * 7 * power;
  w.vy += ny * 5 * power;
  sim.freeze = 0.035 + damage * 0.022;
  damageLeg(sim, damage, counter);
  // Bite only what is still there to be bitten.
  const stillThere = sim.phase === "duel" && sim.act === "fight" && sim.weaver.mode !== "shift";
  if (l.instar >= 1 && dir !== 0 && stillThere && !sim.plan.last) sinkTeeth(sim, dir, nx, ny, open);
}

/** She has you by the claws, and sends you across to the other wall. */
function flick(sim: Sim): void {
  const { larva: l } = sim;
  l.vx = -l.side * LARVA.LEAP_VX;
  l.vy = 2;
  sim.stats.caught++;
  sim.emit({ type: "caught", x: l.x, y: l.y, side: l.side });
  // In the waltz she is only turning you: it is what one does with a partner.
  if (sim.weaver.mode === "waltz") return;
  // The first time, on every floor, she only puts you back where you were.
  const { warned } = sim.mind;
  sim.mind.warned = true;
  if (!warned || sim.floor < GUARD.COSTS_FROM) return;
  l.invulnerable = 0;
  hurt(sim, "claws");
}

/** Punish only flings released after the tell was there to read. */
const couldTell = ({ weaver: w }: Sim, ago: number): boolean => w.modeTime - ago > 0.16;

/** She is busy with both hands, and a taut line catches her at it. */
const countering = (sim: Sim, power: number, ago: number): boolean => {
  const { mode } = sim.weaver;
  return (mode === "spitWindup" || mode === "weaveWindup" || mode === "slackWindup" || onThree(sim, ago)) && chargeOf(power) > 0;
};

/**
 * What a throw with this much in it does to her as she is now: one for each step
 * the line has reached, and one more if she is open. Nothing if it is loose, if
 * she is only passing through or out of reach, if her guard is there first, or if
 * it is you who would be hurt.
 * `ago` is how long since you let go.
 */
export function damageOf(sim: Sim, power: number, ago = 0): number {
  const { mode } = sim.weaver;
  const charge = chargeOf(power);
  if (charge === 0 || sim.phase === "climb" || mode === "shift" || mode === "wake" || mode === "enter" || mode === "perch" || mode === "drop") return 0;
  if ((mode === "dropWindup" || mode === "yankWindup") && couldTell(sim, ago)) return 0;
  if (isLast(sim)) return lastDamage(sim, charge);
  if (sim.exposed || countering(sim, power, ago)) return charge + 1;
  const caught = sim.larva.state === "fling" ? sim.guard.had : wouldCatch(sim, sim.larva.side, power);
  return caught ? 0 : charge;
}
