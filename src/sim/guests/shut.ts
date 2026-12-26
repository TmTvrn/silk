/** Things that are closed: you cannot go through them, she cannot haul you through them, and she does not wait for ever. */
import { hurt } from "../larva/harm.ts";
import { wrapInSlime } from "../larva/slime.ts";
import type { Sim } from "../sim.ts";
import { ARENA, SHUT, SLIME } from "../tuning.ts";
import type { Cloth, Guest, Sheet } from "../types.ts";
import { lineCutting, onWall, stopThrow, tell } from "./common.ts";

/** Your head against something shut. */
export interface ShutState {
  /** As of this step, and for how many seconds. */
  pressed: boolean;
  time: number;
  /** She has hauled you through one already. She only does that once. */
  helped: boolean;
}
export const createShut = (): ShutState => ({ pressed: false, time: 0, helped: false });

const CLOSES: ReadonlySet<Guest["kind"]> = new Set(["gate", "sheet", "cloth", "cradles", "longGuest", "chandelier"]);

/** This near under something shut, on a wall in the Cellar, is as good as touching it. */
const CREEPS = 1.8;

function press(sim: Sim): void {
  if (sim.larva.y < -7.5) sim.shut.pressed = true;
}

/** Solid from x0 to x1: from below it stops you, and from above it holds you up. */
export function lid(sim: Sim, g: Guest, x0: number, x1: number): void {
  const { larva: l } = sim;
  if (l.state === "dead" || l.x < x0 - 0.2 || l.x > x1 + 0.2) return;
  // Down a wall you slip away from it as slowly as it comes after you, and it would never quite touch you. In the dark you would wait there for ever.
  if (sim.way.slack && onWall(l) && g.y > l.y && g.y - l.y < CREEPS) press(sim);
  if (Math.abs(l.y - g.y) > 0.8) return;
  if (l.y > g.y) {
    l.y = Math.max(l.y, g.y + 0.8);
    return;
  }
  if (l.state === "soar") {
    tell(sim, g, "bumped");
    stopThrow(sim, -9);
  }
  l.y = g.y - 0.8;
  press(sim);
}

/** Past full goes straight through it. Anything less is folded up in it. */
export function intoCloth(sim: Sim, g: Sheet | Cloth): void {
  const { larva: l } = sim;
  if (l.y > g.y) {
    l.y = Math.max(l.y, g.y + 1);
    return;
  }
  if (l.state === "soar" && l.power >= SLIME.OVERFULL) {
    g.gone = true;
    tell(sim, g, "foiled");
    l.vy *= 0.75;
    sim.shaft.momentum *= 0.75;
    return;
  }
  if (l.state === "soar") {
    tell(sim, g, "bumped");
    stopThrow(sim, -7);
    wrapInSlime(sim);
  }
  l.y = g.y - 1;
  press(sim);
}

/** Runs before anything has had the chance to press on you this step. */
export function stepShut(sim: Sim, dt: number): void {
  const { larva: l, shut } = sim;
  // Cutting your way through is not hanging about. In the dark, being on a wall is the only way to be fetched.
  const cutting = sim.guests.some((g) => (g.kind === "sheet" || g.kind === "cloth") && !g.gone && g.y < l.y + 3 && lineCutting(sim, g.y, -ARENA.HALF_WIDTH, ARENA.HALF_WIDTH));
  shut.time = shut.pressed && !cutting
    ? shut.time + dt * (sim.way.slack && onWall(l) ? 0.4 : 1)
    : Math.max(0, shut.time - dt * (cutting ? 4 : 0.5));
  shut.pressed = false;
  if (shut.time <= SHUT.PATIENCE) return;
  shut.time = 0;
  const [what] = sim.guests.filter((g) => CLOSES.has(g.kind) && !g.gone && g.y > l.y - 0.5 && g.y < l.y + 3).sort((a, b) => a.y - b.y);
  if (!what) return;
  hurt(sim, "shut");
  if (sim.floor < SHUT.FIRST_IS_FREE_BELOW && !shut.helped) {
    shut.helped = true;
    what.gone = true;
    tell(sim, what, "foiled");
  } else l.vy = -12;
}
