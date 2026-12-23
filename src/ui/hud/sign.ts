import { FLOORS } from "../../sim/floors.ts";
import { el, fill, node } from "../dom.ts";
import { floorName } from "../text.ts";

/** A new skin: what it is called, and what to do with it. */
export interface Moult {
  name: string;
  how: string;
}

/** The name of a floor, over its landing; and after it, what your new skin is for. */
export class Sign {
  private readonly box = el("sign");
  /** Seconds it still has to hang, the dark after it, and what it says next. */
  private left = 0;
  private gap = 0;
  private next: Moult | null = null;

  get up(): boolean {
    return this.box.classList.contains("on");
  }

  clear(): void {
    this.box.classList.remove("on");
    this.left = this.gap = 0;
    this.next = null;
  }

  /** The lift arrives. */
  arrive(floor: number, moult: Moult | null): void {
    this.box.classList.remove("gold");
    fill(this.box, { over: floor === 0 ? "Hotel Mori" : "", big: floorName(floor), line: "" });
    // The lamps over the doors, one to a floor.
    this.light(...FLOORS.map((_, i) => node("i", i === floor ? "lit" : "")));
    this.left = 2.7;
    this.next = moult;
  }
  /** You have set off: the sign belongs to the landing. */
  depart(): void {
    if (this.left > 0) this.left = Math.min(this.left, 0.2);
    this.next = null;
  }

  update(dt: number): void {
    if (this.left > 0 && (this.left -= dt) <= 0) {
      this.box.classList.remove("on");
      this.gap = 0.8;
    } else if (this.next && this.gap > 0 && (this.gap -= dt) <= 0) {
      this.box.classList.add("gold");
      this.light();
      fill(this.box, { over: "", big: this.next.name, line: this.next.how });
      // It stays for as long as you do.
      this.left = Infinity;
      this.next = null;
    }
  }

  private light(...lamps: readonly HTMLElement[]): void {
    this.box.querySelector(".lamps")?.replaceChildren(...lamps);
  }
}
