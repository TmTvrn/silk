/** Emptying the shaft: her scream does it, the jolt of her landing does some of it, and so do you at speed. */
import { retain } from "../../shared/lists.ts";
import type { Sim } from "../sim.ts";
import { ARENA, LANTERN, LINE, THORN } from "../tuning.ts";
import type { Lantern, Thorn } from "../types.ts";
import { burstLantern } from "./lanterns.ts";

export function sweepShaft(sim: Sim): void {
  sim.bolts = [];
  for (const b of sim.brood) sim.emit({ type: "cut", x: b.x, y: b.y, byLine: false });
  for (const lantern of [...sim.lanterns]) burstLantern(sim, lantern, false);
  sim.brood = [];
  sim.patches = [];
  sim.barriers = [];
  sim.cocoons = [];
  sim.shuttles = [];
  sim.guests = [];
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

/** What you go straight through at speed: lanterns always, and thorns if the line was taut. */
export function smashThrough(sim: Sim): void {
  const { larva: l, lanterns, thorns } = sim;
  const taut = l.power >= LINE.TAUT;
  if (lanterns.length > 0) {
    for (const b of [...lanterns]) {
      const dx = b.x - l.x;
      const d = Math.hypot(dx, b.y - l.y) || 1;
      if (d > LANTERN.RADIUS + 0.7) continue;
      if (taut) burstLantern(sim, b, true);
      // The one you have just let go of loosely is none the worse for it.
      else if (b.shyTime <= 0) {
        if (b.armour === 0 || (-dx / d) * b.armour <= LANTERN.ARMOUR_ARC) burstLantern(sim, b, true);
        else glanceOff(sim, b);
      }
    }
  }
  if (!taut) return;
  retain(thorns, (n) => {
    if (ARENA.HALF_WIDTH - n.side * l.x > THORN.DEPTH + 0.4 || Math.abs(n.y - l.y) > THORN.HALF_HEIGHT + 0.6) return true;
    shed(sim, n);
    return false;
  });
}

/** Not hard enough for its armour: it bobs away, and you go by. */
function glanceOff({ larva: l }: Sim, b: Lantern): void {
  b.shyTime = LANTERN.SHY_TIME;
  b.roosting = false;
  b.vy += l.vy * 0.4;
  b.x -= b.armour * 0.5;
  l.vx += b.armour * 9;
  l.invulnerable = Math.max(l.invulnerable, 0.35);
}
