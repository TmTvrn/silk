import type { Sim } from "../sim/sim.ts";

/** What follows the end of a fight: the wait for it to land, the card, and going again. */
export interface AfterwardsHost {
  /** Puts up the card for a fall. */
  lost: () => void;
  /** Whether that card has something on it you have not been told. */
  untold: () => boolean;
  again: () => void;
  /** It is won, and there is nothing left to press. */
  won: () => void;
  /** Puts up the last card. */
  finish: () => void;
  /** Says that a key will go on from it. */
  ask: () => void;
  credits: () => void;
}

/** Seconds from the end: a fall's card, the last card, and when that card may be left. */
const FALL = 0.06;
const LAST = 4.6;
const LEAVE = 9;

export class Afterwards {
  private readonly host: AfterwardsHost;
  /** Seconds since it ended, or null while it has not. */
  private t: number | null = null;
  /** You asked to go again before the card was even up. */
  private eager = false;

  constructor(host: AfterwardsHost) {
    this.host = host;
  }

  get begun(): boolean {
    return this.t !== null;
  }
  clear(): void {
    this.t = null;
    this.eager = false;
  }

  /** Returns false if you have gone again already, and there is nothing of the old fight to draw. */
  update(sim: Sim, dt: number): boolean {
    if (this.t === null && sim.act !== "won" && sim.act !== "lost") return true;
    const was = this.t ?? -1;
    const now = (this.t = Math.max(0, was) + dt);
    const reached = (at: number): boolean => was < at && now >= at;
    if (sim.act === "lost" && reached(FALL)) {
      if (this.eager && !this.host.untold()) {
        this.host.again();
        return false;
      }
      this.host.lost();
    }
    if (sim.act !== "won") return true;
    const told = telling(sim);
    if (was < 0) this.host.won();
    if (reached(LAST + told)) this.host.finish();
    if (reached(LEAVE + told)) this.host.ask();
    return true;
  }

  /** Any key. */
  press(sim: Sim): void {
    const t = this.t ?? -1;
    if (sim.act === "won") {
      if (t > LEAVE - 1 + telling(sim)) this.host.credits();
    } else if (t > 0.25) this.host.again();
    else if (sim.larva.state === "dead" && sim.larva.stateTime > 0.25) this.eager = true;
  }
}

/** Holding on takes longer to tell. */
const telling = (sim: Sim): number => (sim.kept ? 7.6 : 0);
