/**
 * The words for what is asked of you once she has stopped fighting, or before
 * it is a fight at all: her line, the way down, the cellar, the dark, and the
 * last three. In all of these the ordinary words for a duel would be wrong, so
 * while one of them is going on, these are the only words there are.
 */
import type { SimEvent } from "../../sim/events.ts";
import { isDark, isListening, quietIn } from "../../sim/hush.ts";
import { chargeOf } from "../../sim/larva/charge.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA, FALL, GUESTS, HUSH, LINE } from "../../sim/tuning.ts";
import { inShade, isLast, sunBears } from "../../sim/weaver/last.ts";
import type { Lessons } from "./lessons.ts";

/** Seconds the reason for something stays up. */
const WHY = 1.5;
/** Seconds the shuttle is off before you are told, so that there is still time. */
const COMING = 0.55;
/** Seconds of nothing in particular before you are told to take hold. */
const IDLE = 1.8;

/** Seconds before the end of a truce that a throw begun now would come too late for: to read the word, and to fly there. */
const TOO_LATE = 0.45;
/** Seconds before she listens that you are no longer told to take hold of anything. */
const NEARLY = HUSH.STOPS + 0.9;
/** Her shadow swings: once you have been told to stay in it, you are told for this long, or it would only flicker; and then not for this long, or it would never stop. */
const SAID = 1.4;
const UNSAID = 1.8;

/** How burnt you are, 0 to 1, when you are told to go while there is time to read it. Longer than that is brave, and your own idea. */
const SAFELY = 0.45;

/** How fast a line tightens in your hands, a second, near enough. */
const TIGHTENS = 0.95;

/** What a turn has to go on besides the game itself. */
export interface Telling {
  lessons: Lessons;
  /** Seconds you have been hanging there. */
  idle: number;
  /** Letting go now would carry you past whatever is over you. */
  clear: boolean;
  /** How it is said that you should take hold of a wall, either of them. */
  hold: string;
}

/** Some things only have to be said once, if there is long enough to read them: seconds, in all. */
const ENOUGH: Readonly<Record<string, number>> = { "hold a wall to slow down": 2.6, "your line is limp": 5 };
/** Nobody can read the last scrap of that. */
const SCRAP = 0.8;

export class Turns {
  private readonly spent: Record<string, number> = {};
  /** What has just gone wrong, in two words, and for how much longer it is said. */
  private why = "";
  private left = 0;
  /** The strength of the last throw to reach her, until something comes of it. */
  private thrown = 0;
  private braced = false;
  /** What was said last frame. */
  private last = "";
  /** For how much longer you are told about her shadow; under nothing, how long ago that was. */
  private shade = -UNSAID;

  /** Another try: whatever went wrong was in the last one. */
  begin(): void {
    this.left = this.thrown = 0;
    this.shade = -UNSAID;
  }

  on(event: SimEvent, sim: Sim): void {
    if (event.type === "twang") this.say("too slack");
    else if (event.type === "heard") this.say("she heard that");
    else if (event.type === "fling") this.thrown = 0;
    else if (event.type === "hit") {
      // One that did her no harm in the wrong way is what brings it down. A gentle one has nothing to answer for.
      this.thrown = event.damage > 0 ? 0 : chargeOf(event.power);
      this.braced = sim.weaver.mode === "braced";
    } else if (event.type === "notch") {
      // It comes down by itself as well, and that is nobody's fault.
      if (this.thrown > 0) this.say(this.braced ? "not so hard" : "not yet");
      this.thrown = 0;
    } else if (event.type === "climb" || event.type === "duel" || event.type === "falling") this.left = 0;
  }
  private say(why: string): void {
    this.why = why;
    this.left = WHY;
  }

  /** The words, or none; or null if this is not one of those times. */
  update(sim: Sim, dt: number, by: Telling): string | null {
    this.left = Math.max(0, this.left - dt);
    this.shade -= dt;
    const words = this.sayOnce(this.wordsFor(sim, by), dt);
    this.last = words ?? "";
    return words;
  }

  private sayOnce(words: string | null, dt: number): string | null {
    if (words === null) return null;
    if (this.left > 0) return this.why;
    const enough = ENOUGH[words];
    if (enough === undefined) return words;
    const spent = this.spent[words] ?? 0;
    if (spent >= enough || (words !== this.last && enough - spent < SCRAP)) return "";
    this.spent[words] = spent + dt;
    return words;
  }

  private wordsFor(sim: Sim, by: Telling): string | null {
    if (sim.phase === "cut") return overHer(sim, by);
    if (sim.phase === "fall") return onTheWayDown(sim, by);
    if (isDark(sim)) return inTheDark(sim, by);
    if (sim.phase === "climb" && sim.way.slack) return withNoLine(sim, by);
    if (!isLast(sim) || sim.weaver.mode === "enter") return null;
    if (sim.plan.last === "truce") return holdingItUp(sim, by);
    return sim.plan.last === "loom" ? atTheLoom(sim, by) : this.inTheDay(sim, by);
  }

