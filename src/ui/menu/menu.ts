import type { Climb, Options, Save } from "../../save/save.ts";
import type { Difficulty } from "../../sim/types.ts";
import { el, node } from "../dom.ts";
import { refuse } from "../motion.ts";
import { Plate } from "../plate/plate.ts";
import type { Page } from "./pages.ts";
import { DEPTH, PAGES, PARENT } from "./pages.ts";

/**
 * Everything that is not the climb: the hotel's board of floors, how you like
 * things, starting again, and who made it. Two directions and a confirm reach
 * all of it; up, down and a pointer are quicker. What is on each page is in
 * pages.ts; this is how you get about. What it is written on is in plate/.
 */
export interface MenuHost {
  save: Save;
  /** Whether a climb is under way behind the menu, rather than the title. */
  playing: () => boolean;
  /** The climb you are on, or would go on with. */
  climb: () => Climb;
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
  /** What an item with a value does when pushed sideways. */
  readonly slides = new Map<Element, (d: -1 | 1) => void>();
  readonly plate: Plate;
  private readonly box = el("menu");
  private page: Page = "main";
  private body: HTMLElement = this.box;
  /** Someone with an up and a down has no need of sideways to get about. */
  private four = false;
  /** Where the light was on each page, for coming back to it. */
  private readonly from = new Map<Page, string>();
  /** Credits that follow an ending lead to the title. */
  private ending = false;
  /** What was pressed to get here, if it was with a key: whoever has no pointer is put back there. */
  private opener: HTMLElement | null = null;

  constructor(host: MenuHost) {
    this.host = host;
    this.plate = new Plate(this.box);
    this.box.addEventListener("pointerdown", (e) => {
      const at = e.target instanceof Element ? e.target : null;
      // A door that will not open says so.
      const shut = at?.closest(".board")?.querySelectorAll<HTMLElement>("button:disabled") ?? [];
      for (const n of shut) {
        const { top, bottom } = n.getBoundingClientRect();
        if (e.clientY >= top && e.clientY < bottom) refuse(n);
      }
      // A tap on nothing should not take the light away from where it was.
      if (!at?.closest("a,button")) e.preventDefault();
    });
    document.addEventListener("fullscreenchange", () => {
      if (this.open && this.page === "options") this.go("options");
    });
    addEventListener("resize", () => {
      if (this.open) this.plate.fit();
    });
  }

  get open(): boolean {
    return this.box.classList.contains("on");
  }

  show(page: Page = "main"): void {
    const at = document.activeElement;
    this.opener = at instanceof HTMLElement && at.matches("button:focus-visible") ? at : null;
    this.from.clear();
    this.ending = false;
    this.box.classList.add("on");
    this.box.inert = false;
    this.plate.fit();
    this.plate.unroll();
    this.go(page);
  }
  /** After the last card. */
  roll(): void {
    this.box.classList.add("over");
    this.show("credits");
    this.ending = true;
  }
  /** `back` when it leads to where it was opened, and not somewhere else. */
  close(back = false): void {
    this.box.classList.remove("on", "over");
    this.box.inert = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (back) this.opener?.focus();
    this.opener = null;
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
    const further = DEPTH[page] >= DEPTH[this.page];
    this.page = page;
    this.slides.clear();
    this.box.dataset.page = page;
    this.body = node("div", "page");
    PAGES[page](this.body, this);
    this.plate.turn(this.body, further);
    [...this.body.querySelectorAll<HTMLElement>("button, a, .note, .drift")].forEach((n, i) => n.style.setProperty("--i", String(i)));

    const mark = this.from.get(page);
    const items = this.items();
    const first = items.find((n) => mark !== undefined && n.dataset.id === mark) ?? items.find((n) => "first" in n.dataset) ?? items[0];
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "nearest" });
  }

  /** What the dial shows while you are on this. From 0 to 1. */
  reading(n: HTMLElement, k: number): void {
    n.dataset.reads = String(k);
    this.plate.read(n);
  }

  private items(): HTMLElement[] {
    return [...this.body.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]")];
  }
}
