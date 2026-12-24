import { approach, clamp01, damp, ease, vary } from "../../../shared/math.ts";
import { Spring } from "../../../shared/spring.ts";
import { ARENA } from "../../../sim/tuning.ts";
import type { Thorn } from "../../../sim/types.ts";
import { Act } from "../act.ts";
import type { Senses } from "../senses.ts";

/** Seconds of stopping to smell the way. */
const SNIFF = 1.1;
/** When it goes off, into a sneeze. */
const TCHOO = 1.15;

/** What a thorn is about: feeling its way down the wall, and whether that is you. */
export class Crawler {
  /** Its puppet has it now, and it is not to be drawn. */
  modelled = false;
  clock: number;
  /** Where it is in its stride, in radians, and how hard it is going. */
  gait = 0;
  going = 0;
  /** Its quills: near 0 they lie along its back, at 1 they stand. They rise well before you could reach them. */
  readonly hackles = Spring.from(0.3);
  /** Head up off the wall and casting about, 0 to 1. */
  sniff = 0;
  /** 0 has not noticed you, 1 has. */
  alert = 0;
  /** How far a sneeze has just thrown it back, and how long since, in seconds. */
  readonly recoil = new Spring();
  sneezed = 9;
  private readonly tickle: Act;
  private lastY: number;
  private nextSniff: number;
  private sniffing = 0;

  constructor(n: Thorn) {
    this.clock = vary(n.id, 1) * 9;
    this.nextSniff = 0.8 + vary(n.id, 2) * 3;
    this.tickle = new Act(3, 0.8 + vary(n.id, 4) * 5, 9);
    this.lastY = n.y;
  }

  /** `fall` is how far the shaft has gone past since the last frame. */
  update(n: Thorn, now: Senses, fall: number): void {
    const { dt } = now;
    if (dt <= 0) return;
    this.clock += dt;
    const dy = n.y - now.youY;
    const wall = n.side * ARENA.HALF_WIDTH;
    const beneath = now.youX * n.side > 6 && dy > 0;
    const d = now.toYou(wall, n.y);
    const alert = now.youLost ? 0 : clamp01(((beneath ? 14 : 10.5) - d) / 3.5);
    this.alert = approach(this.alert, alert, dt * (alert > this.alert ? 14 : 1.4));
    this.hackles.speed += now.jolt * 2.5;
    const itch = this.sneeze(dt);
    this.hackles.to(0.3 + 0.7 * ease(this.alert) + itch, dt, 16.1, 0.662);

    this.nextSniff -= dt;
    if (this.nextSniff < 0 && this.alert < 0.3 && this.tickle.t <= 0) {
      this.sniffing = SNIFF;
      this.nextSniff = 2.4 + Math.random() * 4;
    }
    this.sniffing = Math.max(0, this.sniffing - dt);
    const k = this.sniffing / SNIFF;
    this.sniff += (Math.max(k > 0.15 && this.alert < 0.6 ? 1 : 0, this.tickle.part(0.05, TCHOO - 0.06, 0.15), this.tickle.part(1.6, 2.5, 0.15) * 0.7) - this.sniff) * damp(this.sneezed < 0.2 ? 30 : 11, dt);

    // Only its own walking moves its feet, not the wall going by.
    const walked = clamp01(((this.lastY - n.y - fall) / dt) * 0.5);
    this.lastY = n.y;
    this.going += (walked * (1 - 0.7 * this.sniff) * (this.tickle.t > 0 ? 0.3 : 1) - this.going) * damp(8, dt);
    this.gait += dt * (1.4 + 9 * this.going);
  }

  /** Something up its nose. It fills in three breaths, goes off, and looks round to see who heard. Returns how far that lifts its quills. */
  private sneeze(dt: number): number {
    const { tickle } = this;
    this.sneezed += dt;
    tickle.update(dt, this.alert < 0.05);
    this.recoil.to(0, dt, 12.2, 0.469);
    if (tickle.t <= 0) return 0;
    if (tickle.hits(TCHOO, dt)) {
      this.recoil.speed = 5.5;
      this.hackles.speed += 9;
      this.sneezed = 0;
    }
    const breath = Math.floor(tickle.t / 0.38) + ease((tickle.t % 0.38) / 0.16);
    return tickle.t < TCHOO ? 0.13 * Math.min(3, breath) : 0;
  }
}
