import { el, node } from "../dom.ts";

/** What is left of you: strands hanging down the brickwork, where she never is. */
export class Strands {
  private readonly box = el("strands");
  private left = -1;
  private most = -1;
  private edge = 0;

  /** Where the wall is, in pixels. */
  hang(x: number): void {
    if (Math.abs(x - this.edge) < 8) return;
    this.edge = x;
    this.box.style.setProperty("--wall", `${Math.round(x)}px`);
  }

  /** `left` is null when there is nothing to count. */
  update(left: number | null, most: number): void {
    const now = left ?? -1;
    if (now === this.left && most === this.most) return;
    this.left = now;
    this.most = most;
    this.box.classList.toggle("on", left !== null);
    if (left === null) return;
    while (this.box.children.length > most) this.box.lastChild?.remove();
    while (this.box.children.length < most) this.box.append(node("i"));
    [...this.box.children].forEach((n, i) => n.classList.toggle("cut", i >= left));
    this.box.setAttribute("aria-label", `${left} of ${most} strands left`);
  }
}
