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

/** Seconds a new skin's words are left up once you have gone. */
const READ = 4;

/** The name of a floor, over its landing; and after it, what your new skin is for. */
export class Sign {
  private readonly box = el("sign");
  private readonly mark = this.box.querySelector(".mark") as HTMLElement;
  private readonly lamps = this.box.querySelector(".lamps") as HTMLElement;
  private readonly big = this.box.querySelector(".big") as HTMLElement;
  /** Seconds it still has to hang, the dark after it, and what it says next. */
  private left = 0;
  private gap = 0;
  private next: Moult | null = null;
  /** You have left the landing. */
  private away = false;

  /** Whether it has the foot of the shaft to itself. In a wide window it hangs in the room, and your place is still yours. */
  get up(): boolean {
    return this.box.classList.contains("on") && !this.box.classList.contains("done") && !wide();
  }

  clear(): void {
    this.box.classList.remove("on");
    this.left = this.gap = 0;
    this.next = null;
  }

  /** The lift arrives. */
  arrive(floor: number, moult: Moult | null): void {
    this.hang("", emblem(floor), floor);
    fill(this.box, { over: floor === 0 ? "Hotel Mori" : "", big: floorName(floor), line: "" });
    spell(this.big, floorName(floor));
    this.lamps.replaceChildren(strung(FLOORS.length, floor));
    // With something to tell you about yourself, it does not dwell on where you are.
    this.left = moult ? 1.7 : 2.9;
    this.next = moult;
    this.away = false;
  }
  /** You have set off: the sign belongs to the landing. What your skin is for does not, and is left up long enough to read. */
  depart(): void {
    if (this.away) return;
    this.away = true;
    if (this.left > 0) this.left = Math.min(this.left, this.box.classList.contains("gold") ? READ : 0.2);
  }
  /** That is a floor done with. There is nothing to read: its lamp goes out, and its mark stays lit a moment. */
  done(floor: number): void {
    this.hang("done", emblem(floor), floor);
    fill(this.box, { over: "", big: "", line: "" });
    this.lamps.replaceChildren(strung(FLOORS.length, floor + 1));
    this.left = 2.2;
    this.next = null;
  }

  update(dt: number): void {
    if (this.left > 0 && (this.left -= dt) <= 0) {
      this.box.classList.remove("on");
      this.gap = this.next ? 0.35 : 0.7;
    } else if (this.next && this.gap > 0 && (this.gap -= dt) <= 0) {
      this.hang("gold", cocoon(true));
      fill(this.box, { over: "", big: this.next.name, line: this.next.how });
      spell(this.big, this.next.name);
      this.lamps.replaceChildren();
      // It stays for as long as you do, and a little longer.
      this.left = this.away ? READ : Infinity;
      this.next = null;
    }
  }

  /** Taken down first, if it is up, so that everything on it arrives afresh. */
  private hang(kind: "" | "gold" | "done", mark: SVGElement, floor = -1): void {
    const { box } = this;
    box.classList.remove("on", "gold", "done");
    void box.offsetWidth;
    if (kind) box.classList.add(kind);
    box.dataset.floor = String(floor);
    this.mark.replaceChildren(mark);
  }
}
