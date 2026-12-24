/** How it holds on, in the four steps the line fills in: each takes a little more of it off the wall, and arrives with a jerk. */
import { clamp01, damp, lerp } from "../../shared/math.ts";
import { Spring } from "../../shared/spring.ts";
import type { Charge } from "../../sim/larva/charge.ts";
import { chargeOf } from "../../sim/larva/charge.ts";
import type { Sim } from "../../sim/sim.ts";
import { LARVA, LINE, SLIME } from "../../sim/tuning.ts";

/** For each step: how much of the body has been peeled off, from the head down, */
const PEEL = [0.1, 0.42, 0.66, 0.84] as const;
/** how far the head stands off from where it would lie, */
const OFF = [0, 0.42, 0.86, 1.15] as const;
/** how far up it is drawn, */
const UP = [0, 0.1, 0.24, 0.34] as const;
/** how long the whole of it is against how long it was made, */
const LONG = [0.95, 1.08, 1.26, 1.42] as const;
/** and how hard it is trying, 0 to 1. */
const EFFORT = [0, 0.45, 0.85, 1] as const;
/** What is in the line where each step begins. */
const FROM = [0, LINE.TAUT, LINE.FULL, SLIME.OVERFULL, SLIME.OVERFULL + 0.3] as const;
/** How much of the way to the next step it creeps before that comes. */
const CREEP = 0.2;
/** How far from the wall the middle of a soft thing lies on it, in its own radii. The rest is squashed flat. */
const LIES = 0.86;

export class Grip {
  charge: Charge = 0;
  /** What there is to see of the step it is on, sprung. */
  readonly peel = Spring.from(PEEL[0]);
  readonly off = new Spring();
  readonly up = new Spring();
  readonly long = Spring.from(LONG[0]);
  /** How close it lies, in radii: less as it lands and as it crouches. */
  readonly press = Spring.from(LIES);
  effort = 0;
  /** Trembling with it, 0 to 1. */
  shake = 0;
  /** Drawn in to spring, 0 to 1. */
  crouch = 0;
  private held = false;

  update(sim: Sim, dt: number): void {
    const l = sim.larva;
    const holding = l.state === "cling" && !sim.reeling;
    // Hands first and then all of it at once: flat, and back up again.
    if (holding && !this.held) {
      this.press.at = LIES;
      this.press.speed = -17;
      for (const [s, from] of [[this.peel, PEEL], [this.off, OFF], [this.up, UP], [this.long, LONG]] as const) s.set(from[0]);
    }
    this.held = holding;
    const power = holding ? l.tension + l.overfill : 0;
    this.charge = chargeOf(power);
    const c = this.charge;
    const on = CREEP * clamp01((power - FROM[c]) / ((FROM[c + 1] as number) - FROM[c]));
    const step = (of: readonly number[]): number => lerp(of[c] as number, of[Math.min(3, c + 1)] as number, on);
    this.crouch = holding ? clamp01(sim.control.releaseTime / (LARVA.LEAP_GRACE * 0.7)) : 0;
    const [rate, give] = this.crouch > 0 ? [75, 1] : [27, 0.5];
    const down = 1 - 0.85 * this.crouch;
    this.peel.to(step(PEEL) * down, dt, rate, give);
    this.off.to(step(OFF) * down, dt, rate, give);
    this.up.to(step(UP) * down - 0.12 * this.crouch, dt, rate, give);
    this.long.to(step(LONG) * (1 - 0.3 * this.crouch), dt, rate, give);
    this.press.to(LIES - 0.17 * this.crouch, dt, this.crouch > 0 ? 75 : 36, 0.5);
    this.effort += (step(EFFORT) - this.effort) * damp(this.effort < step(EFFORT) ? 22 : 30, dt);
    // Its grip goes at the very end, however much is in the line.
    const going = holding ? l.strainTime / LINE.GRIP_TIME : 0;
    this.shake += ((c === 3 ? 1 : c === 2 ? 0.3 + 0.5 * going : 0) - this.shake) * damp(20, dt);
  }

  clear(): void {
    this.held = false;
    this.effort = this.shake = this.crouch = 0;
  }
}
