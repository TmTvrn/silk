/**
 * A scripted player used to balance the fight, and to play it for the cameras.
 * It sees the world late and misreads some of it, as much as its skill says, so
 * it can stand in for anyone. Climbing is in climbing.ts; this is the rest.
 */
import { gapNear } from "../sim/hazards/barriers.ts";
import type { Sim } from "../sim/sim.ts";
import { ARENA, DROP, DT, LANTERN, LINE, SHAFT, SLIME, THORN } from "../sim/tuning.ts";
import type { Dir, Larva, WeaverMode } from "../sim/types.ts";
import { chargeOf } from "../sim/larva/charge.ts";
import { covers, reaches } from "../sim/weaver/guard.ts";
import { climb } from "./climbing.ts";
import { endgame } from "./endgame.ts";
import { Foresight } from "./foresight.ts";
import { toward } from "../sim/larva/flight.ts";
import { BotMind, FAR } from "./mind.ts";
import { onThree } from "../sim/weaver/moves.ts";
import type { BotSkill } from "./skills.ts";

/** What it saw, a moment ago. */
interface Seen {
  mode: WeaverMode;
  /** How far through that she was, 0 to 1. */
  frac: number;
  wx: number;
  aimX: number;
  thorns: { id: number; side: Dir; y: number }[];
  lantern: { x: number; y: number; armour: Dir; shyTime: number } | null;
}

/** How far over it a guest is worth thinking about. */
const SEES = 24;

const isDrop = (mode: WeaverMode): boolean => mode === "dropWindup" || mode === "drop";
/** For how much of the time a line will last it stays, to draw her leg after it, before it crosses. */
const STAY = 0.6;
/** She is busy with something that cannot hurt whoever is stuck to a wall. */
const CALM: readonly WeaverMode[] = ["prowl", "spit", "stagger", "yankWindup"];

export class Bot {
  private readonly mind: BotMind;
  private readonly foresight: Foresight;
  private readonly log: Seen[] = [];
  private lastMode: WeaverMode = "sleep";
  /** It has taken what she is doing now for something else. */
  private misread = false;
  /** Seconds it has held a line that is as full as it cares for. */
  private held = 0;
  /** Seconds since it was last slimed, as of the last step, and how long that has it frozen. */
  private lastSlimed = FAR;
  private startled = 0;
  /** How far out its sense of time is, this waltz. */
  private beatOff: number | undefined;
  /** Seconds it has stood on this landing. */
  private rested = 0;
  /** The wall it is pulling on, to get her to go on. */
  private tugs: Dir = 0;

  /** Whether it is rolling itself up, as of the last decision. */
  get up(): boolean {
    return this.mind.up;
  }

  constructor(skill: BotSkill, seed: number) {
    this.mind = new BotMind(skill, seed);
    this.foresight = new Foresight(this.mind);
  }

  decide(sim: Sim): Dir {
    const { larva: l, weaver: w } = sim;
    const { mind } = this;
    mind.up = false;
    const seen = this.look(sim);
    if (sim.act === "fight" && sim.phase === "rest") return this.wait(sim);
    // The finale only asks for one thing.
    if (sim.act === "finale") return w.mode === "hang" && w.modeTime > 1.9 && w.modeTime < 2.4 ? 1 : 0;

    if (seen.mode !== this.lastMode) {
      this.lastMode = seen.mode;
      this.beatOff = undefined;
      this.misread = mind.rng.next() < mind.skill.slip;
    }
    const end = sim.act === "fight" ? endgame(sim, mind, this.misread ? "braced" : seen.mode, seen.wx, seen.frac) : null;
    if (end !== null) return end;
    if (this.tugging(sim)) return l.state === "cling" && l.tension >= LINE.TAUT ? (-l.side as Dir) : this.tugs;
    // Company: it has to think.
    if (sim.act === "fight" && sim.phase === "climb" && (sim.way.open || sim.way.hush || sim.way.slack || sim.guests.some((g) => g.y > l.y - 6 && g.y < l.y + SEES))) {
      const [dir, up] = this.foresight.decide(sim);
      mind.up = up;
      return dir;
    }
    // Your own body is felt at once; only she is seen late.
    if (sim.phase === "duel" && l.slime === 0 && l.state !== "bite" && l.state !== "fling") {
      const way = this.throughWeb(sim, seen);
      if (way !== null) return way;
    }
    if (l.slime > 0) return this.wriggle(sim, seen);
    this.lastSlimed = FAR;
    if (l.state === "bite") return this.chew(sim);
    if (l.state === "fling" && l.instar > 0 && mind.skill.delay < 0.35) return mind.want;

    const thornAbove = (side: Dir): number => this.thornAbove(l, seen, side);
    if (sim.act === "fight" && sim.phase === "climb") return climb(sim, mind, thornAbove);
    const holding = l.state === "cling" && l.tension >= (sim.act === "sleep" ? 0.9 : mind.skill.greed);
    this.held = holding ? this.held + DT : 0;
    const mode = this.misread ? "prowl" : seen.mode;
    return l.state === "cling" ? this.onTheWall(sim, seen, mode, thornAbove) : this.inTheAir(sim, seen, mode, thornAbove);
  }

