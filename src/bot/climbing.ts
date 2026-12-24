/** On a climb she is out of sight, and the trouble is what is fixed to the shaft. */
import { gapNear } from "../sim/hazards/barriers.ts";
import type { Sim } from "../sim/sim.ts";
import { SHUTTLE_Y, shuttleComes } from "../sim/hazards/shuttles.ts";
import { ARENA, BARRIER, LARVA, LINE, SHUTTLE } from "../sim/tuning.ts";
import type { Barrier, Dir } from "../sim/types.ts";
import { steer, toward, wouldGetAcross, wouldGetThrough } from "../sim/larva/flight.ts";
import type { BotMind } from "./mind.ts";
import { FAR } from "./mind.ts";

/** `thornAbove` is how far off the nearest thorn it has noticed is, up one wall or the other. */
export function climb(sim: Sim, mind: BotMind, thornAbove: (side: Dir) => number): Dir {
  const l = sim.larva;
  const beams = sim.barriers.filter((n) => mind.sees(n.id, 0.35) && n.y > l.y - BARRIER.HALF_HEIGHT - 0.6);
  if (l.state === "soar") return steer(l.x, l.vx, l.y, beams);
  const look: Look = {
    beams, thornAbove,
    over: (x, room) => beams.reduce((m, n) => (x > n.x0 - room && x < n.x1 + room ? Math.min(m, n.y - l.y) : m), FAR),
    swept: (way) => beams.some((n) => sweeps(sim, n, way))
  };
  return fromShuttle(sim, mind, look) ?? (l.state === "cling" ? onTheWall(sim, mind, look) : dangling(sim, mind, look));
}

/** Over it or under it, whichever is nearer, or null if there is none to be out of the way of. */
function fromShuttle(sim: Sim, mind: BotMind, { over }: Look): Dir | null {
  const { larva: l } = sim;
  const { skill } = mind;
  const next = sim.shuttles.reduce((m, n) => {
    const read = SHUTTLE.WARNING * sim.patience - n.wait > skill.delay + 0.1 && mind.sees(n.id, 0.5);
    const t = read ? shuttleComes(n, l.x) : -1;
    return t > -0.1 ? Math.min(m, t) : m;
  }, FAR);
  const off = l.y - SHUTTLE_Y;
  if (next > 1) return null;
  if (l.state === "cling") {
    if (off < -1.1) return next < 0.35 && l.strainTime < LINE.GRIP_TIME * 0.85 ? l.side : null;
    // Going down it already: too low to be worth coming back up.
    if (off < 0.4 && next > 0.25) return l.side;
    mind.up = off < 2;
    return l.side;
  }
  // Nothing to be rolled up into: a wall, then.
  if (over(l.x, 0.8) < 6 && next > 0.4) return null;
  if (next > 0.7) return null;
  mind.up = off < 1.6;
  return 0;
}

interface Look {
  beams: readonly Barrier[];
  thornAbove: (side: Dir) => number;
  /** How far over some place the next beam is, with so much room either side. */
  over: (x: number, room: number) => number;
  /** Whether going that way would sweep into a beam. */
  swept: (way: Dir) => boolean;
}

const EDGE = ARENA.HALF_WIDTH - LARVA.RADIUS;

/** Whether a beam will be level with you by the time you get across to it. */
function sweeps({ larva: l, plan }: Sim, n: Barrier, way: Dir): boolean {
  const far = way > 0 ? n.x1 - l.x : l.x - n.x0;
  const near = way > 0 ? n.x0 - l.x : l.x - n.x1;
  if (far < 0 || n.y - l.y < -1.3) return false;
  const sink = plan.haulSpeed / 24;
  return n.y - sink * far - l.y < 2.6 && n.y - sink * Math.max(0, near) - l.y > -1.5;
}

function onTheWall(sim: Sim, mind: BotMind, { beams, over, thornAbove }: Look): Dir {
  const { larva: l, lift } = sim;
  const { side } = l;
  const across = -side as Dir;
  const soon = Math.min(over(side * EDGE, 0), l.lanternId ? FAR : thornAbove(side) + 1.5);
  // The lift is coming: whatever you have will have to do.
  const pressed = lift !== null && lift.y > l.y - 5.5 - mind.skill.berth;
  const ready = l.tension >= Math.max(LINE.TAUT, mind.skill.greed) || ((soon < 6 || pressed) && l.tension > LINE.TAUT);
  if (ready && wouldGetThrough(sim, beams, mind.skill)) return 0;
  const clear = wouldGetAcross(sim, 0);
  if (pressed && lift.y > l.y - 3) {
    if (clear) return mind.go(across);
    // Up, away from it, if there is any up to go to.
    mind.up = soon > 4;
    return mind.up || l.tension < LINE.TAUT ? side : 0;
  }
  if (soon < 5.5 && (soon < 2 || clear)) return mind.go(across);
  if (l.strainTime < LINE.GRIP_TIME * 0.55) return side;
  // A full line and no way through: cross over and look again, or use some of it up.
  if (clear) return mind.go(across);
  mind.up = mind.skill.delay < 0.3 || l.strainTime > LINE.GRIP_TIME * 0.8;
  return side;
}

/** The next beam decides. Get under its gap in time, or on to a wall that is clear of it. */
function dangling(sim: Sim, mind: BotMind, { beams, over, swept, thornAbove }: Look): Dir {
  const l = sim.larva;
  const left = over(-EDGE, 0);
  const right = over(EDGE, 0);
  if (over(l.x, mind.skill.berth + LARVA.RADIUS) < 8 || (left < 9 && right < 9)) {
    const next = beams.reduce((m, n) => Math.min(m, n.y), FAR);
    const gap = next < FAR ? gapNear(sim.barriers, next, l.x) : 0;
    return toward(gap - l.x - l.vx * 0.14, 0.7);
  }
  const good = (d: Dir): number => Math.min(d < 0 ? left : right, thornAbove(d) + 2);
  if (l.stateTime < 0.05) mind.want = good(1) > good(-1) + 2 ? 1 : good(-1) > good(1) + 2 ? -1 : l.x > 0 ? 1 : -1;
  const other = (): Dir => -mind.want as Dir;
  if (good(mind.want) < 7 && good(other()) > good(mind.want)) mind.go(other());
  // The way there matters as much as the wall: hang where you are until the beam has gone by.
  if (!swept(mind.want)) return mind.want;
  return swept(other()) || good(other()) < 4 ? 0 : mind.go(other());
}
