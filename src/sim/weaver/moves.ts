/**
 * The moves that belong to one floor each, and what each of them asks of you.
 * Slack: your line has no strength in it, so roll yourself up it.
 * The waltz: she pulls in threes, and on three she has nothing left to catch you with.
 * The embrace: her legs close round you, and there are gaps where you have already been.
 * And in the Kitchens, something she should not have swallowed.
 */
import { clamp } from "../../shared/math.ts";
import { hurt } from "../larva/harm.ts";
import type { Sim } from "../sim.ts";
import { ARENA, EMBRACE, SLACK, STAGGER_TIME, SWALLOW, WALTZ, WEAVER, YANK } from "../tuning.ts";
import type { WeaverMode } from "../types.ts";
import type { Behaviour } from "./behaviours.ts";
import { damageLeg } from "./damage.ts";
import { goProwl, setWeaverMode } from "./state.ts";

/** There is nothing in the line, whatever you do with it. */
export const isSlack = (sim: Sim): boolean => sim.weaver.mode === "slack";

/** How long the beat she is on has been going, and which it is, from 0. */
export function waltzBeat(sim: Sim, ago = 0): { n: 0 | 1 | 2; t: number } {
  const time = Math.max(0, sim.weaver.modeTime - ago);
  const n = Math.floor(time / WALTZ.BEAT);
  return { n: (n % 3) as 0 | 1 | 2, t: time - n * WALTZ.BEAT };
}
/** On three: and a little either side of it, because nobody is a metronome. */
export function onThree(sim: Sim, ago = 0): boolean {
  if (sim.weaver.mode !== "waltz") return false;
  const { n, t } = waltzBeat(sim, ago);
  return n === 2 || (n === 1 && t > WALTZ.BEAT - WALTZ.EARLY) || (n === 0 && t < WALTZ.LATE && sim.weaver.modeTime > WALTZ.BEAT * 2);
}

/** Where each beat takes her, and how far she leans into it. */
const STEPS = [{ over: 2.4, lean: 0.3 }, { over: -1.6, lean: -0.25 }, { over: 5, lean: 0.62 }] as const;

/** Which way the gaps in the ring are, in radians: 0 is a wall each side, and a quarter turn is straight up and down. */
export function ringAngle({ weaver: w, mind }: Sim): number {
  if (w.mode !== "embraceWindup") return mind.ringTo;
  const left = clamp(1 - w.modeTime / Math.max(0.01, w.modeLength - EMBRACE.STILL), 0, 1);
  return mind.ringTo + mind.ringSpin * EMBRACE.TURNS * left * left;
}
/** Is this where a gap will be? */
export const inGap = (sim: Sim, x: number): boolean =>
  sim.mind.ringTo === 0 ? Math.abs(x) > ARENA.HALF_WIDTH - EMBRACE.AT_WALL : Math.abs(x) < EMBRACE.IN_MIDDLE;