  private inTheDay(sim: Sim, { lessons, idle, hold }: Telling): string {
    const { larva: l, last } = sim;
    const burnt = last.sun / sunBears(sim);
    if (this.shade <= -UNSAID && !inShade(sim) && burnt > (lessons.needs("shade") ? 0.25 : 0.55)) this.shade = SAID;
    // With something in your line and the light on you there is only the one thing to do about it.
    if (l.state === "cling" && l.tension >= LINE.TAUT && !inShade(sim) && burnt > SAFELY) return "let go";
    if (this.shade > 0) return "stay in her shadow";
    if (l.state !== "cling") return l.state === "air" && idle > IDLE ? hold : "";
    return lessons.needs("shade") && l.tension >= LINE.TAUT ? "let go" : "";
  }
}

function overHer({ larva: l, cut }: Sim, { lessons, idle, hold }: Telling): string {
  if (cut.left <= 0) return "";
  // She has nearly got to you. Whatever is in it will do.
  if (cut.near > 0.7 && l.state === "cling" && l.tension >= LINE.TAUT) return "across!";
  if (!lessons.needs("cut")) return "";
  if (l.state !== "cling") return idle > 0.7 ? hold : "";
  return l.tension >= LINE.FULL ? "across!" : "pull it tight";
}

function onTheWayDown(sim: Sim, { lessons }: Telling): string {
  const { larva: l, falling } = sim;
  if (l.state === "cling") return l.tension > 0.72 && lessons.needs("brake") ? "let go" : "";
  if (falling.fallen > FALL.DISTANCE * 0.96) return "";
  if (lessons.needs("catch") && sim.cocoons.some((c) => !c.open && c.y < l.y + 1)) return "catch them";
  return lessons.needs("brake") && sim.barriers.some((n) => n.y < l.y) ? "hold a wall to slow down" : "";
}

/** Your line will not pull, but theirs will. A gate says it opens if you pull, and down here it does not. */
function withNoLine(sim: Sim, { lessons, clear }: Telling): string | null {
  const { larva: l } = sim;
  if (l.state !== "cling" || !lessons.needs("limp")) return null;
  if (l.tension >= LINE.TAUT) return clear || l.tension >= LINE.FULL ? "let go" : "hold on";
  const near = sim.guests.some((g) => g.kind === "grabber" && (g.on || (g.y > l.y && g.y < l.y + GUESTS.GRABBER.REACH)));
  return near ? "let them pull" : "your line is limp";
}

function inTheDark(sim: Sim, { lessons, clear }: Telling): string | null {
  const { larva: l, weaver: w } = sim;
  if (!lessons.needs("hush")) return isListening(sim) || w.mode === "stops" ? "" : null;
  const held = l.state === "cling";
  if (w.mode === "stops") return held ? (clear ? "let go" : "roll it up") : "hold still";
  // Too late to throw yourself anywhere. A loose line says nothing, but in your hands it does not stay loose.
  if (isListening(sim)) return held && l.tension + (w.modeLength - w.modeTime) * TIGHTENS > LINE.TAUT ? "slip off, softly" : "hold still";
  // Whatever you took hold of now would be tight just as she stopped.
  if (!held && quietIn(sim) < NEARLY) return "";
  // She hums again, and it is all right.
  return w.modeTime < 1.1 && !held && sim.landing < -8 ? "go on" : null;
}

function holdingItUp(sim: Sim, { lessons, idle, hold }: Telling): string {
  const { larva: l, last, weaver: w } = sim;
  if (w.mode === "leans") return l.state === "cling" && l.side === last.side ? "hold on" : last.side < 0 ? "take the left side" : "take the right side";
  if (l.state !== "cling") return l.state === "air" && idle > IDLE ? hold : "";
  const charge = chargeOf(l.tension + l.overfill);
  // It is up again, and she has it. What is in your hands is by way of thanks.
  if (w.mode === "braced" && last.thanks) return "let go";
  // However well you know it, too much is too much.
  if (charge > 1) return "too tight";
  if (!lessons.needs("gently")) return "";
  // It is where she will be when you get there that counts.
  const ready = w.mode === "braced" ? w.modeLength - w.modeTime > TOO_LATE : false;
  if (!ready) return charge === 1 ? "not yet" : "";
  return charge === 1 ? "gently" : "keep holding";
}

function atTheLoom(sim: Sim, { lessons, idle, hold }: Telling): string {
  const { larva: l, last, mouth: m } = sim;
  if (last.falling !== null) return "catch them";
  // She is looking at you, and it is not a moment for instructions.
  if (sim.weaver.mode === "stills") return "";
  if (l.state !== "cling") return l.state === "air" && idle > IDLE ? hold : "";
  const coming = sim.shuttles.some((n) => n.wait < COMING && n.y > l.y && n.y < m.y && n.x * n.dir < ARENA.HALF_WIDTH * 0.5);
  if (coming && l.tension >= LINE.TAUT * 0.9 && lessons.needs("loose")) return "loose!";
  if (last.dropped >= sim.plan.also.length || last.beat < last.loose || !lessons.needs("shake")) return "";
  return l.tension >= LINE.FULL ? "let go" : "full, then let go";
}
