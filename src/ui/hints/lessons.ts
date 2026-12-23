/** What you have shown you know. Each thing is worth spelling out a few times, and again if it catches you out. */
import type { Save, Taught } from "../../save/save.ts";
import type { EventHandlers, SimEvent } from "../../sim/events.ts";
import { dispatch } from "../../sim/events.ts";
import type { Sim } from "../../sim/sim.ts";
import { FLING, SLIME } from "../../sim/tuning.ts";
import type { Attack, Hurt } from "../../sim/types.ts";

const TIMES = { spit: 2, drop: 2, yank: 2, weave: 2, thorn: 3, lantern: 2, beam: 4, lift: 1, hit: 4, bite: 2, zip: 2, clear: 2 };
export type Lesson = keyof typeof TIMES;

/** What was missing, for each way of being hurt. */
const MISSED: { readonly [H in Hurt]?: Lesson } = { yank: "yank", thorn: "thorn", barrier: "beam", lift: "lift", drop: "drop", claws: "drop" };

export class Lessons {
  private readonly save: Save;
  private readonly left = { ...TIMES };
  /** This attack has already caught you, so its end is not a lesson learned. */
  private caught = false;
  /** The last attack she began. */
  private wound: Attack = "spit";
  /** Whether you left the wall cleanly. */
  private wasClear = false;

  constructor(save: Save) {
    this.save = save;
  }

  /** Whether something still needs saying. */
  needs(k: Lesson): boolean {
    return this.left[k] > 0;
  }
  /** Skills that need no more explaining, ever. */
  knows(k: Taught): boolean {
    return this.save.data.learned[k];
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
  private learn(k: Taught): void {
    if (this.knows(k)) return;
    this.done(k);
    if (this.needs(k)) return;
    this.save.data.learned[k] = true;
    this.save.write();
  }

  private static readonly HANDLERS: EventHandlers<[me: Lessons, sim: Sim]> = {
    windup(e, me) {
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
    weave: (_e, me) => me.done("weave"),
    hit(e, me, sim) {
      if (e.counter) me.done(me.wound);
      if (e.damage > 0 && sim.phase === "duel") me.done("hit");
      if (e.power >= SLIME.OVERFULL && sim.larva.instar >= 3) me.learn("clear");
    },
    burst(e, me) {
      if (e.fed) me.done("lantern");
    },
    leap(e, me, sim) {
      if (sim.thorns.some((n) => n.side === e.side && Math.abs(n.y - e.y) < 9)) me.done("thorn");
    },
    zip: (_e, me) => me.learn("zip"),
    chew: (_e, me) => me.learn("bite"),
    soar(e, me) {
      me.wasClear = e.power > FLING.MIN_POWER + 0.3;
    },
    cling(_e, me) {
      // Up, and on to a wall again without a scratch: that is the whole of climbing.
      if (me.wasClear) me.done("beam");
      me.wasClear = false;
    },
    lift(e, me) {
      if (!e.on) me.done("lift");
    },
    hurt(e, me) {
      me.wasClear = false;
      me.caught = true;
      const missed = MISSED[e.by];
      if (missed) me.again(missed);
    }
  };
}
