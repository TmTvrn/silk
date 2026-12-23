import { FLOORS } from "../../sim/floors.ts";
import { el, fill } from "../dom.ts";
import { spell } from "../letters.ts";
import { cocoon } from "../marks/creatures.ts";
import { emblem } from "../marks/emblems.ts";
import { strung } from "../marks/threads.ts";
import { floorName } from "../text.ts";
import { wide } from "../window.ts";

/** A new skin: what it is called, and what to do with it. */
export interface Moult {
  name: string;
  how: string;
}

/** Seconds it takes to read what a new skin is for. However soon you leave, it is up for that long. */
const READ = 3.2;

/** The name of a floor, over its landing; or, small, over what your new skin is for. */
export class Sign {
  private readonly box = el("sign");
  private readonly mark = this.box.querySelector(".mark") as HTMLElement;
  private readonly lamps = this.box.querySelector(".lamps") as HTMLElement;
  private readonly big = this.box.querySelector(".big") as HTMLElement;
  /** Seconds it still has to hang, and has hung. */
  private left = 0;
  private hung = 0;

  /** Whether it has the foot of the shaft to itself. In a wide window it hangs in the room, and your place is still yours. */
  get up(): boolean {
    return this.box.classList.contains("on") && !this.box.classList.contains("done") && !wide();
  }

  clear(): void {
    this.box.classList.remove("on");
    this.left = 0;
  }

  /** The lift arrives. */
  arrive(floor: number, moult: Moult | null): void {
    if (moult) {
      // At once, because it is worth more than where you are, and you may not stay.
      this.hang("gold", cocoon(true));
      fill(this.box, { over: floorName(floor), big: moult.name, line: moult.how });
      spell(this.big, moult.name);
      this.lamps.replaceChildren();
      this.left = Infinity;
      return;
    }
    this.hang("", emblem(floor), floor);
    fill(this.box, { over: floor === 0 ? "Hotel Mori" : "", big: floorName(floor), line: "" });
    spell(this.big, floorName(floor));
    this.lamps.replaceChildren(strung(FLOORS.length, floor));
    this.left = 2.9;
  }
  /** You have set off: the sign belongs to the landing. */
  depart(): void {
    if (this.left <= 0) return;
    const gold = this.box.classList.contains("gold");
    this.left = Math.min(this.left, Math.max(0.2, gold ? READ - this.hung : 0));
  }
  /** That is a floor done with. There is nothing to read: its lamp goes out, and its mark stays lit a moment. */
  done(floor: number): void {
    this.hang("done", emblem(floor), floor);
    fill(this.box, { over: "", big: "", line: "" });
    this.lamps.replaceChildren(strung(FLOORS.length, floor + 1));
    this.left = 2.2;
  }

  update(dt: number): void {
    if (this.left <= 0) return;
    this.hung += dt;
    this.left -= dt;
    if (this.left <= 0) this.box.classList.remove("on");
  }

  /** Taken down first, if it is up, so that everything on it arrives afresh. */
  private hang(kind: "" | "gold" | "done", mark: SVGElement, floor = -1): void {
    const { box } = this;
    box.classList.remove("on", "gold", "done");
    void box.offsetWidth;
    this.hung = 0;
    if (kind) box.classList.add(kind);
    box.dataset.floor = String(floor);
    this.mark.replaceChildren(mark);
  }
}
