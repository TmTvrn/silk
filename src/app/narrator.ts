import type { SoundEngine } from "../audio/soundEngine.ts";
import type { Camera } from "../render/camera.ts";
import type { Scene } from "../render/scene.ts";
import { shuffled } from "../shared/shuffled.ts";
import type { EventHandlers, SimEvent } from "../sim/events.ts";
import { dispatch } from "../sim/events.ts";
import { floorOf, floorOfLeg } from "../sim/floors.ts";
import { isDark } from "../sim/hush.ts";
import type { Sim } from "../sim/sim.ts";
import { BETWEEN, INTRODUCTIONS, LATE_INTRODUCTIONS, LATE_REMARKS, REMARKS } from "../story/guests.ts";
import type { LateStory } from "../story/late.ts";
import { LATE_ALONE, LATE_BACK, LATE_DAWDLING, LATE_HANGING, LATE_MOMENTS, LATE_NOTICED, LATE_STORY, LATE_TAKEN, LATE_TRICKS, LATE_WAKE } from "../story/late.ts";
import { utter } from "../story/speech.ts";
import type { FloorStory, Moment, Noticed } from "../story/story.ts";
import { AGAIN, AGAIN_ASKED, ALONE, BACK, BACK_LAST, DAWDLING, FLOOR_STORY, FREED, FREED_AGAIN, HALF_AGAIN, HALF_AGAIN_ASKED, HALF_AGAIN_LAST, HANGING, HERS_TO_SPARE, KEPT, MOMENTS, NOTICED, NOTICED_ASKED, ONE_EACH, OUT_HERE, RETIED, SPARE, TAKEN, TRICKS, WAKE, WAKE_AGAIN } from "../story/story.ts";
import { Murmurs } from "../ui/subtitles/murmurs.ts";
import type { Staging } from "../ui/subtitles/subtitles.ts";
import { Subtitles } from "../ui/subtitles/subtitles.ts";
import { Notes } from "./notes.ts";

/** How near a guest has to be for her to mention them, and how long she leaves it before she mentions another. */
const INTRODUCES = 15;
const BREATH = 7;
/** Seconds of quiet she leaves on the way up before she has anything to say about you: on the floors where you are still learning what your hands are for, a good deal more. What she does not say there she still has for later. */
const roomIn = (sim: Sim): number => (sim.phase !== "climb" ? 0 : sim.floor === 1 || sim.floor === 2 ? 13 : 5);
/** Except for these, which would be nothing a minute later. */
const AT_ONCE: ReadonlySet<Noticed> = new Set(["strand", "carried", "snipped", "persisted"]);
/** Seconds of quiet on a landing before she fills it. */
const DAWDLES = 14;
/** And on the way up, where she only has the line to go by; and how much of a climb must be behind you, and before you, for it. */
const ALONE_AFTER = 19;
const UNDER_WAY = [0.12, 0.8] as const;
/** She does not start on anything about you when the top is as near as this: she would only be cut off, and she says it once. */
const TOO_LATE = 0.93;
/** With this many legs she asks. */
const ASKS = 3;

/** Who says what, and when. She does not repeat herself after a fall. */
export class Narrator {
  readonly hers: Subtitles;
  private readonly theirs: Murmurs;
  private readonly sound: SoundEngine;
  private readonly camera: Camera;
  /** Whether the two of you have been to the top before. */
  private readonly met: () => boolean;
  /** Whether somebody had been let out before, some other time you were here. */
  before: (id: number) => boolean = () => false;
  /** After hours she has other things to say. */
  late = false;
  /** What she has already said this climb. */
  private readonly said = new Set<string>();
  /** Seconds before she has something to say about anybody else. */
  private rest = 0;
  /** Seconds since anybody said anything, and what she has said to fill them. */
  private quiet = 0;
  private dawdled = 0;
  /** What she was in the middle of. */
  private trick: keyof typeof TRICKS | null = null;
  private readonly nextSpare = shuffled(SPARE);
  /** What she has noticed about how you do it. */
  private readonly notes = new Notes();
  /** Somebody else has something to add, in so many seconds. */
  private reply: { t: number; say: () => void } | null = null;

  constructor(box: HTMLElement, sound: SoundEngine, scene: Scene, met: () => boolean) {
    this.met = met;
    this.hers = new Subtitles(box);
    this.theirs = new Murmurs(box);
    this.sound = sound;
    this.camera = scene.camera;
    this.hers.onSpeak = (u) => {
      sound.speak(u);
      scene.weaver.temper.talk = u.dur;
    };
    this.hers.onHush = () => {
      sound.hush();
      scene.weaver.temper.talk = 0;
    };
  }