export const MOVES: Partial<Record<WeaverMode, Behaviour>> = {
  slackWindup(sim, to, _dt, done) {
    to.speed *= 0.3;
    // She gathers it up, and leans out over you with an armful.
    to.y = WEAVER.HOME_Y + 1.2 * Math.sin((Math.PI * sim.weaver.modeTime) / sim.weaver.modeLength);
    if (!done) return;
    sim.mind.takenUp = 0;
    setWeaverMode(sim, "slack", SLACK.TIME * sim.patience);
    sim.emit({ type: "slack" });
  },

  slack(sim, to, dt, done) {
    const { larva: l, mind } = sim;
    to.speed *= 0.2;
    to.y = WEAVER.HOME_Y + 0.6;
    if (l.state === "dead") return;
    if (sim.reeling) mind.takenUp += dt;
    // Nothing of it is left to pull with. She has her feet off the wall.
    const ready = mind.takenUp >= SLACK.TAKE_UP;
    if (!done && !(ready && !sim.reeling)) return;
    sim.emit({ type: "whip", taken: ready });
    if (ready) {
      l.forced = 1;
      l.strainTime = 0;
      sim.stats.counters++;
      setWeaverMode(sim, "stagger", YANK.STAGGER_TIME);
      return;
    }
    if (hurt(sim, "yank")) l.vy = 16;
    goProwl(sim, 0.7);
  },

  waltz(sim, to, dt, done) {
    const { larva: l, weaver: w, mind } = sim;
    const { n, t } = waltzBeat(sim);
    const before = Math.floor((w.modeTime - dt) / WALTZ.BEAT);
    if (before !== Math.floor(w.modeTime / WALTZ.BEAT) || w.modeTime <= dt) {
      sim.emit({ type: "beat", n });
      if (n < 2 && l.state === "cling") l.forced = Math.max(l.tension, WALTZ.TUG);
    }
    // One, two: a step either way. Three: all the way over, with nothing under her.
    const way = mind.weaveFrom;
    to.x = way * STEPS[n].over;
    to.speed = 13;
    to.y = WEAVER.HOME_Y + (n === 2 ? -1.1 : 0.5 * Math.sin((Math.PI * t) / WALTZ.BEAT));
    to.lean = way * STEPS[n].lean;
    if (!done || l.state === "dead") return;
    // The music has stopped and you are still holding on. She lets go of you first.
    if (l.state === "cling") {
      sim.emit({ type: "yank", held: false });
      hurt(sim, "yank");
      l.vx = -l.side * 20;
      l.vy = 6;
    }
    goProwl(sim, 0.6);
  },

  embraceWindup(sim, to, _dt, done) {
    const { weaver: w } = sim;
    const k = clamp(w.modeTime / (w.modeLength * 0.45), 0, 1);
    to.x = 0;
    to.speed = 12;
    to.y = WEAVER.HOME_Y - 3.4 * k;
    to.lean = 0;
    w.aimLocked = w.modeTime > w.modeLength - EMBRACE.STILL;
    if (done) {
      setWeaverMode(sim, "embrace", EMBRACE.CLOSE);
      sim.emit({ type: "embrace" });
    }
  },

  embrace(sim, to, _dt, done) {
    const { larva: l } = sim;
    to.x = 0;
    to.y = WEAVER.HOME_Y - 3.4;
    to.lean = 0;
    if (!done) return;
    if (!inGap(sim, l.x) && l.state !== "dead" && hurt(sim, "claws")) {
      l.vx = (l.x < 0 ? -1 : 1) * 14;
      l.vy = -10;
    }
    // All she has got hold of is herself.
    sim.mind.chain = 0;
    setWeaverMode(sim, "stagger", EMBRACE.TANGLED * sim.patience);
  },

  swallow(sim, to, _dt, done) {
    const { weaver: w } = sim;
    to.speed = 2;
    to.y = WEAVER.HOME_Y + 0.3;
    to.lean = Math.sin(w.modeTime * 21) * 0.1 * (w.modeTime / w.modeLength);
    if (!done) return;
    sim.emit({ type: "boom", x: w.x, y: w.y });
    sim.stats.counters++;
    const { floor } = sim;
    damageLeg(sim, SWALLOW.DAMAGE, true);
    if (sim.floor === floor && sim.act === "fight") setWeaverMode(sim, "stagger", STAGGER_TIME * 1.3);
  }
};

/** Straight down her throat, with her mouth open to say something else. Returns whether it went in. */
export function swallows(sim: Sim, x: number, y: number): boolean {
  const { weaver: w, mouth } = sim;
  if (sim.phase !== "duel" || Math.hypot(x - mouth.x, y - mouth.y) > SWALLOW.REACH) return false;
  if (w.mode !== "spitWindup" && w.mode !== "spit") return false;
  setWeaverMode(sim, "swallow", SWALLOW.TIME);
  sim.emit({ type: "swallow", x: mouth.x, y: mouth.y });
  return true;
}
