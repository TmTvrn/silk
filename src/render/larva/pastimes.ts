/** What it does with itself while it waits on a landing: nothing, mostly, and then some small thing, and then nothing. */
import { ease } from "../../shared/math.ts";

type Pastime = "look" | "curl" | "wag" | "yawn" | "wave" | "scratch";

/** Seconds each takes. */
const TAKES: Readonly<Record<Pastime, number>> = { look: 1.5, curl: 1.3, wag: 0.55, yawn: 1.7, wave: 1.2, scratch: 0.95 };
/** What each skin is like: the hatchling yawns and wriggles, and by the last it mostly looks about. */
const HABITS: readonly (readonly Pastime[])[] = [
  ["yawn", "look", "curl", "wave", "wag"],
  ["look", "curl", "scratch", "wave", "yawn"],
  ["look", "scratch", "curl", "look", "wag"],
  ["look", "curl", "look", "yawn"]
];

export class Pastimes {
  /** Which side it is doing it on. */
  side = 1;
  private now: Pastime | null = null;
  private last: Pastime | null = null;
  private left = 0;
  private next = 1.4;

  update(waiting: boolean, instar: number, dt: number): void {
    this.left = Math.max(0, this.left - dt);
    if (this.left === 0) this.now = null;
    if (!waiting) {
      this.now = null;
      this.next = 1.4;
      return;
    }
    if (this.now) return;
    this.next -= dt;
    if (this.next > 0) return;
    const habits = HABITS[instar] ?? [];
    const pick = habits[Math.floor(Math.random() * habits.length)] as Pastime;
    this.next = pick === this.last ? 0 : 0.7 + Math.random() * 1.9;
    if (pick === this.last) return;
    this.now = this.last = pick;
    this.left = TAKES[pick];
    this.side = Math.random() < 0.5 ? -1 : 1;
  }

  /** How far it is into doing `what`: up, held, and down again, 0 to 1. */
  at(what: Pastime): number {
    if (this.now !== what) return 0;
    const u = 1 - this.left / TAKES[what];
    return ease(u / 0.24) * ease((1 - u) / 0.3);
  }
  /** Looking about: one way, and then, having thought about it, the other. */
  get glance(): number {
    if (this.now !== "look") return 0;
    const u = 1 - this.left / TAKES.look;
    return this.side * (ease(u / 0.12) - 2 * ease((u - 0.46) / 0.1) + ease((u - 0.86) / 0.12));
  }
}
