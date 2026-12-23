import type { Dir } from "../../sim/types.ts";
import { el, standAt } from "../dom.ts";

/** The two or three gold words that say what your hands should be doing, set beside you. */
export interface PromptPlace {
  /** In pixels, and which side of there it stands to. */
  x: number;
  y: number;
  lean: Dir;
}

export class Prompt {
  private readonly box = el("say");
  private word = "";
  /** Seconds since it last changed. */
  private age = 0;
  /** Half its width, and the window it was measured in: asking the page every frame is dear. */
  private half = 0;
  private measured = "";

  constructor() {
    void document.fonts.ready.then(() => (this.measured = ""));
  }

  /** `fade` dims the word the longer you go against it. Returns how far down it is, if there is one. */
  update(dt: number, want: string, urgent: boolean, at: PromptPlace, fade: number): number | null {
    this.age += dt;
    if (want !== this.word && (this.age > 0.25 || want !== "")) {
      this.word = want;
      this.age = 0;
      if (want) this.box.textContent = want;
      this.box.classList.toggle("on", want !== "");
      this.box.classList.toggle("hot", want === "let go" || (urgent && want !== ""));
    }
    this.box.style.opacity = fade < 1 && this.word ? fade.toFixed(2) : "";
    this.measure();
    const { half } = this;
    standAt(this.box, Math.max(half + 14, Math.min(innerWidth - half - 14, at.x + at.lean * half)), at.y);
    return want ? at.y : null;
  }

  private measure(): void {
    const now = `${innerWidth} ${innerHeight} ${this.box.className} ${this.box.textContent}`;
    if (now === this.measured) return;
    this.measured = now;
    this.half = this.box.offsetWidth / 2;
  }
}
