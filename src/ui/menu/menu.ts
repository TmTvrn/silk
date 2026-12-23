import { LOUD } from "../../audio/levels.ts";
import type { Options, Save } from "../../save/save.ts";
import { clamp } from "../../shared/math.ts";
import type { Difficulty } from "../../sim/types.ts";
import { el, node } from "../dom.ts";
import type { Page } from "./pages.ts";
import { PAGES, PARENT } from "./pages.ts";

/**
 * Everything that is not the climb: the hotel's board of floors, how you like
 * things, starting again, and who made it. Two directions and a confirm reach
 * all of it; up, down and a pointer are quicker. What is on each page is in
 * pages.ts; this is how you get about.
 */
export interface MenuHost {
  save: Save;
  /** Whether a climb is under way behind the menu, rather than the title. */
  playing: () => boolean;
  ease: () => Difficulty;
  resume: () => void;
  floor: (n: number) => void;
  fresh: (ease: Difficulty) => void;
  title: () => void;
  erase: () => void;
  gentle: (on: boolean) => void;
  /** An option has changed: put it into effect, and let it be heard. */
  changed: (k: keyof Options) => void;
  tick: (on: "move" | "pick" | "back") => void;
}

export class Menu {
  readonly host: MenuHost;
  private readonly box = el("menu");
  private page: Page = "main";
  /** What an item with a value does when pushed sideways. */
  private readonly slides = new Map<Element, (d: -1 | 1) => void>();
  /** Someone with an up and a down has no need of sideways to get about. */
  private four = false;
  /** Where the light was on each page, for coming back to it. */
  private readonly from = new Map<Page, string>();
  /** Credits that follow an ending lead to the title. */
  private ending = false;

  constructor(host: MenuHost) {
    this.host = host;
    this.box.addEventListener("pointerdown", (e) => {
      // A tap on nothing should not take the light away from where it was.
      if (!(e.target instanceof Element && e.target.closest("a,button"))) e.preventDefault();
    });
    document.addEventListener("fullscreenchange", () => {
      if (this.open && this.page === "options") this.go("options");
    });
  }

  get open(): boolean {
    return this.box.classList.contains("on");
  }

  show(page: Page = "main"): void {
    this.from.clear();
    this.ending = false;
    this.box.classList.add("on");
    this.box.inert = false;
    this.go(page);
  }
  /** After the last card. */
  roll(): void {
    this.show("credits");
    this.ending = true;
    this.box.classList.add("over");
  }
  close(): void {
    this.box.classList.remove("on", "over");
    this.box.inert = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  // ── Getting about ───────────────────────────────────────────────────────

  back(): void {
    this.host.tick("back");
    const up = PARENT[this.page];
    if (this.ending) this.host.title();
    else if (up) this.go(up);
    else this.host.resume();
  }

  step(x: -1 | 0 | 1, y: -1 | 0 | 1): void {
    if (y !== 0) this.four = true;
    const items = this.items();
    const i = items.findIndex((n) => n === document.activeElement);
    const push = i >= 0 ? this.slides.get(items[i] as Element) : undefined;
    if (x !== 0 && this.four && push) {
      push(x);
      return;
    }
    const d = x || y;
    if (d === 0 || items.length === 0) return;
    const to = items[i < 0 ? 0 : (i + d + items.length) % items.length];
    this.host.tick("move");
    to?.focus();
    to?.scrollIntoView({ block: "nearest" });
  }
  confirm(): void {
    const at = document.activeElement;
    if (at instanceof HTMLElement && this.box.contains(at)) at.click();
    else this.items()[0]?.focus();
  }

  go(page: Page): void {
    const old = document.activeElement;
    if (old instanceof HTMLElement && this.box.contains(old) && old.dataset.id) this.from.set(this.page, old.dataset.id);
    this.page = page;
    this.slides.clear();
    this.box.dataset.page = page;
    const body = node("div", "page");
    this.box.replaceChildren(body);
    this.box.scrollTop = 0;
    PAGES[page](body, this);
    const mark = this.from.get(page);
    const items = this.items();
    const first = items.find((n) => mark !== undefined && n.dataset.id === mark) ?? items.find((n) => "first" in n.dataset) ?? items[0];
    first?.focus({ preventScroll: true });
    if (first !== items[0]) first?.scrollIntoView({ block: "nearest" });
  }

  private items(): HTMLElement[] {
    return [...this.box.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]")];
  }

  // ── What pages are made of ──────────────────────────────────────────────

  item(id: string, label: string, act: () => void, note = "", cls = ""): HTMLButtonElement {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.id = id;
    b.className = cls;
    b.append(node("span", "name", label));
    if (note) b.append(node("small", "", note));
    b.addEventListener("click", () => {
      this.host.tick("pick");
      act();
    });
    // One light, wherever it comes from.
    b.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse" && document.activeElement !== b) b.focus({ preventScroll: true });
    });
    return b;
  }
  leave(): HTMLButtonElement {
    return this.item("back", "back", () => this.back(), "", "back");
  }

  /** Something from 0 to `LOUD`. */
  level(id: string, label: string, get: () => number, set: (v: number) => void): HTMLElement {
    const change = (v: number): void => {
      set(clamp(v, 0, LOUD));
      paint();
    };
    const b = this.item(id, label, () => change(get() >= LOUD ? 0 : get() + 1), "", "level");
    const threads = node("span", "threads");
    for (let i = 0; i < LOUD; i++) threads.append(node("i"));
    b.append(threads);
    const paint = (): void => {
      [...threads.children].forEach((n, i) => n.classList.toggle("on", i < get()));
      b.setAttribute("aria-label", `${label}, ${get()} of ${LOUD}`);
    };
    this.slides.set(b, (d) => change(get() + d));
    paint();
    return b;
  }

  /** Something on or off. */
  toggle(id: string, label: string, get: () => boolean, set: (v: boolean) => void, note = ""): HTMLElement {
    const flip = (v: boolean): void => {
      if (v === get()) return;
      set(v);
      paint();
    };
    const b = this.item(id, label, () => flip(!get()), note, "toggle");
    const state = node("span", "state");
    b.querySelector(".name")?.after(state);
    const paint = (): void => {
      state.textContent = get() ? "on" : "off";
      b.classList.toggle("off", !get());
      b.setAttribute("aria-pressed", String(get()));
    };
    this.slides.set(b, (d) => flip(d > 0));
    paint();
    return b;
  }
}
