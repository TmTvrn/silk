/**
 * The thread's voice: the two or three gold words that say what your hands
 * should be doing. Each thing is spelled out until you have done it, and then
 * not again unless it catches you out (lessons.ts).
 */
import type { Taught } from "../../save/save.ts";
import { instarAt } from "../../sim/floors.ts";
import { slideSpan } from "../../sim/hazards/barriers.ts";
import type { SimEvent } from "../../sim/events.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Hand } from "../../sim/larva/flight.ts";
import { wouldGetAcross, wouldGetThrough } from "../../sim/larva/flight.ts";
import { covers, guarding } from "../../sim/weaver/guard.ts";
import { isSlack, onThree, waltzBeat } from "../../sim/weaver/moves.ts";
import { ARENA, DROP, LINE, SLIME } from "../../sim/tuning.ts";
import type { Attack } from "../../sim/types.ts";
import { MOULT } from "../../story/story.ts";
import type { Moult } from "../hud/sign.ts";
import { Acquaintance, shutAbove } from "./guests.ts";
import type { Lessons } from "./lessons.ts";
import { Turns } from "./turns.ts";

/** What to do about each attack: [on a wall, in the air]. */
const ANSWER: Readonly<Record<Exclude<Attack, "drop" | "waltz" | "embrace">, readonly [string, string]>> = {
  spit: ["let go", "keep moving"], yank: ["hold on", "grab a wall"], weave: ["let go", "find the gap"], slack: ["get ready", "get ready"]
};
/** Seconds before she lets herself fall that you are told which way to go. */
const SOON = 0.9;
/** How far over you a beam is when holding on stops being good advice. */
const BEAM_NEAR = 8;

/** What each skin can do that the one before could not. */
const SKILLS: readonly (Taught | null)[] = [null, "bite", "zip", "clear"];

/** Somebody who has only just read the words. */
const READER: Hand = { delay: 0.3, berth: 0.8 };
/** How near your own height a shuttle's wire has to be to be your business. */
const LEVEL = 1.6;
/** Seconds the reason for a bounce stays up. */
const WHY = 2.8;

/** Seconds it takes them to do as they are told. */
const HEED = 0.3;

const rollUp = (touch: boolean): string => (touch ? "swipe up to roll up" : "↑  roll up");

export const holdEither = (touch: boolean, taps: boolean): string => `${taps ? "tap" : "hold"} ${touch ? "either side" : " ←  or  →"}`;
/** The way you were holding when it all stopped. */
export const holdAgain = (side: number, touch: boolean, taps: boolean): string =>
  `${taps ? "tap" : "hold"} ${touch ? `the ${side < 0 ? "left" : "right"} side` : side < 0 ? " ←" : " →"}`;

export class Hints {
  on = true;
  /** A tap is enough to hold on. */
  taps = false;
  readonly lessons: Lessons;
  /** The guests, and how well you know them. */
  readonly guests = new Acquaintance();
  /** Her line, the way down, the dark and the last three. */
  private readonly turns = new Turns();
  private pulled = false;
  /** Seconds you have been doing nothing in particular. */
  private idle = 0;
  /** The way out of this drop, once it has been said. */
  private out = "";
  /** The wall you have been told to tap twice toward, so that you are not told the other one next. */
  private toward = 0;
  /** Seconds left of saying why you bounced. */
  private why = 0;

  constructor(lessons: Lessons) {
    this.lessons = lessons;
  }

  begin(): void {
    this.pulled = false;
    this.idle = 0;
    this.why = 0;
    this.turns.begin();
  }

  /** What this floor's skin is for, if it still needs saying. */
  newSkin(floor: number): Moult | null {
    const n = instarAt(floor);
    const skill = SKILLS[n];
    return skill && this.on && !this.lessons.knows(skill) ? MOULT[n] ?? null : null;
  }

  /** What has just happened, and so what there may be to say about it. */
  hear(event: SimEvent, sim: Sim): void {
    this.lessons.on(event, sim);
    this.turns.on(event, sim);
    if (event.type === "hurt") this.guests.caught(event.by);
  }