  /** Another climb, on which none of it has been said. */
  forget(): void {
    this.said.clear();
    this.dawdled = 0;
    this.notes.forget();
  }
  /** Nobody says anything. */
  clear(): void {
    this.hers.clear();
    this.theirs.clear();
    this.reply = null;
  }

  /** She says her piece as you reach a landing. */
  arrive(floor: number, first: number): void {
    this.once(`arrive${floor}`, this.storyOf(floor).arrive, first, 0.5);
  }

  /** You had left off, and here you are. */
  back(legs: number): void {
    this.hers.say([legs < 2 ? BACK_LAST : this.late ? LATE_BACK : BACK], 0.5);
  }

  on(event: SimEvent, sim: Sim): void {
    const noticed = this.notes.on(event, sim);
    // What happens comes first; then what she makes of how you did it, if she is not still talking about that. What two of her guests do to each other is better than either.
    if (noticed === "snipped") this.notice(noticed, sim);
    dispatch(Narrator.HANDLERS, event, this, sim);
    if (noticed) this.notice(noticed, sim);
  }

  update(dt: number, staging: Staging): void {
    this.quiet = this.hers.speaking ? 0 : this.quiet + dt;
    this.rest = Math.max(0, this.rest - dt);
    if (this.reply && (this.reply.t -= dt) <= 0) {
      this.reply.say();
      this.reply = null;
    }
    this.theirs.update(dt, staging.top);
    this.hers.update(dt, staging);
  }

  /** Somebody has tied a strand on for you: one of those you let out or, if there are none of them, her. */
  tiedOn(freed: readonly number[], legs: number): void {
    const line = this.nextSpare();
    const who = freed[freed.length - 1];
    if (who === undefined) this.hers.say([HERS_TO_SPARE[legs > 1 ? 0 : 1]], 0.8);
    else {
      this.theirs.add(line, { x: 0.5, y: 0.5 });
      this.sound.squeak(utter(line, 0.115), who);
    }
  }

  /** You have been hanging about on a landing. She has one leg left on the last of them, and saves her breath. */
  dawdle(sim: Sim): void {
    if (sim.phase !== "rest" || sim.act !== "fight" || sim.legsLeft < 2 || Math.min(this.quiet, sim.shaft.restTime) < DAWDLES) return;
    const line = (this.late ? LATE_DAWDLING : DAWDLING)[this.dawdled];
    this.quiet = 0;
    if (!line) return;
    this.dawdled++;
    this.hers.say([line]);
  }

  /** It has been quiet on the line for a while. Not in the dark: there she is listening. */
  alone(sim: Sim): void {
    if (sim.phase !== "climb" || sim.act !== "fight" || this.quiet < ALONE_AFTER || this.rest > 0 || isDark(sim)) return;
    if (sim.climbed < UNDER_WAY[0] || sim.climbed > UNDER_WAY[1] || sim.larva.state === "dead") return;
    const key = `alone${sim.floor}.${sim.ascent}`;
    const line = (this.late ? LATE_ALONE : ALONE)[sim.floor]?.[sim.ascent];
    if (line && !this.said.has(key)) this.once(key, [line]);
    else if (this.notes.fallenAt(sim) && sim.legsLeft > 1) {
      this.saysNext(sim.legsLeft <= ASKS ? AGAIN_ASKED : AGAIN);
    }
  }

  /** Anybody new. She introduces them, once, if she is not in the middle of something. */
  meet(sim: Sim): void {
    if (sim.phase !== "climb" || sim.act !== "fight" || this.rest > 0 || this.hers.speaking) return;
    // Whoever is next can be introduced as well as the first of them, if she has only just finished saying something.
    if (this.quiet < Math.min(5, roomIn(sim) - 5)) return;
    const { larva: l } = sim;
    const g = sim.guests.find((n) => !this.said.has(`meet${n.kind}`) && n.y > l.y - 2 && n.y - l.y < INTRODUCES);
    if (!g) return;
    this.rest = BREATH;
    this.once(`meet${g.kind}`, [(this.late ? LATE_INTRODUCTIONS : INTRODUCTIONS)[g.kind]]);
  }

  private storyOf(floor: number): LateStory {
    return (this.late ? LATE_STORY : FLOOR_STORY)[floor] as Omit<FloorStory, "door">;
  }
  private once(key: string, lines: readonly string[], first = 0, wait?: number): void {
    if (this.said.has(key)) return;
    this.said.add(key);
    this.hers.say(lines, first, wait);
  }

