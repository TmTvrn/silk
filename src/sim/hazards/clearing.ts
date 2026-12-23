/** Emptying the shaft: her scream does it, the jolt of her landing does some of it, and so do you at speed. */
import { retain } from "../../shared/lists.ts";
import type { Sim } from "../sim.ts";
import { ARENA, LANTERN, THORN } from "../tuning.ts";
import type { Thorn } from "../types.ts";
import { burstLantern } from "./lanterns.ts";

export function sweepShaft(sim: Sim): void {
  sim.bolts = [];
  for (const b of sim.brood) sim.emit({ type: "cut", x: b.x, y: b.y, byLine: false });
  for (const lantern of [...sim.lanterns]) burstLantern(sim, lantern, false);
  sim.brood = [];
  sim.patches = [];
  sim.barriers = [];
  sim.cocoons = [];
  shakeOffThorns(sim);
}

/** Everything clinging to the walls falls off them. */
export function shakeOffThorns(sim: Sim): void {
  for (const n of sim.thorns) shed(sim, n);
  sim.thorns = [];
}

/** A thorn loses the wall. */
export function shed(sim: Sim, { side, y }: Thorn): void {
  sim.emit({ type: "shed", x: side * ARENA.HALF_WIDTH, y, side });
}

/** What a hard fling goes straight through. */
export function smashThrough(sim: Sim): void {
  const { larva: l, lanterns, thorns } = sim;
  if (lanterns.length > 0) {
    for (const b of [...lanterns]) if (Math.hypot(b.x - l.x, b.y - l.y) < LANTERN.RADIUS + 0.7) burstLantern(sim, b, true);
  }
  retain(thorns, (n) => {
    if (ARENA.HALF_WIDTH - n.side * l.x > THORN.DEPTH + 0.4 || Math.abs(n.y - l.y) > THORN.HALF_HEIGHT + 0.6) return true;
    shed(sim, n);
    return false;
  });
}
