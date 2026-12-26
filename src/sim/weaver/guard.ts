/** One of her legs follows you, claws out. Throw before it reaches your wall, or while she needs it for something else. */
import { clamp } from "../../shared/math.ts";
import { chargeOf } from "../larva/charge.ts";
import type { Sim } from "../sim.ts";
import { ARENA, GUARD, WALTZ } from "../tuning.ts";
import type { Dir, WeaverMode } from "../types.ts";
import { onThree } from "./moves.ts";

export interface Guard {
  /** Where the leg is, from -1, the left wall, to 1. */
  at: number;
  /** As you let go: she had you. What you saw then is what counts, not where the leg has got to by the time you are there. */
  had: boolean;
}
export const createGuard = (): Guard => ({ at: 0, had: false });

/** It takes all her legs to do these. */
const NEEDS_IT: ReadonlySet<WeaverMode> = new Set([
  "spitWindup", "weaveWindup", "dropWindup", "yankWindup", "drop", "dropped", "stagger", "bitten", "enter",
  "slackWindup", "slack", "waltz", "embraceWindup", "embrace", "swallow"
]);
export const guarding = (sim: Sim): boolean => sim.phase === "duel" && sim.act === "fight" && !sim.plan.last && !NEEDS_IT.has(sim.weaver.mode);

/** Whether the leg is over this wall. */
export const covers = ({ guard }: Sim, side: Dir): boolean => side !== 0 && guard.at * side >= GUARD.COVERS;
/** Seconds before it will be over this wall, if you are on it. */
export const reaches = (sim: Sim, side: Dir): number =>
  Math.max(0, ((GUARD.COVERS - sim.guard.at * side) * (GUARD.ACROSS[sim.floor] ?? 1)) / 2);

export function stepGuard(sim: Sim, dt: number): void {
  const { guard: g, larva: l } = sim;
  if (sim.phase !== "duel" || sim.act !== "fight") {
    g.at = 0;
    g.had = false;
    return;
  }
  if (!guarding(sim)) {
    g.at *= Math.exp(-6 * dt);
    return;
  }
  const to = l.state === "cling" ? l.side : Math.abs(l.x) > ARENA.HALF_WIDTH * 0.35 ? Math.sign(l.x) : g.at;
  const step = (2 / (GUARD.ACROSS[sim.floor] ?? 1)) * dt;
  const had = covers(sim, l.side);
  g.at += clamp(to - g.at, -step, step);
  if (!had && l.state === "cling" && covers(sim, l.side)) sim.emit({ type: "guard", side: l.side });
}

/** Would she catch a throw from this wall as she is now? A loose one is not worth her trouble. In the waltz both her arms are up, on every beat but the last. */
export const wouldCatch = (sim: Sim, side: Dir, power: number): boolean =>
  chargeOf(power) > 0 && (sim.weaver.mode === "waltz" && sim.weaver.modeTime > WALTZ.UPBEAT ? !onThree(sim) : guarding(sim) && covers(sim, side));
