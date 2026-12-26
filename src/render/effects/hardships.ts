/** What keeps coming off things while they are being asked for too much: walls held on to at the speed of a fall, a worm in the sun, a lift on somebody's back, the last strand of a rope. */
import type { Sim } from "../../sim/sim.ts";
import { ARENA } from "../../sim/tuning.ts";
import { isLast } from "../../sim/weaver/last.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import { BONE, GOLD, PALE, RED } from "../palette.ts";
import { singed } from "../weaver/daylight.ts";
import { MORTAR } from "./dust.ts";
import type { Particles } from "./particles.ts";

const SCORCHED: Rgb = [0.34, 0.27, 0.2];
/** Whether something that happens so many times a second happens now. */
const now = (often: number, dt: number): boolean => Math.random() < often * dt;

export function wearAway(sim: Sim, particles: Particles, dt: number): void {
  if (dt <= 0) return;
  const { larva: l, lift } = sim;
  if (sim.phase === "fall" && l.state === "cling") brake(sim, particles, dt);
  if (sim.phase === "cut" && sim.cut.left === 1 && now(9, dt)) {
    particles.spray("silk", 1, sim.weaver.x * 0.55, 2.4 + (Math.random() - 0.5) * 2, Math.random() - 0.5, -0.2, { spread: 1, speed: [0.5, 2], life: 1.4, size: 0.1, colour: BONE, gravity: -2 });
  }
  const sun = singed(sim);
  if (sun > 0.05 && now(12 + 50 * sun, dt)) {
    particles.spray("dust", 1, l.x, l.y - Math.random(), 0.2, 1, { spread: 0.3, speed: [1, 3.4], life: 0.9, size: 0.5 + 0.5 * sun, colour: SCORCHED, gravity: 2, drag: 2 });
    if (now(30, dt * 20 * sun)) particles.spray("spark", 1, l.x, l.y - Math.random(), 0, 1, { spread: 1, speed: [1.5, 5], life: 0.6, size: 0.05, colour: GOLD, gravity: 3, drag: 1.5 });
  }
  if (lift && isLast(sim) && now(sim.weaver.mode === "heaves" || sim.weaver.mode === "leans" ? 22 : 2.5, dt)) {
    const x = (Math.random() * 2 - 1) * 9;
    particles.spray("dust", 1, x, lift.y - 1.4, 0, -1, { spread: 0.2, speed: [1, 4], life: 1.4, size: 0.7, colour: MORTAR, gravity: -5, drag: 1 });
    particles.spray("shard", 1, x, lift.y - 1.4, 0, -1, { spread: 0.4, speed: [0.5, 2], life: 1.3, size: 0.045, colour: MORTAR, gravity: -20, drag: 0.4 });
  }
}

/** Your hands are felt, and that is a wall. All of it goes up past you. */
function brake({ larva: l }: Sim, particles: Particles, dt: number): void {
  const x = l.side * (ARENA.HALF_WIDTH - 0.15);
  const hot = l.tension;
  if (now(42, dt)) particles.spray("spark", 1 + Math.round(hot * 2), x, l.y - Math.random() * 1.5, -l.side * 0.35, 1, { spread: 0.35, speed: [9, 24], life: 0.55, size: 0.055 + 0.03 * hot, colour: mix3(GOLD, mix3(RED, PALE, 0.3), hot * 0.7), gravity: -6, drag: 1.2 });
  if (now(26, dt)) particles.spray("tuft", 1, x, l.y, -l.side * 0.4, 1, { spread: 0.5, speed: [5, 12], life: 0.9, size: 0.15, colour: PALE, gravity: 3, drag: 1.2 });
  if (now(20 + 30 * hot, dt)) particles.spray("dust", 1, x, l.y, -l.side * 0.2, 1, { spread: 0.25, speed: [5, 12], life: 0.8, size: 0.7 + 0.6 * hot, colour: SCORCHED, gravity: 3, drag: 1.4 });
}
