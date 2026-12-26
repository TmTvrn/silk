/** What there is to do once she has stopped fighting: her line, the fall, and her last three legs. */
import { gapNear } from "../sim/hazards/barriers.ts";
import { chargeOf } from "../sim/larva/charge.ts";
import { toward } from "../sim/larva/flight.ts";
import type { Sim } from "../sim/sim.ts";
import { ARENA, CUT, LINE, SHADE, SHUTTLE, SLIME } from "../sim/tuning.ts";
import { shadeHalf, sunBears } from "../sim/weaver/last.ts";
import type { Dir, WeaverMode } from "../sim/types.ts";
import type { BotMind } from "./mind.ts";
import { FAR } from "./mind.ts";

/** Null when it is none of those, and for the rest of the bot to see to. `mode` is what it takes her to be doing. */
export function endgame(sim: Sim, mind: BotMind, mode: WeaverMode, wx: number, frac: number): Dir | null {
  if (sim.phase === "cut") return saw(sim, mind);
  if (sim.phase === "fall") return plummet(sim);
  if (sim.phase !== "duel" || sim.rescue || sim.larva.slime > 0) return null;
  switch (sim.plan.last) {
    case "truce": return mode === "leans" ? shareIt(sim, mind) : gently(sim, mind, mode === "braced" && frac < 0.66);
    case "loom": return offBeat(sim, mind);
    case "shade": return inHerShade(sim, mind, wx);
    default: return null;
  }
}

/** Hold, and across; and hold on to whatever you come to. Those who look down first know how long they have got. */
function saw({ larva: l, cut }: Sim, mind: BotMind): Dir {
  if (l.state === "zip") return mind.want;
  if (l.state !== "cling") return mind.go(l.x > 0 ? 1 : -1);
  const { patience, delay } = mind.skill;
  const looks = patience > 0.2;
  const enough = looks && cut.near > 0.45 ? LINE.TAUT : looks && patience > 0.5 && cut.near < 0.12 && cut.left > 1 ? SLIME.OVERFULL + 0.02 : LINE.FULL;
  return l.tension + l.overfill >= enough && l.stateTime > enough * CUT.FILLS + delay * 0.8 ? mind.go(-l.side) : l.side;
}

/** Whoever is coming up, or the way through. */
function plummet({ larva: l, cocoons, barriers }: Sim): Dir {
  const who = cocoons.find((c) => !c.open && c.y < l.y);
  const beam = barriers.reduce((m, n) => (n.y < l.y ? Math.max(m, n.y) : m), -FAR);
  if (beam > -FAR && (!who || beam > who.y)) return toward(gapNear(barriers, beam, l.x) - l.x - l.vx * 0.15, 0.7);
  return who ? toward(who.x - l.x - l.vx * 0.15, 0.7) : toward(-l.x - l.vx * 0.2, 1.5);
}

/** Taut and no more, while she has the weight of it. */
function gently({ larva: l, last }: Sim, mind: BotMind, braced: boolean): Dir {
  if (l.state !== "cling") return mind.want;
  if (l.tension < LINE.TAUT + 0.03) return l.side;
  if (braced && last.thanks) return 0;
  if (braced && l.tension < LINE.FULL - 0.02) return 0;
  // Too much: over to the other wall with it.
  return l.tension > LINE.FULL - 0.1 && mind.skill.slip < 0.5 ? mind.go(-l.side) : l.side;
}

/** Seconds before even somebody who has not seen it has seen it. */
const SLOW_ON_IT = 1.5;
/** The side that has gone down, and not letting go of it. */
function shareIt({ larva: l, last, weaver: w }: Sim, mind: BotMind): Dir {
  if (last.side === 0) return l.state === "cling" ? l.side : mind.want;
  return l.state === "cling" && l.side !== last.side && w.modeTime < SLOW_ON_IT && !mind.sees(-2000 - last.shifts, 0.7) ? l.side : mind.go(last.side);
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
  const burnt = last.sun / sunBears(sim);
  if (l.state !== "cling") {
    const to = Math.abs(comes) > 1.8 && burnt < 0.35 ? Math.sign(comes) * ARENA.HALF_WIDTH : comes;
    return toward(to - l.x - l.vx * 0.1, 0.8);
  }
  const charge = chargeOf(l.tension + l.overfill);
  const lit = Math.abs(l.x - w.x) > shadeHalf(sim);
  // Burnt this far it goes with what it has, and those with no nerve go sooner than they need to: though nobody loses it the same way for ever.
  // With strands to spare, a good one stays out for as long as it takes to be brave.
  const brave = mind.skill.patience > 0.5 && l.hp > 2;
  const enough = brave ? SHADE.DARES + 0.03 : 0.8 - mind.skill.delay * 0.8 + (mind.sees(-1000 - sim.stats.flings - sim.stats.hurts - 100 * Math.floor(sim.time / 6), 0.6) ? 0 : 0.5);
  if (charge >= 3 || (charge >= 2 && (!lit || burnt > enough))) return 0;
  // She is on her way over with it: another moment will do it.
  const covered = Math.abs(wx + w.vx * 0.25 - l.x) < shadeHalf(sim) && burnt < 0.85;
  if (lit && burnt > enough && !covered && charge >= 1) return 0;
  // Swinging away she tightens it for you, so with nothing in it yet it hangs on a little longer.
  // Unless it has been doing that for a while, in time with her: every so often it holds its nerve.
  const nerve = w.modeTime % 20 > 15 && burnt < 0.97;
  if (lit && burnt > enough + 0.14 && !covered && !nerve) return mind.go(-l.side);
  // Full, and it is only the shade that is keeping you: that is as good as it gets.
  return l.strainTime > LINE.GRIP_TIME * 0.7 ? 0 : l.side;
}
