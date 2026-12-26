import { approach } from "../../shared/math.ts";
import { hurt } from "../larva/harm.ts";
import type { Sim } from "../sim.ts";
import { GUESTS, LINE } from "../tuning.ts";
import type { GuestKind, Maitre } from "../types.ts";
import { atSpeed, heldGuest, moving, overLanding, stopThrow, tell } from "./common.ts";

/** On the third beat everyone looks up at the big light, and he is no better than anyone. */
const looksUp = (sim: Sim, g: Maitre): boolean => sim.guests.some((n) => n.kind === "chandelier" && n.beat === 2 && Math.abs(n.y - g.y) < 30);

/** Nor can he take his eyes off the Colonel, once the Colonel has begun to move. */
const bowsTo = (sim: Sim, g: Maitre): boolean => sim.guests.some((n) => n.kind === "snail" && n.fuss > 0 && Math.abs(n.y - g.y) < 14);

/** Holding still, you are furniture. */
export function stepMaitre(sim: Sim, g: Maitre, dt: number): void {
  const { larva: l } = sim;
  const { FOLD, STRIKE } = GUESTS.MAITRE;
  const off = l.y - g.y;
  const seen = moving(l) && l.invulnerable <= 0;
  // A tight line under him is somebody about to go by, and he can see it coming as well as you can.
  const eager = g.mood === "still" && !looksUp(sim, g) && !bowsTo(sim, g) && l.state === "cling" && l.tension >= LINE.TAUT && off < 1 && off > -16;
  g.watches = approach(g.watches, eager ? 1 : 0, dt * 4);
  const caught = (): void => {
    // The one at the door only sees you back to your place. After him you have been told.
    if (overLanding(sim, g) || hurt(sim, "maitre")) stopThrow(sim, -20);
  };
  const goneBy = (by?: GuestKind): void => {
    if (g.passed) return;
    g.passed = true;
    tell(sim, g, "outdone", by);
  };
  const fold = (): void => {
    g.mood = "folds";
    g.clock = FOLD;
  };
  if (g.mood === "folds") {
    // While his hands are full, anybody could walk by. Somebody has.
    if (off > 2.5 && l.invulnerable <= 0) goneBy();
    g.clock -= dt;
    if (g.clock <= 0) g.mood = "still";
    return;
  }
  if (g.mood === "still") {
    const up = looksUp(sim, g);
    // Or while he has his head back, or is bowing to an old customer who happens to have you on him.
    if (off > 1.5 && off < 9) {
      if (up) goneBy("chandelier");
      else if (heldGuest(sim)?.kind === "snail" || bowsTo(sim, g)) goneBy("snail");
    }
    if (up || bowsTo(sim, g)) return;
    if (l.state === "soar" && off > -0.8 && off < 2 && l.invulnerable <= 0) {
      tell(sim, g, "acts");
      fold();
      caught();
    } else if (seen && !atSpeed(l) && off > -10 && off < 1) {
      // Somebody coming at speed he waits for, and has. It is dawdlers he cannot resist, and they are what he can be fooled with.
      g.mood = "strikes";
      g.clock = STRIKE;
      tell(sim, g, "warns");
    }
    return;
  }
  g.clock -= dt;
  if (g.clock > 0) return;
  tell(sim, g, "acts");
  fold();
  if (seen && off > -11 && off < 6 && !bowsTo(sim, g)) caught();
}
