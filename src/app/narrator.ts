import type { SoundEngine } from "../audio/soundEngine.ts";
import type { Camera } from "../render/camera.ts";
import type { Scene } from "../render/scene.ts";
import { shuffled } from "../shared/shuffled.ts";
import type { EventHandlers, SimEvent } from "../sim/events.ts";
import { dispatch } from "../sim/events.ts";
import { floorOf, floorOfLeg } from "../sim/floors.ts";
import type { Sim } from "../sim/sim.ts";
import { INTRODUCTIONS, REMARKS } from "../story/guests.ts";
import { utter } from "../story/speech.ts";
import type { FloorStory } from "../story/story.ts";
import { FLOOR_STORY, FREED, HANGING, KEPT, RETIED, TAKEN, TRICKS, WAKE, WAKE_AGAIN } from "../story/story.ts";
import { Murmurs } from "../ui/subtitles/murmurs.ts";
import type { Staging } from "../ui/subtitles/subtitles.ts";
import { Subtitles } from "../ui/subtitles/subtitles.ts";

/** How near a guest has to be for her to mention them, and how long she leaves it before she mentions another. */
const INTRODUCES = 15;
const BREATH = 7;

/** Who says what, and when. She does not repeat herself after a fall. */
export class Narrator {
  readonly hers: Subtitles;
  private readonly theirs: Murmurs;
  private readonly sound: SoundEngine;
  private readonly camera: Camera;
  /** Whether the two of you have been to the top before. */
  private readonly met: () => boolean;
  /** What she has already said this climb. */
  private readonly said = new Set<string>();
  /** Seconds before she has something to say about anybody else. */
  private rest = 0;
  /** What she was in the middle of. */
  private trick: keyof typeof TRICKS | null = null;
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
    this.once(`arrive${floor}`, storyOf(floor).arrive, first, 0.5);
  }

  on(event: SimEvent, sim: Sim): void {
    dispatch(Narrator.HANDLERS, event, this, sim);
  }

  update(dt: number, staging: Staging): void {
    this.rest = Math.max(0, this.rest - dt);
    this.theirs.update(dt, staging.top);
    this.hers.update(dt, staging);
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

  private once(key: string, lines: readonly string[], first = 0, wait?: number): void {
    if (this.said.has(key)) return;
    this.said.add(key);
    this.hers.say(lines, first, wait);
  }

  /** Something she has not tried on you before, or something you have not got out of before. */
  private tricked(seen: 0 | 1, trick = this.trick): void {
    if (trick) this.once(`${trick}${seen}`, [TRICKS[trick][seen]], 0.1, 0.1);
  }

  private static readonly HANDLERS: EventHandlers<[me: Narrator, sim: Sim]> = {
    wake: (_e, me) => me.once("wake", me.met() ? WAKE_AGAIN : WAKE, 0.5, 0.3),
    ledge(e, me) {
      const { ledge } = storyOf(e.floor);
      if (ledge) me.once(`ledge${e.floor}`, ledge, 0.6, 0.5);
    },
    climb: (_e, me) => me.hers.trail(),
    duel(e, me) {
      me.hers.hush();
      me.once(`duel${e.floor}`, [storyOf(e.floor).duel], 0.5);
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
    },
    swallow: (_e, me) => me.tricked(0, "swallow"),
    boom: (_e, me) => me.tricked(1, "swallow"),
    half: (_e, me, { floor }) => me.once(`half${floor}`, [storyOf(floor).half], 0.5),
    lift(e, me, { floor }) {
      const { lift } = storyOf(floor);
      if (e.on && lift) me.once(`lift${floor}`, [lift], 0.8);
    },
    leg(e, me, { stats }) {
      const floor = floorOfLeg(e.left);
      const { leg, unbitten } = storyOf(floor);
      me.hers.hush(false);
      me.once(`leg${floor}`, [stats.chews ? leg : unbitten ?? leg], 0.45);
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
      const remark = e.deed === "foiled" ? REMARKS[e.kind] : undefined;
      if (!remark || me.rest > 0 || me.hers.speaking) return;
      me.rest = BREATH;
      me.once(`beat${e.kind}`, [remark], 0.7);
    },
    hurt(e, me, sim) {
      if (e.by !== "snap" || !e.hp || me.hers.speaking) return;
      const line = RETIED[sim.stats.slips - 1];
      if (line) me.once("retied" + sim.stats.slips, [line], 0.18);
    },
    hanging(_e, me) {
      // Nothing else is asked of you here. She goes first.
      me.hers.hush(false);
      me.hers.say(HANGING, 1.1, 4);
      me.hers.setForEnding();
    },
    letgo: (_e, me) => me.hers.hush(false),
    kept(_e, me) {
      me.hers.hush(false);
      me.hers.say(KEPT, 1.4, 1.8);
    },
    dead: (_e, me) => me.hers.hush(false)
  };
}

const storyOf = (floor: number): FloorStory => FLOOR_STORY[floor] as FloorStory;
