/** Somebody has lifted his hat to it. It has no hat, but it knows what one does. */
import { ease } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";

/** Seconds from noticing to looking away again. */
const TAKES = 1.7;
/** How long it will remember that it owes somebody a nod. */
const OWES = 1.6;
/** And how long before it would do it again. */
const ENOUGH = 5;

export class Manners {
  /** Where they are. */
  readonly who: Point = { x: 0, y: 0 };
  private t = TAKES;
  private owed = 0;
  private rest = 0;

  clear(): void {
    this.t = TAKES;
    this.owed = this.rest = 0;
  }

  /** May be said as often as you like: it answers once. */
  greet(x: number, y: number): void {
    this.who.x = x;
    this.who.y = y;
    if (this.t >= TAKES && this.rest <= 0) this.owed = OWES;
  }

  /** `still` is whether it has a moment. If it loses that halfway, she comes first. */
  update(still: boolean, dt: number): void {
    this.owed = Math.max(0, this.owed - dt);
    this.rest = Math.max(0, this.rest - dt);
    if (!still) {
      this.t = TAKES;
      return;
    }
    if (this.t < TAKES) this.t += dt;
    else if (this.owed > 0) {
      this.t = this.owed = 0;
      this.rest = ENOUGH;
    }
  }

  /** Looking at them, 0 to 1. The eyes go first, and stay a little longer than they need to. */
  get look(): number {
    return ease(this.t / 0.1) * ease((TAKES - this.t) / 0.16);
  }
  /** The nod: a hair up, and then down, held, and back. */
  get nod(): number {
    const { t } = this;
    return ease((t - 0.42) / 0.16) * ease((1.02 - t) / 0.24) - 0.3 * ease((t - 0.24) / 0.12) * ease((0.5 - t) / 0.12);
  }
  /** A hand to where the hat would be. */
  get salute(): number {
    return ease((this.t - 0.3) / 0.16) * ease((1.16 - this.t) / 0.2);
  }
  /** Glad to have been asked. */
  get pleased(): boolean {
    return this.t > 0.52 && this.t < 1.3;
  }
}

/** Whether it has a moment to itself: holding on or hanging, with nothing pulling at it and nothing on its way. */
export function isStill(sim: Sim, effort: number): boolean {
  const { larva: l } = sim;
  if (sim.act !== "fight" || sim.windingUp || sim.bolts.length > 0 || l.slime > 0 || l.moult > 0) return false;
  return l.state === "cling" ? effort < 0.7 : l.state === "air" && Math.abs(l.vx) < 5;
}