  /** She has stopped, and will not go on until somebody pulls: just enough for her to feel it, and off the wall again without being thrown. */
  private tugging({ phase, shaft, larva: l }: Sim): boolean {
    if (phase !== "climb" || l.slime > 0) this.tugs = 0;
    else if (this.tugs === 0 && shaft.idle > SHAFT.CARRIES + 1 + this.mind.skill.delay * 3) this.tugs = l.x > 0 ? 1 : -1;
    else if (this.tugs !== 0 && shaft.idle < SHAFT.CARRIES && l.state !== "cling") this.tugs = 0;
    return this.tugs !== 0;
  }

  /** Takes in the world as it is, and returns it as it was. */
  private look({ weaver: w, thorns, lanterns: [lantern] }: Sim): Seen {
    this.log.push({
      mode: w.mode, wx: w.x, aimX: w.aimX, frac: w.modeLength > 0 ? w.modeTime / w.modeLength : 0,
      thorns: thorns.map((n) => ({ id: n.id, side: n.side, y: n.y })),
      lantern: lantern ? { ...lantern } : null
    });
    if (this.log.length > Math.round(this.mind.skill.delay / DT) + 1) this.log.shift();
    return this.log[0] as Seen;
  }

  /** Distance to the nearest noticed thorn coming down a wall, or a long way. */
  private thornAbove(l: Larva, seen: Seen, side: Dir): number {
    let near = FAR;
    for (const n of seen.thorns) {
      const noticed = this.mind.sees(n.id, 0.8);
      if (n.side === side && noticed && n.y - l.y > -THORN.HALF_HEIGHT - 1) near = Math.min(near, n.y - l.y);
    }
    return near;
  }

  /** On a landing: look about, then take hold of a wall. */
  private wait({ larva: l, weaver: w }: Sim): Dir {
    this.rested += DT;
    if (w.mode === "shift" || l.moult > 0) this.rested = 0;
    return this.rested > 0.6 ? 1 : 0;
  }

  /** Her webs come down the shaft at you like beams, and are read the same way. Null if none is coming at you. */
  private throughWeb({ barriers, larva: l }: Sim, seen: Seen): Dir | null {
    if (isDrop(seen.mode)) return null;
    const near = barriers.filter((n) => n.y > l.y - 1 && n.y < l.y + 9);
    const row = near.reduce((m, n) => Math.min(m, n.y), FAR);
    if (!near.some((n) => n.y === row && l.x > n.x0 - 1 && l.x < n.x1 + 1)) return null;
    if (l.state === "cling" && l.tension > LINE.TAUT) return 0;
    const gap = gapNear(barriers, row, l.x);
    if (Math.abs(gap) > 4) return this.mind.go(gap > 0 ? 1 : -1);
    return toward(gap - l.x, 1);
  }

  private wriggle({ larva: l }: Sim, seen: Seen): Dir {
    const { rng, skill } = this.mind;
    if (l.slimeTime < this.lastSlimed) this.startled = rng.next() < skill.slip ? 0.5 + rng.next() : 0;
    this.lastSlimed = l.slimeTime;
    const clinging = l.state === "cling";
    const wait = skill.delay + this.startled;
    if (l.slimeTime < wait) return clinging ? l.side : 0;
    // Stuck to a wall with nothing coming, a patient player lets the line overfill.
    const patient = skill.patience >= 0.6 && l.slime <= 2 && l.overfill < SLIME.MAX_OVERFILL * 0.6;
    if (clinging && patient && CALM.includes(seen.mode)) return l.side;
    const beat = Math.floor((l.slimeTime - wait) / skill.tap) % 2;
    return ((beat ? 1 : -1) * (l.side || 1)) as Dir;
  }

  /** Teeth in her: hold on as long as nerve allows. */
  private chew({ weaver: w, stats }: Sim): Dir {
    // Those who never let go of anything do not always let go of this.
    if (this.mind.skill.bite > 1 && !this.mind.sees(-1 - stats.hits, 0.2)) return this.mind.want;
    const nerve = this.mind.skill.bite + (this.misread ? 0.3 : 0);
    return w.modeTime < w.modeLength - 0.05 && w.modeTime / w.modeLength < nerve ? this.mind.want : 0;
  }

