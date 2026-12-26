/** What you have shown you know. Each thing is worth spelling out a few times, and again if it catches you out. */
import type { Save, Taught } from "../../save/save.ts";
import type { EventHandlers, SimEvent } from "../../sim/events.ts";
import { dispatch } from "../../sim/events.ts";
import { isDark } from "../../sim/hush.ts";
import type { Sim } from "../../sim/sim.ts";
import { FLING, LINE, SLIME } from "../../sim/tuning.ts";
import type { Attack, Hurt } from "../../sim/types.ts";
import { covers, guarding } from "../../sim/weaver/guard.ts";

const TIMES = { spit: 2, drop: 2, yank: 2, weave: 2, thorn: 3, lantern: 2, beam: 4, lift: 1, hit: 4, bite: 2, zip: 2, clear: 2, roll: 1, bounce: 1, guard: 3, slack: 2, waltz: 3, embrace: 3,
  cut: 2, brake: 1, catch: 1, limp: 2, hush: 2, gently: 2, loose: 2, shake: 2, shade: 3 };
export type Lesson = keyof typeof TIMES;

/** What was missing, for each way of being hurt. */
const MISSED: { readonly [H in Hurt]?: Lesson } = { yank: "yank", thorn: "thorn", barrier: "beam", lift: "lift", drop: "drop", claws: "drop", bite: "bite", web: "weave", shuttle: "roll" };

export class Lessons {
  private readonly save: Save;
  private readonly left = { ...TIMES };
  /** This attack has already caught you, so its end is not a lesson learned. */
  private caught = false;
  /** The last attack she began. */
  private wound: Attack = "spit";
  /** She has strung a web, and it has not yet gone by. */
  private webbed = false;
  /** Your teeth have been in her, and nothing has come of it. */
  private bitten = false;
  /** Whether you left the wall cleanly. */
  private wasClear = false;
  /** A loose throw has just come off her, and nobody has said why yet. */
  private bounced = false;
  /** The ring has shut, and it is about to be plain whether that was on you. */
  private ringed = false;
  /** She has been listening, and has not heard you yet. */
  private quiet = false;

  constructor(save: Save) {
    this.save = save;
  }

  /** Whether something still needs saying. */
  needs(k: Lesson): boolean {
    return this.left[k] > 0;
  }
  /** Skills that need no more explaining, unless they are what hurts you. */
  knows(k: Taught): boolean {
    return this.save.data.learned[k];
  }

  /** Whether there is a bounce to explain. Asking takes it. */
  takeBounce(): boolean {
    const { bounced } = this;
    this.bounced = false;
    return bounced;
  }

  on(event: SimEvent, sim: Sim): void {
    dispatch(Lessons.HANDLERS, event, this, sim);
  }

  private done(k: Lesson): void {
    this.left[k] = Math.max(0, this.left[k] - 1);
  }
  private again(k: Lesson, times = 2): void {
    this.left[k] = Math.max(times, this.left[k]);
  }
  private forget(k: Taught): void {
    if (!this.knows(k)) return;
    this.save.data.learned[k] = false;
    this.save.write();
  }
  private learn(k: Taught): void {
    if (this.knows(k)) return;
    this.done(k);
    if (this.needs(k)) return;
    this.save.data.learned[k] = true;
    this.save.write();
  }

  private unwebbed(): void {
    this.webbed = false;
    this.done("weave");
  }

