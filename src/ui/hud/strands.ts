import { clamp } from "../../shared/math.ts";
import { paint, print } from "../art.ts";
import { el } from "../dom.ts";
import { drawing, path, svg } from "../marks/svg.ts";
import { plies } from "../marks/threads.ts";
import { calm } from "../motion.ts";
import { Spring } from "../spring.ts";

/** How long a whole one is, and where one parts. */
const LONG = 37;
const PARTS = 12;

/**
 * What is left of you: strands of silk hanging down the brickwork, where she
 * never is. They swing as you do. One that is cut falls away and leaves a frayed
 * end; one that is mended is knitted on again from there.
 */
export class Strands {
  private readonly box = el("strands");
  private left = -1;
  private most = -1;
  private edge = 0;
  /** How far they lean, in degrees, and as it was last written down. */
  private readonly lean = new Spring(70, 5.5);
  private shown = 0;

  /** Where the wall is, in pixels. */
  hang(x: number): void {
    if (Math.abs(x - this.edge) < 8) return;
    this.edge = x;
    document.documentElement.style.setProperty("--wall", `${Math.round(x)}px`);
  }

  /** `left` is null when there is nothing to count; `vx` is how fast you are going sideways. */
  update(left: number | null, most: number, vx: number, dt: number): void {
    this.sway(left === null || calm() ? 0 : vx, dt);
    const now = left ?? -1;
    if (now === this.left && most === this.most) return;
    const was = this.left;
    this.left = now;
    this.most = most;
    this.box.classList.toggle("on", left !== null);
    if (left === null) return;
    while (this.box.children.length > most) this.box.lastChild?.remove();
    while (this.box.children.length < most) this.box.append(strand(this.box.children.length));
    [...this.box.children].forEach((n, i) => n.classList.toggle("cut", i >= left));
    this.box.classList.toggle("last", left === 1 && most > 1);
    this.box.setAttribute("aria-label", `${left} of ${most} strands left`);
    // It is felt in the others.
    if (was > 0 && left < was && !calm()) this.lean.v += 190;
  }

  private sway(vx: number, dt: number): void {
    this.lean.want = clamp(vx * -0.28, -9, 9);
    if (!this.lean.step(Math.max(0.001, Math.min(0.05, dt))) && this.shown === 0) return;
    const x = Math.round(this.lean.x * 10) / 10;
    if (x === this.shown) return;
    this.shown = x;
    this.box.style.transform = x ? `skewX(${x}deg)` : "";
  }
}

function strand(i: number): SVGSVGElement {
  const drop = svg("g", { class: "drop" }, svg("ellipse", { cx: 8, cy: LONG + 3.4, rx: 3.3, ry: 4.3 }), svg("ellipse", { cx: 7, cy: LONG + 1.9, rx: 0.9, ry: 1.3, class: "wet" }));
  const whole = svg("g", { class: "whole" }, path(plies(8, PARTS, LONG), { class: "ply" }), drop);
  const stub = path(plies(8, -60, PARTS), { class: "ply" });
  const frayed = path(`M8 ${PARTS}q-.6 3.2-3.4 4.6M8 ${PARTS}q.2 3.4-.6 6.2M8 ${PARTS}q.8 2.8 3.2 3.8`, { class: "frayed" });
  const n = drawing("strand", 16, 52, whole, stub, frayed);
  n.style.setProperty("--n", String(i));
  paint(n, ["strand-cord", "strand-bead", "strand-stub", "strand-fray"], () => {
    // Each picture goes where the line it replaces was, so that it falls, springs and is knitted as that did.
    drop.before(print("strand-cord", 0, PARTS - 0.5, 16, LONG - PARTS + 0.5));
    drop.append(print("strand-bead", 0, 35.2, 16, 10.2));
    stub.after(print("strand-stub", 0, -30, 16, 42.5, "ply"));
    frayed.after(print("strand-fray", 0, PARTS - 2, 16, 9.5, "frayed"));
  });
  return n;
}
