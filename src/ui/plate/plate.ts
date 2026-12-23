/**
 * The brass directory from beside the lift, let down on her thread. The menu is
 * written on it: the dial is in its arch, and whatever page it is on is below.
 */
import { clamp } from "../../shared/math.ts";
import { node } from "../dom.ts";
import { spiderling } from "../marks/creatures.ts";
import { Dial } from "./dial.ts";
import { paintPlate } from "./paintPlate.ts";
import type { PlateShape } from "./shape.ts";
import { outline, shapeFor } from "./shape.ts";
import { Silk } from "./silk.ts";

export class Plate {
  readonly el = node("div", "plate");
  readonly dial = new Dial();
  private readonly silk = new Silk();
  private readonly metal = document.createElement("canvas");
  private readonly sheen = node("div", "sheen");
  private readonly shine = node("i");
  private readonly title = node("h2");
  private readonly note = node("p", "note");
  private page = node("div", "page");
  private on: HTMLElement | null = null;
  private shape: PlateShape | null = null;
  /** Where the hand of the dial rests when nothing on the page moves it. */
  private home = 0;

  constructor(box: HTMLElement) {
    this.metal.className = "metal";
    this.sheen.append(this.shine);
    const crest = node("header", "crest");
    crest.append(this.title, this.note);
    this.el.append(node("i", "cord"), this.metal, this.sheen, this.dial.el, crest, this.page, this.silk.el, spiderling());
    box.append(this.el);
    this.el.addEventListener("focusin", (e) => {
      const item = e.target instanceof Element ? e.target.closest<HTMLElement>("button,a") : null;
      if (item) this.follow(item);
    });
    this.el.addEventListener("click", () => this.silk.pluck(110));
  }

  /** Cut to the window it is seen in. */
  fit(): void {
    const css = getComputedStyle(document.documentElement);
    const taken = (side: string): number => parseFloat(css.getPropertyValue(`--${side}`)) || 0;
    const shape = shapeFor(innerWidth - taken("left") - taken("right"), innerHeight - taken("top") - taken("bottom"));
    const old = this.shape;
    this.shape = shape;
    if (old && old.w === shape.w && old.h === shape.h && old.wide === shape.wide) return;
    const { style } = this.el;
    for (const k of ["w", "h", "rim", "cx", "cy", "r"] as const) style.setProperty(`--${k}`, `${shape[k].toFixed(1)}px`);
    style.setProperty("--gutter", `${shape.hole.x}px`);
    this.el.classList.toggle("wide", shape.wide);
    this.sheen.style.clipPath = `path(evenodd, "${outline(shape, 0)}${outline(shape, shape.rim)}")`;
    paintPlate(this.metal, shape, Math.min(devicePixelRatio, 2.5));
    this.dial.fit(shape);
    this.silk.hang(shape.hole, shape.w, shape.h);
    if (this.on) this.follow(this.on, true);
  }

  /** Lets the thread out from the start again. */
  unroll(): void {
    this.silk.wind();
  }

  /** What it says under the dial, and where the hand rests. */
  head(title: string, note: string, home: number, known: number): void {
    this.title.textContent = title;
    this.title.hidden = title === "";
    this.note.textContent = note;
    this.note.hidden = note === "";
    this.home = home;
    this.dial.point(home, known);
  }

  /** The hand goes all the way up, and takes `seconds` over it. */
  sweep(seconds: number): void {
    this.head("", "", 0, -1);
    this.el.style.setProperty("--long", `${seconds}s`);
    // From the bottom, wherever it was: the page is laid out once with it there.
    void this.el.offsetHeight;
    this.home = 7;
  }

  /** Another page: from below if it is further in, from above on the way back. */
  turn(page: HTMLElement, further: boolean): void {
    const old = this.page;
    this.on = null;
    page.classList.add(further ? "in" : "out");
    page.addEventListener("scroll", () => {
      if (this.on) this.follow(this.on, true);
    }, { passive: true });
    old.replaceWith(page);
    this.page = page;
    // Asked of where each line will be: they are all still on their way there.
    const foot = Math.max(...Array.from(page.children, (n) => (n instanceof HTMLElement ? n.offsetTop + n.offsetHeight : 0)));
    page.classList.toggle("long", foot - page.offsetTop > page.clientHeight + 2);
  }

  /** The light, the thread and the hand all go to where you are. */
  follow(item: HTMLElement, atOnce = false): void {
    if (!this.shape) return;
    this.on = item;
    // Measured as laid out, wherever the plate is swinging.
    const word = item.querySelector<HTMLElement>(".name") ?? item;
    let x = 0;
    let y = word.offsetHeight - 1;
    for (let n: HTMLElement | null = word; n && n !== this.el; n = n.offsetParent as HTMLElement | null) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    if (getComputedStyle(item).position !== "absolute") {
      const { offsetTop: top, offsetHeight: tall, scrollTop } = this.page;
      y = clamp(y - scrollTop, top, top + tall);
    }
    this.silk.to({ x0: x, x1: x + word.offsetWidth, y }, atOnce);
    this.shine.style.transform = `translateY(${y.toFixed(1)}px)`;
    this.read(item);
  }
  /** The dial shows whatever can be read off the thing you are on. */
  read(item: HTMLElement): void {
    if (item !== this.on) return;
    const { reads } = item.dataset;
    this.dial.point(reads === undefined ? this.home : Number(reads) * 7);
  }
  pluck(k: number): void {
    this.silk.pluck(k);
  }
}
