/** The words and marks around the game, set in the world rather than on a dashboard. */
import type { Climb } from "../app/save.ts";
import { SIBLINGS } from "../app/save.ts";
import { FLOORS } from "../sim/floors.ts";
import type { Sim } from "../sim/sim.ts";
import type { Dir, Hurt } from "../sim/types.ts";

export const el = <T extends HTMLElement>(id: string): T => {
  const n = document.getElementById(id);
  if (!n) throw new Error(`#${id} is missing from index.html`);
  return n as T;
};
export const clock = (s: number): string => {
  // Rounded once, so that 59.96 does not read as 0:60.0.
  const t = Math.round(s * 10);
  return `${Math.floor(t / 600)}:${((t % 600) / 10).toFixed(1).padStart(4, "0")}`;
};
const nameOf = (floor: number): string => (FLOORS[floor] as { name: string }).name;

const LESSON: Record<Hurt, string> = {
  drop: "When the stone turns red, get out from under her.",
  claws: "When her claws turn red, stay away from her.",
  yank: "When the red runs down your thread, hold the wall.",
  reel: "Wrapped in slime, wriggle left and right before she winds you in.",
  thorn: "Red quills mean leave. Leap to the other wall, or let go.",
  barrier: "Your line shows the way through the beams. Let go when it is clear.",
  lift: "It never gets tired. Let go and climb.",
  brood: "A tight thread cuts her brood. Sweep it through them."
};

export interface Moult {
  name: string;
  how: string;
}

export class Ui {
  private say = el("say");
  private card = el("card");
  private strands = el("strands");
  private edge = 0;
  private foot = el("foot");
  private sign = el("sign");
  private where = el("where");
  private handle = el("handle");
  private mute = el<HTMLButtonElement>("mute");
  private word = "";
  private wordT = 0;
  private hp = -1;
  private max = -1;
  /** Seconds the sign still has to hang, the dark after it, and what it says next. */
  private signT = 0;
  private gapT = 0;
  private next: Moult | null = null;

  constructor(onMute: () => void, onMenu: () => void) {
    this.mute.addEventListener("click", () => {
      onMute();
      this.mute.blur();
    });
    el("open").addEventListener("click", onMenu);
    this.handle.addEventListener("click", onMenu);
  }

  setMuted(m: boolean): void {
    this.mute.textContent = m ? "sound off" : "sound on";
    this.mute.setAttribute("aria-pressed", String(!m));
  }

  /** The title, and which landing it goes on from, if it does. */
  title(on: boolean, floor = 0): void {
    this.foot.classList.toggle("on", on);
    this.handle.classList.toggle("on", !on);
    this.where.classList.toggle("on", on && floor > 0);
    if (on && floor > 0) this.where.textContent = `${nameOf(floor)}, where you left off`;
  }
  begin(): void {
    this.card.classList.remove("on");
    this.sign.classList.remove("on");
    this.signT = this.gapT = 0;
    this.next = null;
  }

  /** The lift arrives. */
  arrive(floor: number, moult: Moult | null): void {
    this.sign.classList.remove("gold");
    this.show(this.sign, { over: floor === 0 ? "Hotel Mori" : "", big: nameOf(floor), line: "" });
    // The lamps over the doors, one to a floor.
    this.sign.querySelector(".lamps")?.replaceChildren(
      ...FLOORS.map((_, i) => {
        const n = document.createElement("i");
        n.classList.toggle("lit", i === floor);
        return n;
      })
    );
    this.signT = 2.7;
    this.next = moult;
  }
  /** You have set off: the sign belongs to the landing. */
  depart(): void {
    if (this.signT > 0) this.signT = Math.min(this.signT, 0.2);
    this.next = null;
  }

