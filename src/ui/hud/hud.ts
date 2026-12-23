import type { Sim } from "../../sim/sim.ts";
import { el } from "../dom.ts";
import { floorName } from "../text.ts";
import { Card } from "./card.ts";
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
  private readonly foot = el("foot");
  private readonly where = el("where");
  private readonly handle = el("handle");
  private readonly mute = el<HTMLButtonElement>("mute");
  private atTitle = false;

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
    this.atTitle = on;
    this.foot.classList.toggle("on", on);
    this.handle.classList.toggle("on", !on);
    this.where.classList.toggle("on", on && floor > 0);
    if (on && floor > 0) this.where.textContent = `${floorName(floor)}, where you left off`;
  }
  /** Everything away, for a new start. */
  begin(): void {
    this.card.clear();
    this.sign.clear();
  }
  /** Nothing to press: it is over. */
  quiet(): void {
    this.handle.classList.remove("on");
  }

  /** Returns how far down the prompt is, if there is one. */
  update(sim: Sim, dt: number, want: string, at: PromptPlace, fade: number): number | null {
    this.sign.update(dt);
    // On a landing the sign has your place, and the word goes under it.
    const y = this.sign.up ? innerHeight * 0.94 : Math.min(innerHeight - 44, at.y);
    const urgent = sim.larva.slime > 0 || sim.windingUp !== null;
    const word = this.prompt.update(dt, want, urgent, { ...at, y }, fade);
    this.strands.update(sim.act === "fight" && !this.atTitle ? sim.larva.hp : null, sim.larva.maxHp);
    return word;
  }
}