  private onTheWall(sim: Sim, seen: Seen, mode: WeaverMode, thornAbove: (side: Dir) => number): Dir {
    const { larva: l } = sim;
    const { mind } = this;
    const { side } = l;
    const { skill } = mind;
    const taut = l.tension >= LINE.TAUT;
    if (!l.lanternId && thornAbove(side) < 3.4 && mode !== "yankWindup") return taut && !isDrop(mode) ? 0 : mind.go(-side);
    switch (mode) {
      case "yankWindup":
        return side;
      case "dropWindup":
      case "drop":
        return Math.abs(l.x - seen.aimX) < DROP.HALF_WIDTH + 0.4 ? mind.go(-side) : side;
      case "weaveWindup":
      case "spitWindup":
        if (taut) return 0;
        return seen.frac > 0.55 ? mind.go(-side) : side;
      case "slackWindup":
        return side;
      case "slack":
        mind.up = true;
        return side;
      case "waltz": {
        // The beat is heard, not seen: what gives it away is how well you keep time.
        const early = (this.beatOff ??= (mind.rng.next() - 0.5) * 1.5 * (skill.delay - 0.1));
        if (sim.weaver.mode === "waltz" && onThree(sim, early) && taut) return 0;
        return l.strainTime > LINE.GRIP_TIME * 0.85 ? 0 : side;
      }
      case "embraceWindup":
      case "embrace":
        return this.forTheGap(sim, seen);
      case "swallow":
      case "dropped":
      case "stagger":
        return l.tension >= LINE.TAUT + 0.03 ? 0 : side;
      default:
        if (sim.act === "fight" && !l.lanternId) return this.pastHerGuard(sim, side);
        if (l.strainTime > LINE.GRIP_TIME * 0.75 || l.overfill > 0.15) return 0;
        return this.held > (sim.act === "sleep" ? 0 : mind.skill.patience) ? 0 : side;
    }
  }

  /** She is not busy: throw where her leg is not. Those who have not worked it out throw as they always did. */
  private pastHerGuard(sim: Sim, side: Dir): Dir {
    const { larva: l } = sim;
    const { skill } = this.mind;
    const power = l.tension + l.overfill;
    const charge = chargeOf(power);
    const spent = l.strainTime > LINE.GRIP_TIME * 0.8;
    if (this.misread || skill.delay >= 0.32) return l.strainTime > LINE.GRIP_TIME * 0.75 || l.overfill > 0.15 || this.held > skill.patience ? 0 : side;
    // Seconds before it is here.
    const here = reaches(sim, side);
    if (charge > 0 && !covers(sim, side)) {
      // As long as she might still show something, wait for it; go before the leg is there.
      return here < 0.05 + skill.delay * 0.6 || spent ? 0 : side;
    }
    if (here > 0) return side;
    // It has come all the way over: whoever leaps now has the whole of its way back.
    if (charge < 2) return side;
    return l.strainTime < LINE.GRIP_TIME * STAY * skill.patience ? side : this.mind.go(-side);
  }

  /** Once the ring has all but stopped it is plain enough where the gaps will be. */
  private forTheGap(sim: Sim, seen: Seen): Dir {
    const { larva: l, mind: hers } = sim;
    if (seen.frac < 0.5) return l.state === "cling" ? l.side : 0;
    if (l.lanternId) return -l.side as Dir;
    if (hers.ringTo === 0) return l.state === "cling" ? l.side : this.mind.go(l.x > 0 ? 1 : -1);
    return l.state === "cling" ? (-l.side as Dir) : toward(-l.x - l.vx * 0.12, 1.5);
  }

  /** Picks a wall, preferring the far one for a longer line. */
  private inTheAir(sim: Sim, seen: Seen, mode: WeaverMode, thornAbove: (side: Dir) => number): Dir {
    const { mind } = this;
    const { larva: l } = sim;
    if (l.stateTime < 0.05 && l.state === "air") {
      if (Math.abs(seen.wx) > 0.8) mind.go(seen.wx > 0 ? -1 : 1);
      if (mind.rng.next() < 0.3) mind.go(-mind.want);
    }
    if (mode === "slack") {
      mind.up = true;
      return 0;
    }
    if (mode === "embraceWindup" || mode === "embrace") return this.forTheGap(sim, seen);
    if (isDrop(mode) && Math.abs(mind.want * ARENA.HALF_WIDTH - seen.aimX) < DROP.HALF_WIDTH + 1) mind.go(-mind.want);
    // Take the wall without a thorn on the way down it.
    if (thornAbove(mind.want) < 6 && thornAbove(-mind.want as Dir) > 6) mind.go(-mind.want);
    // A lantern within reach, soft side facing: worth the detour.
    const lamp = seen.lantern;
    const free = !this.misread && !isDrop(mode) && mode !== "yankWindup";
    if (lamp && lamp.shyTime <= 0 && free && Math.abs(lamp.y - l.y) < LANTERN.RADIUS + (l.hp < 4 ? 4 : 2)) {
      const to = lamp.x > l.x ? 1 : -1;
      if (lamp.armour !== -to) mind.go(to);
      else if (Math.abs(lamp.x - l.x) < 3.5) mind.go(-to);
    }
    return mind.want;
  }
}
