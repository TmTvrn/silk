/**
 * For everything there is no rule about: it thinks of a few things it could do,
 * pictures each for a couple of seconds, and does the best of them. It is told
 * nothing about the guests. How well it judges, and how late it acts on it, is
 * down to its skill, so the clumsy are clumsy here as well.
 */
import { fork } from "../sim/fork.ts";
import { steer } from "../sim/larva/flight.ts";
import type { Sim } from "../sim/sim.ts";
import { DT, LINE, SLIME } from "../sim/tuning.ts";
import type { Dir } from "../sim/types.ts";
import type { BotMind } from "./mind.ts";

/** Seconds it looks ahead, and between one thought and the next. */
const AHEAD = 2.6;
const THINKS = 0.18;
/** And how long it puts up with getting nowhere. */
const DITHERS = 2.2;
/** How wrong a careless player is about how something will turn out, in units of height. */
const MISJUDGES = 9;
/** What a strand is worth, in the same. */
const HURTS = 60;

type Hand = readonly [Dir, boolean];
/** What to do, `t` seconds after making up your mind to. */
type Idea = (sim: Sim, t: number, from: Start) => Hand;
/** How things stood when it had the idea. */
interface Start {
  side: Dir;
  thrown: boolean;
}

const still: Hand = [0, false];
const wriggle = (sim: Sim): Hand => [Math.floor(sim.larva.slimeTime * 9) % 2 ? 1 : -1, false];
/** Afterwards: toward the gap while you fly, and then on to whichever wall is nearer. */
const after = (sim: Sim, wall: Dir): Hand => {
  const { larva: l } = sim;
  if (l.slime > 0) return wriggle(sim);
  if (l.state === "soar") return [steer(l.x, l.vx, l.y, sim.barriers), false];
  return [wall, false];
};
/** Lets go once there is this much in the line. */
const throwAt = (power: number, lean: Dir | null, wall: Dir): Idea => (sim, _t, from) => {
  const { larva: l } = sim;
  if (l.state === "cling" && l.side === from.side) {
    // Letting go takes a moment: whoever takes hold again before it is over has not let go.
    if (l.tension + l.overfill >= power) from.thrown = true;
    return from.thrown ? still : [l.side, false];
  }
  if (l.state === "soar" && lean !== null) return [lean, false];
  return after(sim, wall);
};
const holdWall = (wall: Dir): Idea => (sim) => (sim.larva.slime > 0 ? wriggle(sim) : [wall, false]);
/** Hangs for so long first. */
const hang = (time: number, wall: Dir): Idea => (sim, t) => (t < time ? still : after(sim, wall));

const WALLS = [-1, 1] as const;
const ON_A_WALL: readonly Idea[] = [
  // At each strength: for the gap, straight up, or leaning on it one way or the other.
  ...[0, LINE.TAUT + 0.02, 0.65, LINE.FULL + 0.02, SLIME.OVERFULL + 0.02].flatMap((p) => [throwAt(p, null, -1), throwAt(p, null, 1), throwAt(p, 0, 1), throwAt(p, -1, -1), throwAt(p, 1, 1)]),
  // Sink a while, and then across.
  ...[0.3, 0.7, 1.2].map((time): Idea => (sim, t, { side }) => (t < time ? [side, false] : after(sim, -side as Dir))),
  // Off this wall, and hang.
  (sim, t) => (t < 0.12 ? [-sim.larva.side as Dir, false] : still),
  ...WALLS.map(holdWall),
  () => [0, true]
];
/** Flying: lean one way or neither for a moment, and then for the gap. */
const FLYING: readonly Idea[] = [
  ...([-1, 0, 1] as const).flatMap((d) => [0.12, 0.3, 0.6].map((time): Idea => (sim, t) => (t < time ? [d, false] : after(sim, d || 1))))
];
const IN_THE_AIR: readonly Idea[] = [...WALLS.map(holdWall), ...WALLS.map((w) => hang(0.35, w)), hang(9, 1), () => [0, true]];