  /** The first of them she has not said yet, if there is one. */
  private saysNext(lines: readonly string[]): void {
    const next = lines.find((l) => !this.said.has(l));
    if (next) this.once(next, [next], 0.5);
  }

  /** Something she has not tried on you before, or something you have not got out of before. */
  private tricked(seen: 0 | 1, trick = this.trick): void {
    if (trick) this.once(`${trick}${seen}`, [(this.late ? LATE_TRICKS : TRICKS)[trick][seen]], 0.1, 0.1);
  }

  /** One of the turns of the story, the first time it comes. She breaks off whatever she was saying. */
  private moment(which: Moment, wait = 0.4, gap = wait): void {
    if (this.said.has(which)) return;
    this.hers.hush(false);
    this.once(which, (this.late ? LATE_MOMENTS : MOMENTS)[which], wait, gap);
  }

  /** She remarks on it, once, if there is nothing better being said. Not in the dark, where she is listening. By the last leg she has breath for only one of these. */
  private notice(what: Noticed, sim: Sim): void {
    if (this.hers.speaking || isDark(sim) || (sim.phase === "climb" && sim.climbed > TOO_LATE)) return;
    if (!AT_ONCE.has(what) && this.quiet < roomIn(sim)) return;
    const last = sim.legsLeft < 2;
    if (last && what !== "strand") return;
    this.rest = BREATH;
    this.once(`notice ${what}`, [last ? ONE_EACH : this.remarkOn(what, sim)], 0.5);
  }

  /** The same on a landing, when she has said her piece: once to a floor, and only for whoever is still there to hear it. */
  private adds(what: Noticed, sim: Sim): void {
    const [here, key] = [`remarked${sim.floor}`, `notice ${what}`];
    if (sim.legsLeft < 2 || this.said.has(here) || this.said.has(key)) return;
    this.said.add(here).add(key);
    this.hers.add(this.remarkOn(what, sim), 0.7);
  }

  private remarkOn(what: Noticed, sim: Sim): string {
    return (sim.legsLeft <= ASKS && NOTICED_ASKED[what]) || (this.late && LATE_NOTICED[what]) || NOTICED[what];
  }

  /** One of those you let out, if any of them are up there, has another idea about where you should be. */
  private outHere(sim: Sim): void {
    const who = sim.freed[sim.freed.length - 1] ?? [...sim.alreadyFreed].pop();
    if (who === undefined) return;
    this.reply = {
      t: 2.8,
      say: () => {
        this.theirs.add(OUT_HERE, this.camera.project(sim.larva.x, sim.larva.y + 3));
        this.sound.squeak(utter(OUT_HERE, 0.115), who);
      }
    };
  }