  /** The words for now, or none. */
  update(sim: Sim, dt: number, touch: boolean, speaking: boolean): string {
    const { larva: l } = sim;
    // On a landing you are not told to go while she is still talking: to set off is to cut her short.
    const listening = speaking && sim.phase === "rest";
    this.idle = l.state === "air" && !listening ? this.idle + dt : 0;
    if (!this.idle) this.toward = 0;
    this.why = this.lessons.takeBounce() ? WHY : Math.max(0, this.why - dt);
    if (sim.act === "sleep") return this.asleep(sim, touch);
    // The two voices disagree here, and that is the story: no option turns it off.
    if (sim.act === "finale" && sim.weaver.mode === "hang" && sim.weaver.modeTime > 2.2) return this.atTheEnd(sim, touch);
    if (!this.on || sim.act !== "fight" || l.state === "dead" || l.moult > 0) return "";
    // Slime comes first: nothing else you know how to do works until it is off.
    if (l.slime > 0) return touch ? "wriggle:  left, right" : "wriggle  ←  →";
    if (sim.rescue) return "";
    const turn = this.turns.update(sim, dt, { lessons: this.lessons, idle: this.idle, clear: l.state === "cling" && sim.phase === "climb" && clearAbove(sim), hold: holdEither(touch, this.taps) });
    if (turn !== null) return turn;
    // A wire at your height: the one thing to know is the way over it.
    if (this.wired(sim)) return rollUp(touch);
    if (sim.reeling) return "";
    if (isSlack(sim)) return this.lessons.needs("slack") ? rollUp(touch) : "";
    // Until the line is gold in your hands, which is the answer.
    if (this.why > 0 && l.tension < LINE.TAUT) return "hold until it's gold";
    if (l.state === "cling" && l.strainTime > LINE.GRIP_TIME * 0.68 && sim.weaver.mode !== "yankWindup") {
      return rollUp(touch);
    }
    if (l.state === "bite") return this.unsure("bite") ? (sim.clawing ? "let go" : "keep holding") : "";

    const attack = sim.windingUp;
    if (attack && this.lessons.needs(attack) && l.state !== "fling" && (sim.phase === "duel" || l.state === "cling")) {
      if (attack === "drop") return this.getClear(sim);
      if (attack === "waltz") return inThree(sim);
      if (attack === "embrace") return outOfTheRing(sim);
      const answer = ANSWER[attack][l.state === "cling" ? 0 : 1];
      if (sim.phase !== "climb" || answer !== "let go" || clearAbove(sim)) return answer;
    }
    if (l.state === "air") return this.inTheAir(sim, touch);
    // Not a moment to be told to let go.
    if (l.state !== "cling" || attack === "yank" || attack === "drop") return "";
    return this.onTheWall(sim);
  }

  /** A shuttle's wire, or the shuttle, where you hang, and you have not yet shown you can get over one. */
  private wired({ shuttles, larva: l }: Sim): boolean {
    if (this.lessons.knows("roll")) return false;
    return shuttles.some((n) => Math.abs(n.y - l.y) < LEVEL);
  }

  private unsure(k: "bite" | "zip"): boolean {
    return this.lessons.needs(k) && !this.lessons.knows(k);
  }

  /** You can only let go of what you have hold of. If that has not come to you by itself, it is said. */
  private atTheEnd({ finale, weaver }: Sim, touch: boolean): string {
    return finale.holding || (!finale.fumbled && weaver.modeTime < 7) ? "let go" : holdEither(touch, this.taps);
  }

  /** The first pull, before she has woken. */
  private asleep({ larva: l }: Sim, touch: boolean): string {
    if (l.state === "cling") {
      this.pulled = true;
      return l.tension >= LINE.FULL ? "let go" : "keep holding";
    }
    if (l.state === "fling" || l.state === "tumble") return "";
    if (l.side === 0 && Math.abs(l.vx) > 5) return "";
    return this.pulled ? "hold until it's gold" : holdEither(touch, this.taps);
  }

  private inTheAir(sim: Sim, touch: boolean): string {
    const { larva: l, weaver: w } = sim;
    // By the Kitchens, somebody hanging in the air is waiting for something, and does not need to be told how to stop.
    const patience = sim.floor === 0 ? (sim.phase === "duel" ? 1.6 : 1.1) : sim.floor > 1 && sim.phase !== "rest" ? 4.5 : 2.5;
    if (this.idle > patience && w.mode !== "shift" && w.mode !== "wake") return holdEither(touch, this.taps);
    if (l.instar >= 2 && !this.lessons.knows("zip") && sim.phase === "climb" && this.idle > 0.35) {
      this.toward ||= l.x > 0 ? 1 : -1;
      return this.toward > 0 ? "tap twice  →" : "←  tap twice";
    }
    return "";
  }

  private onTheWall(sim: Sim): string {
    const { larva: l, lift } = sim;
    const { lessons } = this;
    const full = l.tension >= LINE.FULL;
    // The guest first: that is what is in front of you.
    const guest = sim.phase === "climb" ? this.guests.about(sim) : "";
    if (guest) return guest;
    if (l.lanternId) return lessons.needs("lantern") ? (full ? "let go" : "it sinks: hold on") : "";
    if (lift && lessons.needs("lift") && lift.y > l.y - 14 && l.tension >= LINE.TAUT && clearAbove(sim)) return "let go";
    const thorn = sim.thorns.some((n) => n.side === l.side && n.y > l.y - 1 && n.y < l.y + 7);
    if (thorn && lessons.needs("thorn")) return across(sim) || (l.tension >= LINE.TAUT && clearAbove(sim) ? "let go" : "");
    if (sim.phase === "climb") return this.climbing(sim, full);
    if (lessons.needs("weave") && webOver(sim)) return l.tension >= LINE.TAUT ? "let go" : "find the gap";
    return sim.phase === "duel" && sim.weaver.mode !== "enter" ? this.duelling(sim, full) : "";
  }

