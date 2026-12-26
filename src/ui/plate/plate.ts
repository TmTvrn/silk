/**
 * The brass directory from beside the lift, let down on her thread. The menu is
 * written on it: the dial is in its arch, and whatever page it is on is below.
 */
import { clamp } from "../../shared/math.ts";
import { picture, whenHere } from "../art.ts";
import { node } from "../dom.ts";
import { spiderling } from "../marks/creatures.ts";
import { Dial, TOP } from "./dial.ts";
import { paintPainted, suits } from "./painted.ts";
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
  private readonly mark = node("div", "mark");
  private page = node("div", "page");
  /** The part of the page that moves when there is more of it than there is plate. */
  private list: HTMLElement | null = null;
  private on: HTMLElement | null = null;
  private shape: PlateShape | null = null;
  /** Where the hand of the dial rests when nothing on the page moves it. */
  private home = 0;

  constructor(box: HTMLElement) {
    this.metal.className = "metal";
    this.sheen.append(this.shine);
    this.title.id = "heading";
    const crest = node("header", "crest");
    crest.append(this.title, this.note, this.mark);
    this.el.append(node("i", "cord"), this.metal, this.sheen, this.dial.el, crest, this.page, this.silk.el, spiderling());
    box.append(this.el);
    this.el.addEventListener("focusin", (e) => {
      const item = e.target instanceof Element ? e.target.closest<HTMLElement>("button,a") : null;
      if (item) this.follow(item);
    });
    this.el.addEventListener("click", () => this.silk.pluck(110));
    // A painting that comes late is put on when it does.
    for (const way of ["upright", "lying"]) {
      whenHere([`plate-${way}`, `dial-${way}`], (late) => {
        if (late && this.shape) this.repaint(this.shape, true);
      });
    }
  }

  /** Cut to the window it is seen in. */
  fit(): void {
    const css = getComputedStyle(document.documentElement);
    const taken = (side: string): number => parseFloat(css.getPropertyValue(`--${side}`)) || 0;
    const shape = shapeFor(innerWidth - taken("left") - taken("right"), innerHeight - taken("top") - taken("bottom"));
    const old = this.shape;
    this.shape = shape;
    if (!old || old.w !== shape.w || old.h !== shape.h || old.k !== shape.k || old.lying !== shape.lying) this.cut(shape);
    // The letters may have grown even where the plate has not.
    this.measure();
    if (this.on) this.follow(this.on, true);
  }
  private cut(shape: PlateShape): void {
    const { style } = this.el;
    for (const n of ["w", "h", "rim", "cx", "cy", "r"] as const) style.setProperty(`--${n}`, `${(shape[n] * shape.k).toFixed(1)}px`);
    style.setProperty("--gutter", `${(shape.hole.x * shape.k).toFixed(1)}px`);
    style.setProperty("--k", shape.k.toFixed(4));
    this.el.classList.toggle("lying", shape.lying);
    this.sheen.style.clipPath = `path(evenodd, "${outline(shape, 0)}${outline(shape, shape.rim)}")`;
    this.repaint(shape);
    this.dial.fit(shape);
    this.silk.hang(shape.hole, shape.w, shape.h);
  }

  /** The painting, where it has come and can be this shape; until then, and otherwise, the plate drawn by code. */
  private repaint(shape: PlateShape, gently = false): void {
    const way = shape.lying ? "lying" : "upright";
    const [base, dial] = [picture(`plate-${way}`), picture(`dial-${way}`)];
    const painted = base.naturalWidth > 0 && dial.naturalWidth > 0 && suits(shape);
    if (painted && gently) this.fadeFrom();
    const scale = Math.min(devicePixelRatio * shape.k, 2.5);
    if (painted) paintPainted(this.metal, shape, scale, base, dial);
    else paintPlate(this.metal, shape, scale);
    this.el.classList.toggle("painted", painted);
  }
  /** Leaves a copy of what is there now on top, to fade away. */
  private fadeFrom(): void {
    const was = document.createElement("canvas");
    was.className = "metal";
    was.width = this.metal.width;
    was.height = this.metal.height;
    was.getContext("2d")?.drawImage(this.metal, 0, 0);
    this.metal.after(was);
    was.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" }).onfinish = () => was.remove();
  }

  /** Lets the thread out from the start again. */
  unroll(): void {
    this.silk.wind();
  }

  /** What it says under the dial, how far up the building the hand rests, and the last floor that has a lamp. `mark` is cut under the words. */
  head(title: string, note: string, home: number, known: number, mark?: Node): void {
    this.title.textContent = title;
    this.note.textContent = note;
    this.note.hidden = note === "";
    this.mark.replaceChildren(...(mark ? [mark] : []));
    this.mark.hidden = !mark;
    this.home = home;
    this.dial.point(home, known);
  }

  /** The hand goes all the way up, and takes `seconds` over it. */
  sweep(seconds: number): void {
    this.el.style.setProperty("--long", `${seconds}s`);
    // From the bottom, wherever it was: the page is laid out once with it there.
    void this.el.offsetHeight;
    this.home = TOP;
  }

  /** Another page: from below if it is further in, from above on the way back. */
  turn(page: HTMLElement, further: boolean): void {
    this.on = null;
    page.classList.add(further ? "in" : "out");
    page.setAttribute("role", "group");
    page.setAttribute("aria-labelledby", this.title.id);
    this.page.replaceWith(page);
    this.page = page;
    this.list = page.querySelector(".list");
    this.list?.addEventListener("scroll", () => {
      this.measure();
      if (this.on) this.follow(this.on, true);
    }, { passive: true });
    this.measure();
  }

  /** How much of the page is out of sight, above and below, and how far down it you are. */
  private measure(): void {
    const last = this.list?.lastElementChild;
    if (!this.list || !(last instanceof HTMLElement)) return;
    const { classList, scrollTop, clientHeight } = this.list;
    // Asked of where the last line will be: they are all still on their way there.
    const over = last.offsetTop + last.offsetHeight - clientHeight;
    this.page.classList.toggle("long", over > 2);
    classList.toggle("above", over > 2 && scrollTop > 2);
    classList.toggle("below", over > 2 && scrollTop < over - 2);
    this.page.style.setProperty("--far", (over > 2 ? clamp(scrollTop / over, 0, 1) : 0).toFixed(3));
  }

  /** The light, the thread and the hand all go to where you are. */
  follow(item: HTMLElement, atOnce = false): void {
    if (!this.shape) return;
    this.on = item;
    // Measured as laid out, wherever the plate is swinging.
    const word = item.querySelector<HTMLElement>(".name") ?? item;
    const [x, top] = this.placeOf(word);
    let y = top + word.offsetHeight - 1;
    if (this.list?.contains(item)) {
      const [, above] = this.placeOf(this.list);
      y = clamp(y - this.list.scrollTop, above, above + this.list.offsetHeight);
    }
    const { k } = this.shape;
    this.silk.to({ x0: x / k, x1: (x + word.offsetWidth) / k, y: y / k }, atOnce);
    this.shine.style.transform = `translateY(${(y / k).toFixed(1)}px)`;
    this.read(item);
  }
  /** Where something is on the plate, in pixels, as if nothing had been scrolled. */
  private placeOf(item: HTMLElement): [number, number] {
    let [x, y] = [0, 0];
    for (let n: HTMLElement | null = item; n && n !== this.el; n = n.offsetParent as HTMLElement | null) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    return [x, y];
  }
  /** The dial shows whatever can be read off the thing you are on. */
  read(item: HTMLElement): void {
    if (item !== this.on) return;
    const { reads } = item.dataset;
    this.dial.point(reads === undefined ? this.home : Number(reads) * TOP);
  }
}