  private static readonly HANDLERS: EventHandlers<[me: Narrator, sim: Sim]> = {
    wake: (_e, me) => me.once("wake", me.late ? LATE_WAKE : me.met() ? WAKE_AGAIN : WAKE, 0.5, 0.3),
    ledge(e, me, sim) {
      const { ledge, second } = me.storyOf(e.floor);
      const lines = e.ascent > 1 ? second : ledge;
      const about = me.notes.ofTheClimb(sim, e.ascent - 1);
      // Whoever has had a hard time of it hears about that first. Anything else can wait until she has said what there is to say about where you are.
      if (about === "persisted") me.notice(about, sim);
      if (lines) me.once(`ledge${e.floor}.${e.ascent}`, lines, 0.6, 0.5);
      if (about && about !== "persisted") me.adds(about, sim);
    },
    climb: (_e, me) => me.hers.trail(),
    duel(e, me) {
      me.hers.hush();
      const { duel } = me.storyOf(e.floor);
      if (duel) me.once(`duel${e.floor}`, [duel], 0.5);
    },
    windup(e, me) {
      me.trick = e.attack === "slack" || e.attack === "waltz" || e.attack === "embrace" ? e.attack : null;
      me.tricked(0);
    },
    whip(e, me) {
      if (e.taken) me.tricked(1, "slack");
    },
    hit(e, me) {
      if (e.counter && me.trick === "waltz") me.tricked(1);
      else if (me.said.has("caught0")) me.tricked(1, "caught");
    },
    caught: (_e, me) => me.tricked(0, "caught"),
    swallow: (_e, me) => me.tricked(0, "swallow"),
    boom: (_e, me) => me.tricked(1, "swallow"),
    half(_e, me, { floor, legsLeft }) {
      const { half } = me.storyOf(floor);
      if (me.said.has(`half${floor}`)) me.saysNext(legsLeft < 2 ? HALF_AGAIN_LAST : legsLeft <= ASKS ? HALF_AGAIN_ASKED : HALF_AGAIN);
      else if (half) me.once(`half${floor}`, [half], 0.5);
    },
    lift(e, me, { floor }) {
      const { lift } = me.storyOf(floor);
      if (e.on && lift) me.once(`lift${floor}`, [lift], 0.8);
    },
    leg(e, me, { stats }) {
      const floor = floorOfLeg(e.index);
      const { leg, unbitten } = me.storyOf(floor);
      me.hers.hush(false);
      if (leg) me.once(`leg${floor}`, [stats.chews ? leg : unbitten ?? leg], 0.45);
    },
    freed(e, me, sim) {
      const line = (me.late && me.before(e.id) ? FREED_AGAIN : FREED)[e.id] ?? "";
      me.theirs.add(line, me.camera.project(e.x, e.y));
      me.sound.squeak(utter(line, 0.115), e.id);
      // She has noticed, after they have had their say. She does not on the way down, or at the loom: there they are falling.
      if (sim.phase !== "climb" || me.hers.speaking) return;
      const floor = floorOf(e.id);
      const taken = (me.late ? LATE_TAKEN : TAKEN)[floor];
      if (me.quiet < roomIn(sim)) return;
      if (me.notes.running === 3 && sim.legsLeft > 1) me.once("notice three", [me.remarkOn("three", sim)], 2.4);
      else if (taken) me.once(`taken${floor}`, [taken], 2.4);
    },
    guest(e, me, sim) {
      const between = e.by && e.deed !== "stirs" && BETWEEN[`${e.kind} by ${e.by}`];
      if (between && sim.legsLeft > 1 && !me.hers.speaking && !isDark(sim)) {
        me.rest = BREATH;
        me.once(`between ${e.kind} ${e.by}`, [between[me.late ? 1 : 0]], 0.8);
        return;
      }
      const remark = e.deed === "foiled" || e.deed === "outdone" ? (me.late ? LATE_REMARKS : REMARKS)[e.kind] : undefined;
      if (!remark || sim.legsLeft < 2 || me.rest > 0 || me.hers.speaking) return;
      me.rest = BREATH;
      me.once(`beat${e.kind}`, [remark], 0.7);
    },
    hurt(e, me, sim) {
      if (e.by === "light" && sim.phase === "duel" && !me.said.has("burns")) {
        me.moment("burns", 0.3);
        me.outHere(sim);
      }
      if (e.by !== "snap" || e.hp < 2 || sim.legsLeft < 2 || me.hers.speaking) return;
      const line = RETIED[sim.stats.slips - 1];
      if (line) me.once("retied" + sim.stats.slips, [line], 0.18);
    },
    hanging(_e, me) {
      // Nothing else is asked of you here. She goes first.
      me.hers.hush(false);
      me.hers.say(me.late ? LATE_HANGING : HANGING, 1.1, 4);
      me.hers.setForEnding();
    },
    letgo: (_e, me) => me.hers.hush(false),
    above(_e, me) {
      // She has still to say goodbye to that leg.
      me.once("above", (me.late ? LATE_MOMENTS : MOMENTS).above, 1.6, 0.6);
    },
    twang: (_e, me) => me.moment("twang"),
    saw(e, me) {
      // A quick pair of hands is at it before she has finished with the leg. There are more strands than one.
      if (e.left === 1) me.moment("thread", 0.2);
      else if (!me.hers.talking) me.moment("saw", 0.2);
    },
    mended: (_e, me) => me.moment("mended"),
    falling: (_e, me) => me.moment("falling", 1.6),
    notch: (e, me) => me.moment(e.left === 1 ? "lastNotch" : "notch"),
    tips: (_e, me) => me.moment("tips", 0.15),
    righted: (_e, me) => me.moment("righted", 0.3),
    stops: (_e, me) => me.moment("stops", 0.5),
    heard: (_e, me) => me.moment("heard", 0.3),
    through: (_e, me) => me.moment("through", 0.8),
    dropsOne: (_e, me) => me.moment("dropsOne", 0.2),
    dared(_e, me) {
      if (!me.hers.speaking) me.moment("dared", 0.6);
    },
    caughtOne: (_e, me) => me.moment("caughtOne", 0.9),
    lostOne: (_e, me) => me.moment("lostOne", 0.5),
    kept(_e, me) {
      me.hers.hush(false);
      me.hers.say(KEPT, 1.4, 1.8);
    },
    dead: (_e, me) => me.hers.hush(false)
  };
}
