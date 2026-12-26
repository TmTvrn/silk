import type { SoundEngine } from "../audio/soundEngine.ts";
import type { Camera } from "../render/camera.ts";
import type { Scene } from "../render/scene.ts";
import { shuffled } from "../shared/shuffled.ts";
import type { EventHandlers, SimEvent } from "../sim/events.ts";
import { dispatch } from "../sim/events.ts";
import { floorOf, floorOfLeg } from "../sim/floors.ts";
import type { Sim } from "../sim/sim.ts";
import { INTRODUCTIONS, REMARKS } from "../story/guests.ts";
import { LATE_HANGING, LATE_STORY, LATE_WAKE } from "../story/late.ts";
import { utter } from "../story/speech.ts";
import type { FloorStory } from "../story/story.ts";
import { DAWDLING, FLOOR_STORY, FREED, HANGING, HERS_TO_SPARE, KEPT, MOMENTS, RETIED, SPARE, TAKEN, TRICKS, WAKE, WAKE_AGAIN } from "../story/story.ts";
import { Murmurs } from "../ui/subtitles/murmurs.ts";
import type { Staging } from "../ui/subtitles/subtitles.ts";
import { Subtitles } from "../ui/subtitles/subtitles.ts";

/** How near a guest has to be for her to mention them, and how long she leaves it before she mentions another. */
const INTRODUCES = 15;
const BREATH = 7;
/** Seconds of quiet on a landing before she fills it. */
const DAWDLES = 14;

/** Who says what, and when. She does not repeat herself after a fall. */
export class Narrator {
  readonly hers: Subtitles;
  private readonly theirs: Murmurs;
  private readonly sound: SoundEngine;
  private readonly camera: Camera;
  /** Whether the two of you have been to the top before. */
  private readonly met: () => boolean;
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
  private readonly nextTaken = shuffled(TAKEN);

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
  }
  /** Nobody says anything. */
  clear(): void {
    this.hers.clear();
    this.theirs.clear();
  }

  /** She says her piece as you reach a landing. */
  arrive(floor: number, first: number): void {
    this.once(`arrive${floor}`, this.storyOf(floor).arrive, first, 0.5);
  }

  on(event: SimEvent, sim: Sim): void {
    dispatch(Narrator.HANDLERS, event, this, sim);
  }

  update(dt: number, staging: Staging): void {
    this.quiet = this.hers.speaking ? 0 : this.quiet + dt;
    this.rest = Math.max(0, this.rest - dt);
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
    if (sim.phase !== "rest" || sim.act !== "fight" || sim.legsLeft < 2 || this.quiet < DAWDLES) return;
    const line = DAWDLING[this.dawdled];
    this.quiet = 0;
    if (!line) return;
    this.dawdled++;
    this.hers.say([line]);
  }

  /** Anybody new. She introduces them, once, if she is not in the middle of something. */
  meet(sim: Sim): void {
    if (sim.phase !== "climb" || sim.act !== "fight" || this.rest > 0 || this.hers.speaking) return;
    const { larva: l } = sim;
    const g = sim.guests.find((n) => !this.said.has(`meet${n.kind}`) && n.y > l.y - 2 && n.y - l.y < INTRODUCES);
    if (!g) return;
    this.rest = BREATH;
    this.once(`meet${g.kind}`, [INTRODUCTIONS[g.kind]]);
  }

  private storyOf(floor: number): Omit<FloorStory, "door"> {
    return (this.late ? LATE_STORY : FLOOR_STORY)[floor] as Omit<FloorStory, "door">;
  }
  private once(key: string, lines: readonly string[], first = 0, wait?: number): void {
    if (this.said.has(key)) return;
    this.said.add(key);
    this.hers.say(lines, first, wait);
  }

  /** Something she has not tried on you before, or something you have not got out of before. */
  private tricked(seen: 0 | 1, trick = this.trick): void {
    if (trick) this.once(`${trick}${seen}`, [TRICKS[trick][seen]], 0.1, 0.1);
  }

  /** One of the turns of the story, the first time it comes. She breaks off whatever she was saying. */
  private moment(which: keyof typeof MOMENTS, wait = 0.4): void {
    if (this.said.has(which)) return;
    this.hers.hush(false);
    this.once(which, MOMENTS[which], wait, wait);
  }

  private static readonly HANDLERS: EventHandlers<[me: Narrator, sim: Sim]> = {
    wake: (_e, me) => me.once("wake", me.late ? LATE_WAKE : me.met() ? WAKE_AGAIN : WAKE, 0.5, 0.3),
    ledge(e, me) {
      const { ledge } = me.storyOf(e.floor);
      if (ledge) me.once(`ledge${e.floor}`, ledge, 0.6, 0.5);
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
    half(_e, me, { floor }) {
      const { half } = me.storyOf(floor);
      if (half) me.once(`half${floor}`, [half], 0.5);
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
    freed(e, me) {
      const line = FREED[e.id] ?? "";
      me.theirs.add(line, me.camera.project(e.x, e.y));
      me.sound.squeak(utter(line, 0.115), e.id);
      // She has noticed, after they have had their say.
      const key = `taken${floorOf(e.id)}`;
      if (!me.said.has(key) && !me.hers.speaking) me.once(key, [me.nextTaken()], 2.4);
    },
    guest(e, me) {
      const remark = e.deed === "foiled" || e.deed === "outdone" ? REMARKS[e.kind] : undefined;
      if (!remark || me.rest > 0 || me.hers.speaking) return;
      me.rest = BREATH;
      me.once(`beat${e.kind}`, [remark], 0.7);
    },
    hurt(e, me, sim) {
      if (e.by === "light" && sim.phase === "duel") me.moment("burns", 0.3);
      if (e.by !== "snap" || !e.hp || me.hers.speaking) return;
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
      me.once("above", MOMENTS.above, 1.6, 0.6);
    },
    twang: (_e, me) => me.moment("twang"),
    saw: (e, me) => me.moment(e.left === 1 ? "thread" : "saw", 0.2),
    mended: (_e, me) => me.moment("mended"),
    falling: (_e, me) => me.moment("falling", 1.6),
    notch: (e, me) => me.moment(e.left === 1 ? "lastNotch" : "notch"),
    stops: (_e, me) => me.moment("stops", 0.5),
    heard: (_e, me) => me.moment("heard", 0.3),
    through: (_e, me) => me.moment("through", 0.8),
    dropsOne: (_e, me) => me.moment("dropsOne", 0.2),
    caughtOne: (_e, me) => me.moment("caughtOne", 0.9),
    lostOne: (_e, me) => me.moment("lostOne", 0.5),
    kept(_e, me) {
      me.hers.hush(false);
      me.hers.say(KEPT, 1.4, 1.8);
    },
    dead: (_e, me) => me.hers.hush(false)
  };
}
