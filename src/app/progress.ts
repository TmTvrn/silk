import type { Climb, Save } from "../save/save.ts";
import { newClimb } from "../save/save.ts";
import type { EventHandlers, SimEvent } from "../sim/events.ts";
import { dispatch } from "../sim/events.ts";
import { floorOfLeg } from "../sim/floors.ts";
import type { Sim } from "../sim/sim.ts";
import type { Difficulty } from "../sim/types.ts";
import { clock } from "../ui/text.ts";

/** Falls in one place before somebody ties a strand on for you, and the most that anybody will. */
const STUCK = 3;
const MOST_SPARE = 2;

/** How near a guest has to come to go into the book. */
const MEETS = 13;

/**
 * The climb you are on, and what of it is worth keeping. Everything the game
 * does to the save as you play happens here.
 */
export class Progress {
  readonly save: Save;
  climb: Climb;
  /** Playing a floor off the board while another climb waits: this one is not kept. */
  private visiting = false;
  /** Time already on the climb's clock when this attempt began. */
  private before: number;

  /** `floor` is where a climb starts if there is none to go on with. */
  constructor(save: Save, floor: number) {
    this.save = save;
    this.climb = save.data.climb ?? newClimb("true", floor);
    this.before = this.climb.time;
  }

  /** How often you have fallen, and where: whoever is stuck gets a hand. */
  private stuck = { at: "", falls: 0 };
  private get place(): string {
    const { ascent, duel, floor } = this.climb;
    return `${floor}.${duel ? "duel" : ascent}`;
  }
  /** Strands that somebody has tied on for you here. Nobody does that for whoever asked for only one. */
  get spare(): number {
    if (this.climb.ease === "bare" || this.stuck.at !== this.place) return 0;
    return Math.min(MOST_SPARE, Math.floor(this.stuck.falls / STUCK));
  }
  /** Whether that is one more than there was the last time. */
  get another(): boolean {
    return this.spare > 0 && this.stuck.falls % STUCK === 0 && this.stuck.falls <= STUCK * MOST_SPARE;
  }

  fell(): void {
    const { place, stuck } = this;
    this.climb.falls++;
    this.stuck = { at: place, falls: stuck.at === place ? stuck.falls + 1 : 1 };
  }

  /** Another try at it. */
  attempt(): void {
    this.before = this.climb.time;
  }
  /** Puts this attempt's time on the climb's clock. */
  bank(sim: Sim): void {
    this.climb.time = this.before + sim.stats.time;
  }
  /** What happens on a visit is worth keeping, but it does not make this the window with the climb in it. */
  put(): void {
    this.save.write(!this.visiting);
  }
  /** Writes the climb down, unless it is only a visit or is over. */
  keep(sim: Sim): void {
    const { data } = this.save;
    if (!this.visiting && sim.act !== "won") data.climb = this.climb;
    data.reached = Math.max(data.reached, this.climb.floor);
    this.put();
  }
  /** Leaves off here, to go on another time. */
  leave(sim: Sim): void {
    this.bank(sim);
    if (!this.visiting) this.keep(sim);
  }

  // ── Choosing a climb ────────────────────────────────────────────────────

  /** Whatever climb is waiting, or a new one much like the last. */
  goHome(): void {
    this.visiting = false;
    this.climb = this.save.data.climb ?? newClimb(this.climb.ease === "gentle" ? "gentle" : "true");
  }
  goToFloor(n: number): void {
    const { climb } = this.save.data;
    // One that has not been begun has nobody waiting on it.
    const waiting = climb && (climb.time > 0 || climb.floor > climb.from) ? climb : null;
    if (waiting && waiting.floor === n) {
      this.climb = waiting;
      this.climb.duel = false;
      this.climb.ascent = 0;
      this.visiting = false;
      return;
    }
    this.visiting = waiting !== null;
    // Those already out stay out, so whoever is left is easy to see.
    this.climb = newClimb(this.climb.ease, n, this.save.data.freed);
  }
  startOver(ease: Difficulty): void {
    this.visiting = false;
    this.climb = newClimb(ease);
    // Put down at once: how you chose to climb should outlast a closed window.
    this.save.data.climb = this.climb;
    this.put();
  }
  setGentle(on: boolean): void {
    this.climb.ease = on ? "gentle" : "true";
    if (!this.visiting) this.save.data.climb = this.climb;
    this.put();
  }

  // ── What happens on it ──────────────────────────────────────────────────

  on(event: SimEvent, sim: Sim): void {
    dispatch(HANDLERS, event, this, sim);
  }

  /** That is a floor done with: how long it took, if it was never done faster. */
  timed(n: number, sim: Sim): void {
    this.bank(sim);
    const { floors } = this.save.data;
    const took = this.climb.time - this.climb.since;
    const best = floors[n] ?? 0;
    if (best === 0 || took < best) floors[n] = took;
    this.put();
  }

  /** Anybody new, near enough to have been introduced. They are put down with whatever is put down next. */
  meet(sim: Sim): void {
    if (sim.act !== "fight") return;
    const { met } = this.save.data;
    for (const g of sim.guests) if (!met.includes(g.kind) && Math.abs(g.y - sim.larva.y) < MEETS) met.push(g.kind);
  }

  /** To the top. Returns what there is to say about it. */
  finish(sim: Sim): string {
    this.bank(sim);
    const { climb, save } = this;
    const first = !save.finished;
    save.data.endings[sim.kept ? "kept" : "let"] = true;
    const whole = climb.from === 0;
    const best = save.data.best[climb.ease] ?? 0;
    const fastest = best === 0 || climb.time < best;
    if (whole && fastest) save.data.best[climb.ease] = climb.time;
    if (!this.visiting) save.data.climb = null;
    this.put();
    if (first) return "There are two more ways up now: on one strand, and after hours.";
    if (!whole) return "";
    return fastest ? "your fastest yet" : `best ${clock(best)}`;
  }
}

const HANDLERS: EventHandlers<[me: Progress, sim: Sim]> = {
  floor(e, me, sim) {
    me.bank(sim);
    me.climb.floor = e.floor;
    me.climb.ascent = 0;
    me.climb.duel = false;
    me.keep(sim);
  },
  ledge(e, me, sim) {
    me.bank(sim);
    me.climb.ascent = e.ascent;
    me.keep(sim);
  },
  climb(e, me, sim) {
    me.bank(sim);
    if (e.ascent === 0) me.climb.since = me.climb.time;
  },
  duel(_e, me, sim) {
    me.bank(sim);
    me.climb.duel = true;
    me.keep(sim);
  },
  leg(e, me, sim) {
    me.timed(floorOfLeg(e.index), sim);
  },
  // Nobody is fought in the Nursery. Getting by is what counts there.
  through(e, me, sim) {
    me.timed(e.floor, sim);
  },
  guest(e, me) {
    const { bested } = me.save.data;
    if ((e.deed === "foiled" || e.deed === "outdone") && !bested.includes(e.kind)) bested.push(e.kind);
  },
  freed(e, me, sim) {
    const { freed } = me.save.data;
    me.climb.freed.push(e.id);
    if (!freed.includes(e.id)) freed.push(e.id);
    me.keep(sim);
  },
  dead(_e, me, sim) {
    me.fell();
    me.leave(sim);
  }
};