/** What it would be worth to be there: height, and not being hurt on the way to it. */
function worth(sim: Sim, was: Sim, dread: number): number {
  const { larva: l, stats: s } = sim;
  const { stats: b } = was;
  let v = sim.scroll + l.y - was.scroll - was.larva.y;
  v -= dread + 7 * (s.slimed - b.slimed);
  v += 16 * (sim.freed.length - was.freed.length) + 5 * (s.bursts - b.bursts);
  v += 16 * (s.hits - b.hits) + 6 * (s.chews - b.chews);
  if (l.state === "cling") v += 7 * Math.min(1, l.tension);
  if (l.state === "dead") v -= 200;
  v -= 4 * sim.shut.time;
  if (sim.phase !== was.phase) v += 20;
  return v;
}

export class Foresight {
  private readonly mind: BotMind;
  private idea: Idea = hang(0, 1);
  private from: Start = { side: 1, thrown: false };
  /** Seconds since it had it. */
  private t = 0;
  /** What it means to do as soon as its hands have caught up. */
  private next: Idea | null = null;
  private wait = 0;
  /** Seconds for which it will not be talked out of it. */
  private stubborn = 0;

  constructor(mind: BotMind) {
    this.mind = mind;
  }

  decide(sim: Sim): Hand {
    const { skill } = this.mind;
    this.t += DT;
    this.wait -= DT;
    // Hanging under something shut and unable to think of anything: a wall, a full line, and up at it.
    if (sim.shut.time > DITHERS && this.stubborn <= 0) {
      this.stubborn = 3;
      // Cradles only swing aside for somebody who is not in a hurry.
      const softly = sim.guests.some((g) => g.kind === "cradles" && Math.abs(g.y - sim.larva.y) < 3);
      this.take(sim, throwAt(softly ? 0.65 : SLIME.OVERFULL + 0.02, null, sim.larva.x > 0 ? 1 : -1));
    }
    this.stubborn -= DT;
    if (this.wait <= 0 && this.stubborn <= 0) {
      if (this.next && this.next !== this.idea) this.take(sim, this.next);
      this.next = this.best(sim);
      // The first thought is not acted on at once either.
      this.wait = THINKS + skill.delay * 0.6;
      if (skill.delay < 0.2) {
        if (this.next !== this.idea) this.take(sim, this.next);
        this.next = null;
      }
    }
    return this.idea(sim, this.t, this.from);
  }

  private take(sim: Sim, idea: Idea): void {
    this.idea = idea;
    this.t = 0;
    this.from = { side: sim.larva.side, thrown: false };
  }

  private best(sim: Sim): Idea {
    const { rng, skill } = this.mind;
    const { state } = sim.larva;
    let found = this.idea;
    let most = -Infinity;
    const judge = (idea: Idea, t: number, from: Start, liking: number): void => {
      const v = picture(sim, idea, t, { ...from }) + liking + (rng.next() - 0.5) * 2 * MISJUDGES * (0.1 + skill.slip * 2);
      if (v > most) [most, found] = [v, idea];
    };
    // It would sooner go on with what it is doing than change its mind for nothing.
    judge(this.idea, this.t, this.from, 1.5);
    for (const idea of state === "cling" ? ON_A_WALL : state === "soar" ? FLYING : IN_THE_AIR) judge(idea, 0, { side: sim.larva.side, thrown: false }, 0);
    return found;
  }
}

function picture(sim: Sim, idea: Idea, from: number, start: Start): number {
  const n = fork(sim);
  const steps = AHEAD / DT;
  let { hurts } = n.stats;
  let snapped = n.rescue !== null;
  let dread = 0;
  for (let i = 0; i < steps && n.larva.state !== "dead" && n.phase === sim.phase; i++) {
    const [dir, up] = idea(n, from + i * DT, start);
    n.step(dir, up);
    n.events.length = 0;
    // What is still some way off can be got out of on the way there.
    const near = 1 - 0.85 * (i / steps);
    if (n.stats.hurts > hurts && !snapped) dread += HURTS * near;
    if (n.rescue && !snapped) {
      snapped = true;
      dread += HURTS;
    }
    ({ hurts } = n.stats);
  }
  return worth(n, sim, dread);
}
