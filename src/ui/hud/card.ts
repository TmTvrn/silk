/** What is said when it is over, one way or the other. */
import type { Climb } from "../../save/save.ts";
import { SIBLINGS } from "../../sim/floors.ts";
import type { Hurt } from "../../sim/types.ts";
import { el, fill } from "../dom.ts";
import { clock } from "../text.ts";

const LESSON: Readonly<Record<Hurt, string>> = {
  drop: "When the stone turns red, get out from under her.",
  claws: "When her claws turn red, stay away from her.",
  yank: "When the red runs down your thread, hold the wall.",
  reel: "Wrapped in slime, wriggle left and right before she winds you in.",
  thorn: "Red quills mean leave. Leap to the other wall, or let go.",
  barrier: "Your line shows the way through the beams. Let go when it is clear.",
  lift: "It never gets tired. Let go and climb.",
  brood: "A tight thread cuts her brood. Sweep it through them."
};

export class Card {
  private readonly box = el("card");

  lost(hers: string, by: Hurt, touch: boolean): void {
    fill(this.box, { hers, big: "", line: LESSON[by], small: "", act: touch ? "tap to go again" : "any key to go again" });
    this.box.classList.remove("end");
  }
  /** `low` sets it at the foot of the window, for the ending with somebody in the middle. */
  won(end: { big: string; line: string }, climb: Climb, note: string, low: boolean): void {
    const who = `${climb.freed.length} of ${SIBLINGS} set free`;
    const falls = climb.falls === 0 ? "without a fall" : climb.falls === 1 ? "one fall" : `${climb.falls} falls`;
    const how = `${clock(climb.time)}   ${who}   ${falls}`;
    fill(this.box, { hers: "", big: end.big, line: end.line, small: note ? `${how}\n${note}` : how, act: "\u00a0" });
    this.box.classList.add("end");
    this.box.classList.toggle("low", low);
  }
  /** The last card asks for nothing until there has been time to read it. */
  ask(text: string): void {
    fill(this.box, { act: text });
  }
  clear(): void {
    this.box.classList.remove("on");
  }
}
