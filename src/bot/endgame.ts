/** What there is to do once she has stopped fighting: her line, the fall, and her last three legs. */
import { gapNear } from "../sim/hazards/barriers.ts";
import { chargeOf } from "../sim/larva/charge.ts";
import { toward } from "../sim/larva/flight.ts";
import type { Sim } from "../sim/sim.ts";
import { ARENA, LINE, SHADE, SHUTTLE } from "../sim/tuning.ts";
import { shadeHalf } from "../sim/weaver/last.ts";
import type { Dir, WeaverMode } from "../sim/types.ts";
import type { BotMind } from "./mind.ts";
import { FAR } from "./mind.ts";

/** Null when it is none of those, and for the rest of the bot to see to. `mode` is what it takes her to be doing. */
export function endgame(sim: Sim, mind: BotMind, mode: WeaverMode, wx: number, frac: number): Dir | null {
  if (sim.phase === "cut") return saw(sim, mind);
  if (sim.phase === "fall") return plummet(sim);
  if (sim.phase !== "duel" || sim.rescue || sim.larva.slime > 0) return null;
  switch (sim.plan.last) {
    case "truce": return gently(sim, mind, mode === "braced" && frac < 0.66);
    case "loom": return offBeat(sim, mind);
    case "shade": return inHerShade(sim, mind, wx);
    default: return null;
  }
}

/** Tight as it goes, and across; and hold on to whatever you come to. */
function saw({ larva: l }: Sim, mind: BotMind): Dir {
  if (l.state === "cling") return l.tension + l.overfill >= (mind.skill.greed > 0.8 ? 1.1 : LINE.FULL) ? mind.go(-l.side) : l.side;
  if (l.state === "zip") return mind.want;
  return mind.go(l.x > 0 ? 1 : -1);
}

/** Whoever is coming up, or the way through. */
function plummet({ larva: l, cocoons, barriers }: Sim): Dir {
  const who = cocoons.find((c) => !c.open && c.y < l.y);
  const beam = barriers.reduce((m, n) => (n.y < l.y ? Math.max(m, n.y) : m), -FAR);
  if (beam > -FAR && (!who || beam > who.y)) return toward(gapNear(barriers, beam, l.x) - l.x - l.vx * 0.15, 0.7);
  return who ? toward(who.x - l.x - l.vx * 0.15, 0.7) : toward(-l.x - l.vx * 0.2, 1.5);
}

/** Taut and no more, while she has the weight of it. */
function gently({ larva: l }: Sim, mind: BotMind, braced: boolean): Dir {
  if (l.state !== "cling") return mind.want;
  if (l.tension < LINE.TAUT + 0.03) return l.side;
  if (braced && l.tension < LINE.FULL - 0.02) return 0;
  // Too much: over to the other wall with it.
  return l.tension > LINE.FULL - 0.1 && mind.skill.slip < 0.5 ? mind.go(-l.side) : l.side;
}

function offBeat(sim: Sim, mind: BotMind): Dir {
  const { larva: l, last } = sim;
  const dropped = sim.cocoons.find((c) => c.id === last.falling);
  if (dropped) return toward(dropped.x - l.x - l.vx * 0.12, 0.8);
  if (l.state !== "cling") return mind.want;
  const power = l.tension + l.overfill;
  // The wire is tight and so are you.
  const comes = sim.shuttles.reduce((m, n) => (mind.sees(n.id, 0.6) ? Math.min(m, n.wait + (ARENA.HALF_WIDTH - 4) / SHUTTLE.SPEED) : m), FAR);
  if (comes < 0.2 && l.tension > LINE.TAUT - 0.05) return power >= LINE.FULL ? 0 : mind.go(-l.side);
  return chargeOf(power) >= 2 || l.strainTime > LINE.GRIP_TIME * 0.7 ? 0 : l.side;
}

function inHerShade(sim: Sim, mind: BotMind, wx: number): Dir {
  const { larva: l, last, weaver: w } = sim;
  const comes = wx + w.vx * 0.45;
  const burnt = last.sun / (SHADE.BURNS * sim.patience);
  if (l.state !== "cling") {
    const to = Math.abs(comes) > 1.8 && burnt < 0.6 ? Math.sign(comes) * ARENA.HALF_WIDTH : comes;
    return toward(to - l.x - l.vx * 0.1, 0.8);
  }
  const charge = chargeOf(l.tension + l.overfill);
  const leaving = Math.abs(comes - l.x) > shadeHalf(sim);
  if (charge >= 2 || (charge >= 1 && leaving && burnt > 0.3)) return 0;
  return leaving && burnt > 0.6 + mind.skill.slip * 0.3 ? mind.go(-l.side) : l.side;
}
