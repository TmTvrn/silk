/** Changes of mode that several of the rules make: what she is doing, and where she goes next. */
import type { Sim } from "../sim.ts";
import { DROP, WEAVER } from "../tuning.ts";
import type { WeaverMode } from "../types.ts";

export function setWeaverMode(sim: Sim, mode: WeaverMode, length = 0): void {
  const { weaver: w } = sim;
  w.mode = mode;
  w.modeTime = 0;
  w.modeLength = length;
  w.aimLocked = false;
  w.fromY = w.y;
}

/** Between attacks she picks a new place, goes to it, and plants herself there. */
export function goProwl(sim: Sim, atLeast = 0): void {
  if (sim.phase === "climb") {
    setWeaverMode(sim, "away");
    return;
  }
  const { weaver, mind, rng } = sim;
  const [lo, hi] = sim.plan.rest;
  const posts = WEAVER.POSTS.filter((p) => Math.abs(p - weaver.x) > 1.6);
  mind.post = rng.pick(posts.length ? posts : WEAVER.POSTS);
  setWeaverMode(sim, "prowl", Math.max(atLeast, rng.range(lo, hi)));
}

/** Up again, if she is a long way down, and then on with it. */
export function recover(sim: Sim, atLeast = 0): void {
  if (sim.weaver.y < WEAVER.HOME_Y - 4) setWeaverMode(sim, "climbBack", DROP.RETURN_TIME);
  else goProwl(sim, atLeast);
}
