import { FLOORS } from "../../sim/floors.ts";
import type { Sim } from "../../sim/sim.ts";
import { paint, print } from "../art.ts";
import { el } from "../dom.ts";
import { floorName } from "../text.ts";
import { glass, rem } from "../window.ts";
import { Card } from "./card.ts";
import { Kin } from "./kin.ts";
import type { PromptPlace } from "./prompt.ts";
import { Prompt } from "./prompt.ts";
import { Sign } from "./sign.ts";
import { Strands } from "./strands.ts";

/** The words and marks around the game, set in the world rather than on a dashboard. */
export class Hud {
  readonly sign = new Sign();
  readonly card = new Card();
  readonly strands = new Strands();
  private readonly prompt = new Prompt();
  private readonly kin = new Kin();
  private readonly foot = el("foot");
  private readonly where = el("where");
  private readonly handle = el("handle");
  private readonly floor = this.where.querySelector(".floor") as HTMLElement;
  private readonly mute = el<HTMLButtonElement>("mute");
  private readonly heard = this.mute.querySelector("span") as HTMLElement;
  private atTitle = false;
  /** Legs she had when last looked at. */
  private legs = 0;

  constructor(onMute: () => void, onMenu: () => void) {
    this.mute.addEventListener("click", (e) => {
      onMute();
      // A pointer leaves nothing behind; a key was there to begin with.
      if (e.detail > 0) this.mute.blur();
    });
    el("open").addEventListener("click", onMenu);
    this.handle.addEventListener("click", onMenu);
    const pull = this.handle.querySelector("svg");
    if (pull) paint(pull, ["bell-pull"], () => pull.append(print("bell-pull", 18, -90, 16, 134.5)));
  }

  /** How much of the top left is taken by whoever has just been let out, in pixels. */
  get company(): number {
    return this.kin.across;
  }

  setMuted(m: boolean): void {
    this.heard.textContent = m ? "off" : "on";
    this.mute.setAttribute("aria-checked", String(!m));
  }

  /** The title, and which landing it goes on from, if it does. */
  title(on: boolean, floor = 0): void {
    this.atTitle = on;
    this.foot.classList.toggle("on", on);
    this.handle.classList.toggle("on", !on);
    // When you set off it goes with the rest of the foot, not before it.
    if (!on) return;
    this.where.hidden = floor === 0;
    this.floor.textContent = floorName(floor);
  }
  /** Everything away, for a new start. */
  begin(): void {
    this.card.clear();
    this.sign.clear();
    this.legs = 0;
  }
  /** Nothing to press: it is over. */
  quiet(): void {
    this.handle.classList.remove("on");
  }

  /** Returns how far down the prompt is, if there is one. */
  update(sim: Sim, dt: number, want: string, at: PromptPlace, fade: number): number | null {
    const legs = sim.legsLeft;
    if (legs < this.legs && legs > 0) this.sign.done(FLOORS.reduce((m, f, i) => (f.leg !== null && (sim.weaver.legHp[f.leg] ?? 1) <= 0 ? i : m), 0));
    this.legs = legs;
    this.sign.update(dt);
    // On a landing the sign has your place, and the word goes under it.
    const lowest = innerHeight - glass("bottom") - rem(2.5);
    const y = this.sign.up ? lowest : Math.min(lowest, at.y);
    const urgent = sim.larva.slime > 0 || sim.windingUp !== null;
    const word = this.prompt.update(dt, want, urgent, { ...at, y }, fade);
    const { larva: l } = sim;
    this.strands.update(sim.act === "fight" && !this.atTitle ? l.hp : null, l.maxHp, l.vx, dt);
    this.kin.update(sim, dt);
    return word;
  }
}
