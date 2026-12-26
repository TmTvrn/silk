import { floorOf, livingOn } from "../../sim/floors.ts";
import type { Sim } from "../../sim/sim.ts";
import { el } from "../dom.ts";
import { cocoon } from "../marks/creatures.ts";

/** Those asleep on this floor. They are shown for a moment when one of them wakes. */
export class Kin {
  private readonly box = el("kin");
  private count = 0;
  /** Seconds they stay up. */
  private left = 0;
  private wide = 0;

  /** How far across the window they reach, in pixels, while they are up. */
  get across(): number {
    return this.left > 0 ? this.wide : 0;
  }

  update(sim: Sim, dt: number): void {
    if (this.left > 0 && (this.left -= dt) <= 0) this.box.classList.remove("on");
    const { freed } = sim;
    if (freed.length === this.count) return;
    const more = freed.length > this.count;
    this.count = freed.length;
    if (!more) {
      this.left = 0;
      this.box.classList.remove("on");
      return;
    }
    const last = freed[freed.length - 1] as number;
    this.box.replaceChildren(...livingOn(floorOf(last)).map((id) => {
      const c = cocoon(freed.includes(id) || sim.alreadyFreed.has(id));
      if (id === last) c.classList.add("now");
      return c;
    }));
    this.box.classList.add("on");
    this.left = 2.8;
    this.wide = this.box.getBoundingClientRect().right;
  }
}
