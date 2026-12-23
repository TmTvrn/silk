import { approach, clamp01, damp, ease, vary } from "../../../shared/math.ts";
import { ARENA } from "../../../sim/tuning.ts";
import type { Thorn } from "../../../sim/types.ts";
import type { Senses } from "../senses.ts";
import type { Spring } from "../spring.ts";
import { pull, spring } from "../spring.ts";

/** Seconds of stopping to smell the way. */
const SNIFF = 1.1;

/** What a thorn is about: feeling its way down the wall, and whether that is you. */
export class Crawler {
  clock: number;
  /** Where it is in its stride, in radians, and how hard it is going. */
  gait = 0;
  going = 0;
  /** Its quills: near 0 they lie along its back, at 1 they stand. They rise well before you could reach them. */
  readonly hackles: Spring = spring(0.3);
  /** Head up off the wall and casting about, 0 to 1. */
  sniff = 0;
  /** 0 has not noticed you, 1 has. */
  alert = 0;
  private lastY: number;
  private nextSniff: number;
  private sniffing = 0;

  constructor(n: Thorn) {
    this.clock = vary(n.id, 1) * 9;
    this.nextSniff = 0.8 + vary(n.id, 2) * 3;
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
    this.hackles.v += now.jolt * 2.5;
    pull(this.hackles, 0.3 + 0.7 * ease(this.alert), 260, 17, dt);

    this.nextSniff -= dt;
    if (this.nextSniff < 0 && this.alert < 0.3) {
      this.sniffing = SNIFF;
      this.nextSniff = 2.4 + Math.random() * 4;
    }
    this.sniffing = Math.max(0, this.sniffing - dt);
    const k = this.sniffing / SNIFF;
    this.sniff += ((k > 0.15 && this.alert < 0.6 ? 1 : 0) - this.sniff) * damp(11, dt);

    // Only its own walking moves its feet, not the wall going by.
    const walked = clamp01(((this.lastY - n.y - fall) / dt) * 0.5);
    this.lastY = n.y;
    this.going += (walked * (1 - 0.7 * this.sniff) - this.going) * damp(8, dt);
    this.gait += dt * (1.4 + 9 * this.going);
  }
}