  private static readonly HANDLERS: EventHandlers<[me: Lessons, sim: Sim]> = {
    windup(e, me, sim) {
      // Until it has gone by she does nothing but aim, so this is where it shows that it did.
      if (me.ringed && !me.caught) me.done("embrace");
      me.ringed = false;
      if (me.webbed && !sim.barriers.some((n) => n.kind === "web" && n.y > sim.larva.y - 2)) me.unwebbed();
      me.wound = e.attack;
      me.caught = false;
    },
    splat: (_e, me) => me.done("spit"),
    slimed(e, me) {
      // Caught by one: it was not understood after all.
      if (!e.wall) me.again("spit", 1);
    },
    // Held until the wall gave you up: the sound of a full line has not sunk in yet.
    slip: (_e, me, sim) => me.again(sim.phase === "duel" ? "hit" : "beam"),
    land(_e, me) {
      if (!me.caught) me.done("drop");
    },
    yank(e, me) {
      if (e.held) me.done("yank");
    },
    weave(_e, me) {
      me.webbed = true;
    },
    whip(e, me) {
      if (e.taken) me.done("slack");
      else me.again("slack");
    },
    embrace(_e, me) {
      me.ringed = true;
    },
    tear: (_e, me) => me.unwebbed(),
    hit(e, me, sim) {
      if (e.counter) me.done(me.wound);
      if (e.damage === 0 && e.power < LINE.TAUT && me.needs("bounce")) {
        me.bounced = true;
        me.done("bounce");
      }
      if (e.damage > 0 && sim.plan.last === "truce") me.done("gently");
      else if (e.damage > 0 && sim.plan.last === "shade") me.done("shade");
      else if (e.damage > 0 && sim.phase === "duel") me.done("hit");
      if (e.power >= SLIME.OVERFULL && sim.larva.instar >= 3) me.learn("clear");
    },
    burst(e, me) {
      if (e.fed) me.done("lantern");
    },
    leap(e, me, sim) {
      if (guarding(sim) && covers(sim, e.side)) me.done("guard");
      if (sim.thorns.some((n) => n.side === e.side && Math.abs(n.y - e.y) < 9)) me.done("thorn");
    },
    zip: (_e, me) => me.learn("zip"),
    // Rolled up with a shuttle's wire across the shaft: that is what it is for.
    wind(_e, me, sim) {
      if (sim.shuttles.some((n) => sim.larva.y > n.y + 0.5)) me.learn("roll");
    },
    chew(_e, me) {
      me.bitten = true;
    },
    soar(e, me, sim) {
      if (sim.phase === "climb" && sim.way.slack) me.done("limp");
      me.wasClear = e.power > FLING.MIN_POWER + 0.3;
    },
    cling(_e, me, sim) {
      if (sim.phase === "fall") me.done("brake");
      // Back on a wall, and she never got her claws in: that is a bite.
      if (me.bitten) me.learn("bite");
      me.bitten = false;
      // Up, and on to a wall again without a scratch: that is the whole of climbing.
      if (me.wasClear) me.done("beam");
      me.wasClear = false;
    },
    lift(e, me) {
      if (!e.on) me.done("lift");
    },
    saw: (_e, me) => me.done("cut"),
    twang: (_e, me) => me.again("cut", 1),
    freed(_e, me, sim) {
      if (sim.phase === "fall") me.done("catch");
    },
    listens(_e, me) {
      me.quiet = true;
    },
    heard(_e, me) {
      me.quiet = false;
      me.again("hush");
    },
    hums(_e, me) {
      if (me.quiet) me.done("hush");
      me.quiet = false;
    },
    dropsOne: (_e, me) => me.done("shake"),
    shuttle(e, me, sim) {
      // Off it goes, and it is slack in your hands.
      if (e.off && sim.plan.last === "loom" && sim.phase === "duel" && sim.larva.state === "cling" && sim.larva.tension < LINE.TAUT) me.done("loose");
    },
    // She had you by the claws: it was over you, and you went anyway.
    caught: (_e, me) => me.again("guard"),
    hurt(e, me, sim) {
      me.wasClear = false;
      me.caught = true;
      if (e.by === "snap" && sim.plan.last === "loom") me.again("loose");
      if (e.by === "light" && sim.phase === "duel") me.again("shade", 1);
      // She heard you. That is no lesson about her claws.
      if (e.by === "claws" && isDark(sim)) return;
      // What she tried on you last, on some other floor, has nothing to do with it.
      if (sim.plan.last || sim.phase === "cut" || sim.phase === "fall") return;
      if (me.wound === "embrace" && e.by === "claws") return me.again("embrace");
      if (me.wound === "waltz" && e.by === "yank") return me.again("waltz");
      if (e.by === "web") me.webbed = false;
      if (e.by === "bite") me.forget("bite");
      if (e.by === "shuttle") me.forget("roll");
      me.bitten = false;
      const missed = MISSED[e.by];
      if (missed) me.again(missed);
    }
  };
}