  lost(hers: string, by: Hurt, touch: boolean): void {
    this.show(this.card, { hers, big: "", line: LESSON[by], small: "", act: touch ? "tap to go again" : "any key to go again" });
    this.card.classList.remove("end");
  }
  won(end: { big: string; line: string }, climb: Climb, note: string, low: boolean): void {
    const n = climb.freed.length;
    const who = `${n} of ${SIBLINGS} set free`;
    const falls = climb.falls === 0 ? "without a fall" : climb.falls === 1 ? "one fall" : `${climb.falls} falls`;
    const how = `${clock(climb.time)}   ${who}   ${falls}`;
    this.show(this.card, { hers: "", big: end.big, line: end.line, small: note ? `${how}\n${note}` : how, act: "\u00a0" });
    this.card.classList.add("end");
    this.card.classList.toggle("low", low);
  }
  /** Nothing to press: it is over. */
  quiet(): void {
    this.handle.classList.remove("on");
  }
  away(): void {
    this.card.classList.remove("on");
  }
  /** The last card asks for nothing until there has been time to read it. */
  ask(text: string): void {
    this.show(this.card, { act: text });
  }
  private show(box: HTMLElement, words: Readonly<Record<string, string>>): void {
    for (const [k, v] of Object.entries(words)) {
      const n = box.querySelector<HTMLElement>(`.${k}`);
      if (n) {
        n.textContent = v;
        n.hidden = v === "";
      }
    }
    box.classList.add("on");
  }

  /** Your strands hang down the brickwork, where she never is. */
  wall(x: number): void {
    if (Math.abs(x - this.edge) < 8) return;
    this.edge = x;
    this.strands.style.setProperty("--wall", `${Math.round(x)}px`);
  }

  /** `fade` dims the word the longer you go against it. Returns how far down it is, if there is one. */
  frame(sim: Sim, dt: number, want: string, at: { x: number; y: number; lean: Dir }, fade: number): number | null {
    if (this.signT > 0 && (this.signT -= dt) <= 0) {
      this.sign.classList.remove("on");
      this.gapT = 0.8;
    } else if (this.next && this.gapT > 0 && (this.gapT -= dt) <= 0) {
      this.sign.classList.add("gold");
      this.sign.querySelector(".lamps")?.replaceChildren();
      this.show(this.sign, { over: "", big: this.next.name, line: this.next.how });
      // It stays for as long as you do.
      this.signT = Infinity;
      this.next = null;
    }

    this.wordT += dt;
    if (want !== this.word && (this.wordT > 0.25 || want !== "")) {
      this.word = want;
      this.wordT = 0;
      if (want) this.say.textContent = want;
      this.say.classList.toggle("on", want !== "");
      this.say.classList.toggle("hot", want === "let go" || sim.larva.slime > 0 || (sim.windingUp !== null && want !== ""));
    }
    this.say.style.opacity = fade < 1 && this.word ? fade.toFixed(2) : "";
    const half = this.say.offsetWidth / 2;
    const x = Math.max(half + 14, Math.min(innerWidth - half - 14, at.x + at.lean * half));
    // On a landing the sign has your place, and the word goes under it.
    const y = this.sign.classList.contains("on") ? innerHeight * 0.94 : Math.min(innerHeight - 44, at.y);
    this.say.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;

    const l = sim.larva;
    const live = sim.act === "fight" && !this.foot.classList.contains("on") ? l.hp : -1;
    const sayAt = want ? y : null;
    if (live === this.hp && l.maxHp === this.max) return sayAt;
    this.hp = live;
    this.max = l.maxHp;
    this.strands.classList.toggle("on", live >= 0);
    if (live < 0) return sayAt;
    while (this.strands.children.length > l.maxHp) this.strands.lastChild?.remove();
    while (this.strands.children.length < l.maxHp) this.strands.append(document.createElement("i"));
    [...this.strands.children].forEach((n, i) => n.classList.toggle("cut", i >= live));
    this.strands.setAttribute("aria-label", `${live} of ${l.maxHp} strands left`);
    return sayAt;
  }
}
