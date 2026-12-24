import { clamp, clamp01, damp, distance } from "../../shared/math.ts";
import type { Crew } from "./puppet/crew.ts";
import type { Tenant } from "./tenant.ts";
import type { Watch } from "./watch.ts";

/** Seconds he holds the lever over, for as long as he can believe that it is about to go; and before he will try it for you again. */
const HOLDS = 1.5;
const AGAIN = 6;

/**
 * The lift boy, behind the gate that stuck. She put him to bed where he stood,
 * and he has gone on with his work in his sleep: when somebody comes by he
 * hears the bell, stands up straight, and pulls the lever for them. Nothing
 * happens. He lets it go again, and nods off.
 *
 * There is only one of him, and you pass him more than once. It is not clear
 * how he gets there first. (He is at the top before you as well, in what is
 * left of the lift: props/wreckage.)
 */
export class LiftBoy implements Tenant {
  /** Where he stands, on the floor of the car. */
  readonly x: number;
  readonly y: number;
  /** How far his chin has sunk, 0 to 1. */
  nod = 1;
  /** How far over the lever is, and how hard he is pulling at it, 0 to 1. */
  lever = 0;
  strain = 0;
  /** Where he has his face turned: round toward you, and up. */
  yaw = 0;
  pitch = 0;
  /** Bolt upright, 0 to 1, and how far his cap has jumped. */
  stiff = 0;
  cap = 0;
  clock = 0;
  private hop = 0;
  private held = 0;
  private tired = 0;
  /** Seconds he has known that you are there. */
  private heard = 0;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  update(w: Watch): void {
    const { dt } = w;
    this.clock += dt;
    const [dx, dy] = [w.youX - this.x, w.youY - this.y - 3.4];
    const near = distance(dx * 0.7, dy) < 10;
    this.heard = near ? this.heard + dt : Math.max(0, Math.min(this.heard, 1.2) - dt * 0.5);

    if (w.jolt > 0.45) {
      // That is not one of the bells.
      this.hop = 5 * w.jolt;
      this.stiff = 1;
      this.held = 0;
      this.tired = 2.5;
    }
    this.stiff = Math.max(0, this.stiff - dt * (this.stiff > 0.75 ? 0.22 : 0.9));
    this.hop -= 34 * dt;
    this.cap = Math.max(0, this.cap + this.hop * dt);
    if (this.cap === 0) this.hop = Math.max(0, this.hop);

    const awake = this.stiff > 0.05 || this.heard > 0.45;
    // Going, his chin sinks a little at a time, and once in a while he catches himself.
    const asleep = clamp01(0.72 + 0.28 * Math.sin(this.clock * 0.7)) - 0.55 * Math.max(0, Math.sin(this.clock * 0.7 + 1.9) - 0.93) * 14;
    this.nod += ((awake ? 0 : clamp01(asleep)) - this.nod) * damp(awake ? 9 : 1.4, dt);

    this.tired -= dt;
    if (this.held > 0) {
      this.held -= dt;
      if (this.held <= 0) this.tired = AGAIN;
    } else if (this.heard > 0.9 && this.tired <= 0 && this.stiff < 0.05) this.held = HOLDS;
    const pulls = this.held > 0;
    this.lever += ((pulls ? 1 : 0) - this.lever) * damp(pulls ? 7 : this.stiff > 0.05 ? 24 : 2.2, dt);
    this.strain += ((pulls && this.held < HOLDS * 0.75 ? 1 : 0) - this.strain) * damp(6, dt);

    const k = damp(awake ? 3.6 : 1, dt);
    this.yaw += ((awake ? clamp(dx * 0.12, -0.75, 0.75) : 0.15) - this.yaw) * k;
    this.pitch += ((awake ? clamp(dy * 0.07, -0.42, 0.42) : 0) - this.pitch) * k;
  }

  /** Nobody ever drew him down here: until he has come, there is only the dark behind the gate. */
  draw(): void {}
  pose(crew: Crew, w: Watch): void {
    crew.liftBoy(this, w);
  }
}
