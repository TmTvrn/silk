/** What she cannot help noticing about how you do it. She has only the line to go by, and has had a great many people on it. */
import type { EventHandlers, SimEvent } from "../sim/events.ts";
import { dispatch } from "../sim/events.ts";
import { chargeOf } from "../sim/larva/charge.ts";
import type { Sim } from "../sim/sim.ts";
import type { Hurt } from "../sim/types.ts";
import type { Noticed } from "../story/story.ts";

/** Good throws running before you have the knack; turns of line round you before you are dizzy; falls in one place that make getting past it worth a word. */
const KNACK = 6;
const DIZZY = 2.5;
const PERSISTS = 3;
/** Against how long she would take to haul you up it asleep: this much of that is quick, and this much is slow. */
const QUICK = 0.65;
const SLOW = 1.75;

/** Guests who would be talked about. A gate has nothing to say to anybody. */
const TALKS: ReadonlySet<Hurt> = new Set(["bellhop", "shears", "lodger", "maitre", "slippers", "woken"]);

export class Notes {
  /** Good throws, one after another, and how many of the others, with nothing going wrong. */
  private throws = 0;
  private together = 0;
  /** You threw yourself on more than a full line, and have not come to harm by it yet. */
  private strained = false;
  /** When this climb began, how long she would take over it with nobody on the line, and how often you had been hurt by then. */
  private began = 0;
  private asleep = 0;
  private hurts = 0;
  private place = "";
  private falls = 0;
  /** Bellhops she has eaten. */
  private eaten = 0;
  /** When the Shears last closed on something. */
  private snip = -1;

  /** How many you have let out, one after another, without a scratch between them. */
  get running(): number {
    return this.together;
  }

  /** You have fallen on the climb you are on, and the last time you fell was there. */
  fallenAt(sim: Sim): boolean {
    return this.falls > 0 && this.place === `${sim.floor}.${sim.ascent}`;
  }

  forget(): void {
    this.throws = this.together = this.falls = this.eaten = 0;
    this.strained = false;
    this.snip = -1;
    this.place = "";
  }

  /** What there is to remark on in that, if anything. */
  on(event: SimEvent, sim: Sim): Noticed | null {
    this.found = null;
    dispatch(Notes.HANDLERS, event, this, sim);
    return this.found;
  }
  private found: Noticed | null = null;

  /** Once you are up it: what there was to say about the climb before this landing. */
  ofTheClimb(sim: Sim, ascent: number): Noticed | null {
    const way = sim.plan.ascents[ascent];
    if (!way) return null;
    if (this.falls >= PERSISTS && this.place === `${sim.floor}.${ascent}`) return "persisted";
    // She does not bring it up with somebody who has never let anybody out: it would mean nothing to them.
    if (sim.freed.length + sim.alreadyFreed.size > 0 && way.who.some((id) => !sim.freed.includes(id) && !sim.alreadyFreed.has(id))) return "missed";
    if (sim.stats.hurts === this.hurts) return "clean";
    const took = sim.stats.time - this.began;
    return took < this.asleep * QUICK ? "quick" : took > this.asleep * SLOW ? "slow" : null;
  }

  private static readonly HANDLERS: EventHandlers<[me: Notes, sim: Sim]> = {
    climb(_e, me, sim) {
      me.began = sim.stats.time;
      // Now, because by the landing it is the next one that is in front of you.
      me.asleep = sim.climbHeight / sim.plan.haulSpeed;
      me.hurts = sim.stats.hurts;
    },
    dead(_e, me, sim) {
      const place = `${sim.floor}.${sim.ascent}`;
      me.falls = me.place === place ? me.falls + 1 : 1;
      me.place = place;
      me.throws = me.together = 0;
    },
    hurt(e, me, sim) {
      me.throws = me.together = 0;
      me.strained = false;
      if (e.hp === 1) me.found = "strand";
      else if (TALKS.has(e.by) && sim.stats.hurtBy[e.by] === 2) me.found = "twice";
    },
    soar(e, me, sim) {
      const charge = chargeOf(e.power);
      if (sim.phase !== "climb") return;
      me.throws = charge > 1 ? me.throws + 1 : 0;
      me.strained = charge === 3;
    },
    // Only once you have come down in one piece.
    cling(_e, me, sim) {
      if (sim.phase !== "climb") return;
      if (me.strained) me.found = "strained";
      else if (me.throws >= KNACK) me.found = "knack";
      me.strained = false;
    },
    zip(_e, me) {
      me.found = "thread";
    },
    cut(e, me) {
      if (e.byLine) me.found = "brood";
    },
    wind(_e, me, sim) {
      if (sim.larva.wound > DIZZY) me.found = "dizzy";
    },
    deadweight(_e, me) {
      me.found = "carried";
    },
    burst(e, me) {
      if (e.fed) me.found = "lamp";
    },
    freed(_e, me) {
      me.together++;
    },
    guest(e, me, sim) {
      if (e.kind === "shears" && e.deed === "acts") me.snip = sim.time;
      else if (e.kind === "sheet" && e.deed === "foiled" && me.snip === sim.time) me.found = "snipped";
    },
    boom(_e, me) {
      if (++me.eaten > 1) me.found = "swallowed";
    },
    caught(_e, me, sim) {
      if (sim.stats.caught >= 3) me.found = "caught";
    }
  };
}