  private climbing(sim: Sim, full: boolean): string {
    const { larva: l } = sim;
    if (!this.lessons.needs("beam")) return "";
    const blocked = !clearAbove(sim);
    if (beamOver(sim, l.x)) {
      if (!blocked && l.tension >= LINE.TAUT) return "let go";
      return beamOver(sim, -l.x) ? "find the gap" : across(sim);
    }
    if (!blocked) return full ? "let go" : "keep holding";
    if (l.strainTime > LINE.GRIP_TIME * 0.45) return across(sim);
    return l.tension > LINE.TAUT * 0.7 ? "hold on" : "keep holding";
  }

  private duelling(sim: Sim, full: boolean): string {
    const { larva: l } = sim;
    const { lessons } = this;
    if (l.instar >= 3 && !lessons.knows("clear") && l.tension >= LINE.TAUT) return l.tension + l.overfill >= SLIME.OVERFULL ? "let go" : "keep holding";
    if (guarding(sim) && covers(sim, l.side) && lessons.needs("guard") && full) return leap(l.side);
    if (lessons.needs("hit")) return full ? "let go" : "keep holding";
    return l.instar >= 1 && !lessons.knows("bite") && full ? "let go, then hold" : "";
  }

  /** Which way is out from under her: the near side if there is room for you there. */
  private getClear({ larva: l, weaver: w }: Sim): string {
    // She follows you, so going early is no use; and once told, you are not told otherwise.
    if (w.modeLength - w.modeTime > SOON) return (this.out = "");
    if (this.out) return this.out;
    const near = l.x >= w.aimX ? 1 : -1;
    const side = ARENA.HALF_WIDTH - near * w.aimX > DROP.HALF_WIDTH + 1.2 ? near : -near;
    return (this.out = side < 0 ? "←  get clear" : "get clear  →");
  }
}

/** She counts, and so does the thread. */
function inThree(sim: Sim): string {
  if (sim.larva.state !== "cling") return "grab a wall";
  return onThree(sim) ? "let go" : ["one", "two", "let go"][waltzBeat(sim).n] as string;
}
/** Nothing is said until the ring has slowed enough to see which way it will stop. */
function outOfTheRing({ larva: l, mind, weaver: w }: Sim): string {
  if (w.modeTime < w.modeLength * 0.45) return "";
  const held = l.state === "cling";
  if (mind.ringTo === 0) return held ? "hold on" : "grab a wall";
  return held ? leap(l.side) : "stay in the middle";
}

/** Away from the wall you are on. */
const leap = (side: number): string => (side > 0 ? "←  leap" : "leap  →");

/** Whether her web is coming down on where you are. */
const webOver = ({ barriers, larva: l }: Sim): boolean =>
  barriers.some((n) => n.kind === "web" && n.y > l.y && n.y < l.y + 8 && l.x > n.x0 - 0.5 && l.x < n.x1 + 0.5);

/** Whether a beam is about to come down on this side of the shaft. */
const beamOver = ({ barriers, larva: l }: Sim, x: number): boolean =>
  barriers.some((n) => {
    const up = n.y - l.y;
    const [x0, x1] = n.kind === "slide" ? slideSpan(n, 0.5) : [n.x0, n.x1];
    return n.kind !== "web" && up > -1 && up < BEAM_NEAR && x > x0 - 0.3 && x < x1 + 0.3;
  });

/** Whether letting go now, or as soon as you have read as much, would carry you past the beams. */
function clearAbove(sim: Sim): boolean {
  if (shutAbove(sim)) return false;
  if (!wouldGetThrough(sim, sim.barriers, READER)) return false;
  return wouldGetThrough(sim, sim.barriers.map((n) => {
    const later = { ...n, y: n.y - sim.plan.haulSpeed * HEED, age: n.age + HEED };
    if (n.kind === "slide") [later.x0, later.x1] = slideSpan(n, HEED);
    return later;
  }), READER);
}

/** Leap, if there is nothing in the way over, now or as soon as you have read as much. */
const across = (sim: Sim): string => (wouldGetAcross(sim, 0) && wouldGetAcross(sim, HEED) ? leap(sim.larva.side) : "");
