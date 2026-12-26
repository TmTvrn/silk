import { confine } from "../../shared/math.ts";
import type { Dir } from "../../sim/types.ts";
import { el, node, standAt } from "../dom.ts";
import { edge } from "../edge.ts";
import { drawing, path } from "../marks/svg.ts";
import { calm } from "../motion.ts";

/** The two or three gold words that say what your hands should be doing, set beside you. */
export interface PromptPlace {
  /** In pixels, and which side of there it stands to. */
  x: number;
  y: number;
  lean: Dir;
}

/** Seconds. */
const READ = 0.3;

export class Prompt {
  private readonly box = el("say");
  private word = "";
  /** Seconds since it last changed. */
  private age = 0;
  /** It is telling you to go, and must stop the moment that is wrong. */
  private pressing = false;
  /** Half its width, measured only when something may have changed it: asking the page every frame is dear. */
  private half = 0;
  private stale = true;
  /** How far it has been dimmed, in hundredths. */
  private dim = 100;

  constructor() {
    const remeasure = (): void => {
      this.stale = true;
    };
    void document.fonts.ready.then(remeasure);
    addEventListener("resize", remeasure);
  }

  /** `fade` dims the word the longer you go against it. Returns how far down it is, if there is one. */
  update(dt: number, want: string, urgent: boolean, at: PromptPlace, fade: number): number | null {
    this.age += dt;
    const hot = want === "let go" || want.endsWith("!") || (urgent && want !== "");
    // Anything else is left up for long enough to be read.
    if (want !== this.word && (this.age > READ || !this.word || hot || (this.pressing && want !== ""))) {
      this.word = want;
      this.age = 0;
      this.pressing = hot || want.includes("leap");
      if (want) {
        this.set(want, hot);
        this.stale = true;
      }
      this.box.classList.toggle("on", want !== "");
      if (want) this.box.classList.toggle("hot", hot);
    }
    // Gone, and faded out: there is nothing to put anywhere.
    if (!this.word && this.age > 0.4) return null;
    const dim = fade < 1 && this.word ? Math.round(fade * 100) : 100;
    if (dim !== this.dim) this.box.style.opacity = dim < 100 ? String(dim / 100) : "";
    this.dim = dim;
    if (this.stale) this.half = this.box.offsetWidth / 2;
    this.stale = false;
    const { half } = this;
    const { left, right } = edge();
    standAt(this.box, confine(at.x + at.lean * half, left + half, innerWidth - right - half), at.y);
    return want ? at.y : null;
  }

  /** The words, with each arrow drawn, and leaning the way it means. */
  private set(text: string, hot: boolean): void {
    const line = node("span", "words");
    for (const part of text.split(/([←→])/)) {
      if (part === "←" || part === "→") line.append(arrow(part === "←"));
      else if (part.trim()) line.append(node("span", "", part.trim()));
    }
    this.box.replaceChildren(line);
    if (calm()) return;
    const from = hot ? { opacity: 0.2, transform: "scale(1.22)" } : { opacity: 0, transform: "translateY(7px)" };
    line.animate([from, { opacity: 1, transform: "none" }], { duration: hot ? 170 : 220, easing: "cubic-bezier(0.3, 1.5, 0.5, 1)" });
  }
}

/** Drawn rather than typed, but still there to be read out. */
function arrow(left: boolean): HTMLElement {
  const n = node("span", left ? "arrow left" : "arrow");
  n.append(node("span", "unseen", left ? "left" : "right"), drawing("", 30, 14, path("M2 7.6C9 5.4 17 8.6 27 7M20.6 1.8C22.2 4.6 24.4 6.2 27.2 7 24.4 7.9 22.2 9.6 20.6 12.3")));
  return n;
}
