import type { SimEvent } from "../sim/events.ts";
import type { Sim } from "../sim/sim.ts";
import type { Dir } from "../sim/types.ts";

/** Milliseconds between the two taps of a double one. */
const DOUBLE = 300;

/**
 * Holding on without holding anything down. A tap takes hold of a side, the same
 * again lets go, and the other one leaps. The rules see an ordinary hand.
 */
export class Latch {
  /** The side it is holding for you. */
  side: Dir = 0;
  private readonly sim: () => Sim;
  /** What the next few steps are given first, so that a tap in between is seen as one. */
  private queue: Dir[] = [];
  /** You let go to fly at her, and that is too short a time to tap in: it holds on again as you leave, so that you can bite. */
  private ready: Dir = 0;
  private last: { dir: Dir; at: number } = { dir: 0, at: 0 };

  constructor(sim: () => Sim) {
    this.sim = sim;
  }

  press(dir: -1 | 1): void {
    const { act, larva: l, phase } = this.sim();
    const at = performance.now();
    const twice = this.last.dir === dir && at - this.last.at < DOUBLE;
    this.last = { dir, at };
    this.ready = 0;
    if (act === "finale") {
      // Whichever side you tap, it is letting go.
      this.side = this.side ? 0 : dir;
    } else if (l.slime > 0) {
      this.queue = [0];
      this.side = dir;
    } else if (twice && l.instar >= 2 && l.state === "air") {
      // Not on the way up your line: there the second of two quick taps is to stop leaning.
      this.queue = [0, dir, 0];
      this.side = dir;
    } else if (this.side === dir) {
      if (l.state === "cling" && l.instar >= 1 && phase === "duel") this.ready = dir;
      this.side = 0;
    } else this.side = dir;
  }

  clear(): void {
    this.side = this.ready = 0;
    this.queue = [];
  }

  /** The direction for the next step of the game. */
  take(): Dir {
    const { state } = this.sim().larva;
    if (this.ready && state !== "cling") {
      if (state === "fling") this.side = this.ready;
      this.ready = 0;
    }
    return this.queue.shift() ?? this.side;
  }

  /** What throws you off a wall takes it out of your hand too, and on a landing nothing is held until you say so. */
  on(e: SimEvent): void {
    if (e.type === "hurt" || e.type === "slip" || e.type === "slipping" || e.type === "dead" || e.type === "floor" || e.type === "hanging") this.clear();
    else if (e.type === "tore") {
      const { side, state } = this.sim().larva;
      this.side = state === "cling" ? (side as Dir) : 0;
    }
  }
}
