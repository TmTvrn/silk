/** The few words the game needs, set in the world rather than on a dashboard. */
import type { Sim } from "./sim/sim.ts";
import type { Attack, Dir, Hurt } from "./sim/types.ts";
import { LARVA, LINE } from "./sim/tuning.ts";

const el = <T extends HTMLElement>(id: string): T => {
  const n = document.getElementById(id);
  if (!n) throw new Error(`#${id} is missing from index.html`);
  return n as T;
};
export const clock = (s: number): string => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/** What to do about each attack: [on a wall, in the air]. */
const ANSWER: Record<Attack, readonly [string, string]> = {
  spit: ["let go", "keep moving"], drop: ["get clear", "get clear"], yank: ["hold on", "grab a wall"]
};
const LESSON: Record<Hurt, string> = {
  spit: "When she takes aim, let go first.",
  drop: "When the stone turns red, get out from under her.",
  claws: "When her claws turn red, stay away from her.",
  yank: "When the red runs down your thread, hold the wall.",
  brood: "A tight thread cuts her brood. Sweep it through them."
};

export class Ui {
  private say = el("say");
  private card = el("card");
  private strands = el("strands");
  private foot = el("foot");
  private mute = el<HTMLButtonElement>("mute");
  private word = "";
  private wordT = 0;
  private hp = -1;
  /** How many more times each answer is worth spelling out. */
  private lessons: Record<Attack, number> = { spit: 2, drop: 2, yank: 2 };
  private pulled = false;

  constructor(onMute: () => void) {
    this.mute.addEventListener("click", () => {
      onMute();
      this.mute.blur();
    });
    for (let i = 0; i < LARVA.HP; i++) this.strands.append(document.createElement("i"));
  }

  setMuted(m: boolean): void {
    this.mute.textContent = m ? "sound off" : "sound on";
    this.mute.setAttribute("aria-pressed", String(!m));
  }
  title(on: boolean): void {
    this.foot.classList.toggle("on", on);
  }
  begin(): void {
    this.card.classList.remove("on");
    this.pulled = false;
  }
  teachAgain(by: Hurt): void {
    if (by === "spit" || by === "yank") this.lessons[by] = Math.max(1, this.lessons[by]);
    else if (by === "drop" || by === "claws") this.lessons.drop = Math.max(1, this.lessons.drop);
  }

  lost(by: Hurt, sim: Sim, touch: boolean): void {
    const left = sim.legsLeft;
    this.show("", LESSON[by], `${left} ${left === 1 ? "leg" : "legs"} left`, touch ? "tap to try again" : "any key to try again");
    this.card.classList.remove("end");
  }
  won(time: number, best: number, first: boolean, clean: boolean, touch: boolean): void {
    const note = first ? "your first climb" : time <= best ? "your fastest yet" : `best ${clock(best)}`;
    this.show(clock(time), "", clean ? `${note}, and not a strand lost` : note, touch ? "tap to climb again" : "any key to climb again");
    this.card.classList.add("end");
  }
  paused(on: boolean, touch: boolean): void {
    if (on) {
      this.show("", "Paused", "", touch ? "tap to go on" : "any key to go on");
      this.card.classList.remove("end");
    } else this.card.classList.remove("on");
  }
  private show(big: string, line: string, small: string, act: string): void {
    for (const [k, v] of [["big", big], ["line", line], ["small", small], ["act", act]] as const) {
      const n = this.card.querySelector<HTMLElement>(`.${k}`);
      if (n) {
        n.textContent = v;
        n.hidden = v === "";
      }
    }
    this.card.classList.add("on");
  }

  private want(sim: Sim, touch: boolean): string {
    const l = sim.larva;
    if (sim.scene === "sleep") {
      if (l.state === "cling") {
        this.pulled = true;
        return l.tension >= LINE.FULL ? "let go" : "keep holding";
      }
      if (l.state === "fling" || l.state === "tumble") return "";
      if (l.side === 0 && Math.abs(l.vx) > 5) return "";
      return this.pulled ? "hold until it sings" : touch ? "hold either side" : "hold  ←  or  →";
    }
    if (sim.scene === "fight" && l.state !== "dead") {
      const w = sim.winding;
      if (w && this.lessons[w] > 0 && l.state !== "fling") return ANSWER[w][l.state === "cling" ? 0 : 1];
      return "";
    }
    if (sim.scene === "finale" && sim.weaver.mode === "hang" && sim.weaver.t > 1.4) return touch ? "tap to let go" : "let go";
    return "";
  }
  /** One of her attacks has resolved; the lesson wears off. */
  spent(a: Attack): void {
    this.lessons[a] = Math.max(0, this.lessons[a] - 1);
  }

  frame(sim: Sim, dt: number, at: { x: number; y: number; lean: Dir }, touch: boolean): void {
    const want = this.want(sim, touch);
    this.wordT += dt;
    if (want !== this.word && (this.wordT > 0.25 || want !== "")) {
      this.word = want;
      this.wordT = 0;
      if (want) this.say.textContent = want;
      this.say.classList.toggle("on", want !== "");
      this.say.classList.toggle("hot", want === "let go" || (sim.winding !== null && want !== ""));
    }
    const half = this.say.offsetWidth / 2;
    const x = Math.max(half + 14, Math.min(innerWidth - half - 14, at.x + at.lean * half));
    const y = Math.min(innerHeight - 44, at.y);
    this.say.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;

    const live = sim.scene === "fight" ? sim.larva.hp : -1;
    if (live !== this.hp) {
      this.strands.classList.toggle("on", live >= 0);
      if (live >= 0) {
        [...this.strands.children].forEach((n, i) => n.classList.toggle("cut", i >= live));
        this.strands.setAttribute("aria-label", `${live} of ${LARVA.HP} strands left`);
      }
      this.hp = live;
    }
  }
}
