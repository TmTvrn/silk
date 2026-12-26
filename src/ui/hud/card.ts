/** What is said when it is over, one way or the other. */
import type { Climb } from "../../save/save.ts";
import { SIBLINGS } from "../../sim/floors.ts";
import { isDark } from "../../sim/hush.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Hurt } from "../../sim/types.ts";
import { utter } from "../../story/speech.ts";
import { el, fill, node } from "../dom.ts";
import { spell } from "../letters.ts";
import { sixDays, wound } from "../marks/days.ts";
import { flourish } from "../marks/threads.ts";
import { clock } from "../text.ts";

const LESSON: Readonly<Record<Hurt, string>> = {
  snap: "Let go before the thread breaks, or roll some of it up.",
  drop: "When the stone turns red, get out from under her.",
  claws: "When her claws turn red, stay away from her.",
  bite: "Teeth in, let go before her claws close.",
  yank: "When the red runs down your thread, hold the wall.",
  reel: "Wrapped in slime, wriggle left and right before she winds you in.",
  thorn: "Red quills mean leave. Leap to the other wall, or let go.",
  spines: "One side of that lantern is all spines. Take it by the other.",
  barrier: "Your line shows the way through the beams. Let go when it is clear.",
  web: "Her web has one gap. Find it, or let go of a tight thread and tear through.",
  shuttle: "A red wire, then the shuttle. Roll up over it, or wait on a wall below it.",
  lift: "It never gets tired. Let go and climb.",
  brood: "A tight thread cuts her brood. Sweep it through them.",
  bellhop: "Three dings, then he goes off. Throw him at something before that.",
  shears: "A hard throw knocks the Shears off their rail. A slow one is a haircut.",
  lodger: "They change walls when you do. Never land where you just sent them.",
  maitre: "He strikes at whatever moves. Make a small move first, then the real one.",
  slippers: "Go before the first slipper, or wait for the last.",
  woken: "Hard throws wake the sleepers. Go softly, or go so hard they never catch up.",
  steam: "When the kettle whistles, let go.",
  chandelier: "One, two, and go on three.",
  sign: "Hold the letters while they are dark.",
  light: "There is no wall out there. Stay near your line.",
  shut: "She will not wait for ever. Pull tight, and open the way."
};

/** In some places the same thing goes wrong for another reason. */
export type Where = "truce" | "loom" | "shade" | "dark" | "falling" | "limp";
const LOCAL: Readonly<Record<Where, { readonly [H in Hurt]?: string }>> = {
  truce: { lift: "You are holding it up between you. Pull till it is gold, no more, while she has the weight." },
  loom: { snap: "A shuttle cuts a tight thread. Let yours go slack as it comes by.", shuttle: "Long, short, short. Be off its wire when the beam comes down." },
  shade: { light: "The day burns, and she is all the shade there is. Swing with her shadow." },
  dark: { claws: "When the humming stops, she can hear a tight thread. Let it go slack, and wait." },
  falling: { barrier: "Hold a wall on the way down. It slows you, until it gets too hot." },
  limp: { shut: "Your own line will not open it. Take hold where they can reach, and let them pull." }
};

export const whereOf = (sim: Sim): Where | null =>
  sim.phase === "fall" ? "falling" : isDark(sim) ? "dark" : sim.phase === "climb" && sim.way.slack ? "limp" : sim.phase === "duel" ? sim.plan.last : null;

export class Card {
  private readonly box = el("card");
  private readonly part = (cls: string): HTMLElement => this.box.querySelector(`.${cls}`) as HTMLElement;

  lost(hers: string, { by, where }: { by: Hurt; where: Where | null }, touch: boolean): void {
    this.box.classList.remove("end", "low");
    this.box.classList.toggle("day", where === "shade");
    fill(this.box, { hers, big: "", line: (where && LOCAL[where][by]) ?? LESSON[by], small: "", note: "", act: touch ? "tap to go again" : "any key to go again" });
    // Her words come as she says them. What went wrong does not wait for her.
    const said = utter(hers).words.map(({ text, at }) => {
      const n = node("span", "breath", text);
      n.style.animationDelay = `${(0.1 + at * 0.8).toFixed(2)}s`;
      return n;
    });
    this.part("hers").replaceChildren(...said.flatMap((n, i) => (i ? [" ", n] : [n])));
    this.part("mark").replaceChildren(flourish());
  }
  /** `low` sets it at the foot of the window, for the ending with somebody in the middle. */
  won(end: { big: string; line: string }, climb: Climb, note: string, low: boolean): void {
    fill(this.box, { hers: "", big: end.big, line: end.line, small: " ", note, act: "\u00a0" });
    this.box.classList.remove("day");
    this.box.classList.add("end");
    this.box.classList.toggle("low", low);
    spell(this.part("big"), end.big);
    this.part("mark").replaceChildren(low ? wound() : sixDays());
    const falls = climb.falls === 0 ? "without a fall" : climb.falls === 1 ? "one fall" : `${climb.falls} falls`;
    const way = { gentle: ["gently"], true: [], bare: ["on one strand"], late: ["after hours"] }[climb.ease];
    const facts = [clock(climb.time), ...way, falls, `${climb.freed.length} of ${SIBLINGS} checked out`];
    this.part("small").replaceChildren(...facts.map((text) => node("span", "", text)));
  }
  /** The last card asks for nothing until there has been time to read it. */
  ask(text: string): void {
    fill(this.box, { act: text });
    this.box.classList.add("asks");
  }
  clear(): void {
    this.box.classList.remove("on", "asks");
  }
}
