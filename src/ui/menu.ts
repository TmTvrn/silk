/**
 * Everything that is not the climb: the hotel's board of floors, how you like
 * things, starting again, and who made it. Two directions and a confirm reach
 * all of it; up, down and a pointer are quicker.
 */
import { LOUD, SIBLINGS } from "../app/save.ts";
import type { Options, Save } from "../app/save.ts";
import { FLOORS, COCOONS_PER_FLOOR } from "../sim/floors.ts";
import type { Difficulty } from "../sim/types.ts";
import { FREED } from "../story/story.ts";
import { clock, el } from "./hud.ts";

export interface Host {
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

type Page = "main" | "floors" | "options" | "ways" | "erase" | "credits";
const PARENT: Record<Page, Page | null> = { main: null, floors: "main", options: "main", ways: "main", credits: "main", erase: "options" };
const GENTLE = "Two more strands, and she takes longer to strike.";

const node = (tag: string, cls = "", text = ""): HTMLElement => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

export class Menu {
  private box = el("menu");
  private host: Host;
  private page: Page = "main";
  /** What an item with a value does when pushed sideways. */
  private slide = new Map<Element, (d: -1 | 1) => void>();
  /** Someone with an up and a down has no need of sideways to get about. */
  private four = false;
  /** Where the light was on each page, for coming back to it. */
  private from = new Map<Page, string>();
  /** Credits that follow an ending lead to the title. */
  private ending = false;

  constructor(host: Host) {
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
    const push = i >= 0 ? this.slide.get(items[i] as Element) : undefined;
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

  private items(): HTMLElement[] {
    return [...this.box.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]")];
  }

  private go(page: Page): void {
    const old = document.activeElement;
    if (old instanceof HTMLElement && this.box.contains(old) && old.dataset.id) this.from.set(this.page, old.dataset.id);
    this.page = page;
    this.slide.clear();
    this.box.dataset.page = page;
    const body = node("div", "page");
    this.box.replaceChildren(body);
    this.box.scrollTop = 0;
    this[page](body);
    const mark = this.from.get(page);
    const items = this.items();
    const first = items.find((n) => mark !== undefined && n.dataset.id === mark) ?? items.find((n) => "first" in n.dataset) ?? items[0];
    first?.focus({ preventScroll: true });
    if (first !== items[0]) first?.scrollIntoView({ block: "nearest" });
  }

  private item(id: string, label: string, act: () => void, note = "", cls = ""): HTMLButtonElement {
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
  private leave(): HTMLButtonElement {
    return this.item("back", "back", () => this.back(), "", "back");
  }

  // ── Pages ───────────────────────────────────────────────────────────────

  private main(to: HTMLElement): void {
    const { host } = this;
    const playing = host.playing();
    to.append(
      this.item("resume", playing ? "go on" : "back", () => this.back()),
      this.item("floors", "floors", () => this.go("floors")),
      this.item("options", "options", () => this.go("options")),
      this.item("ways", "begin a new climb", () => this.go("ways")),
      this.item("credits", "credits", () => this.go("credits"))
    );
    if (playing) to.append(this.item("title", "leave it here", () => host.title()));
  }

  private floors(to: HTMLElement): void {
    const { data } = this.host.save;
    to.append(node("h2", "", "Hotel Mori"));
    const board = node("div", "board");
    for (let f = FLOORS.length - 1; f >= 0; f--) {
      const known = f <= data.reached;
      const name = (FLOORS[f] as { name: string }).name;
      const b = this.item(`floor${f}`, known ? name : "", () => this.host.floor(f), "", "floor");
      b.disabled = !known;
      const marks = node("span", "sibs");
      let n = 0;
      for (let i = 0; i < COCOONS_PER_FLOOR; i++) {
        const free = data.freed.includes(f * COCOONS_PER_FLOOR + i);
        if (free) n++;
        marks.append(node("i", free ? "free" : ""));
      }
      const time = data.floors[f] ?? 0;
      b.append(marks, node("span", "time", time > 0 ? clock(time) : ""));
      b.setAttribute("aria-label", known ? `${name}, ${n} of ${COCOONS_PER_FLOOR} freed${time > 0 ? `, best ${clock(time)}` : ""}` : "a floor you have not reached");
      if (f === data.reached) b.dataset.first = "";
      board.append(b);
    }
    to.append(board, node("p", "note", this.tally()), this.leave());
  }
  private tally(): string {
    const { freed, best } = this.host.save.data;
    const whole = ([["", best.true], ["gently ", best.gentle], ["on one strand ", best.bare]] as const)
      .flatMap(([how, t]) => (t ? [how + clock(t)] : []));
    return `${freed.length} of ${SIBLINGS} freed${whole.length ? `. Lobby to roof: ${whole.join(", ")}` : ""}`;
  }

  private options(to: HTMLElement): void {
    const { save, changed } = this.host;
    const o = save.data.options;
    const level = (k: "music" | "sound" | "voice", label: string): HTMLElement => {
      const set = (v: number): void => {
        o[k] = Math.max(0, Math.min(LOUD, v));
        paint();
        changed(k);
      };
      const b = this.item(k, label, () => set(o[k] >= LOUD ? 0 : o[k] + 1), "", "level");
      const threads = node("span", "threads");
      for (let i = 0; i < LOUD; i++) threads.append(node("i"));
      b.append(threads);
      const paint = (): void => {
        [...threads.children].forEach((n, i) => n.classList.toggle("on", i < o[k]));
        b.setAttribute("aria-label", `${label}, ${o[k]} of ${LOUD}`);
      };
      this.slide.set(b, (d) => set(o[k] + d));
      paint();
      return b;
    };
    const toggle = (id: string, label: string, get: () => boolean, set: (v: boolean) => void, note = ""): HTMLElement => {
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
      this.slide.set(b, (d) => flip(d > 0));
      paint();
      return b;
    };
    const plain = (k: "shake" | "flashes" | "hints", label: string): HTMLElement =>
      toggle(k, label, () => o[k], (v) => {
        o[k] = v;
        changed(k);
      });
    to.append(
      level("music", "music"), level("sound", "sound"), level("voice", "her voice"),
      plain("shake", "screen shake"), plain("flashes", "flashes"), plain("hints", "hints")
    );
    if (this.host.ease() !== "bare") to.append(toggle("gentle", "gentle mode", () => this.host.ease() === "gentle", (v) => this.host.gentle(v), GENTLE));
    if (document.fullscreenEnabled) {
      to.append(toggle("full", "fullscreen", () => document.fullscreenElement !== null, (v) => {
        void (v ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => undefined);
      }));
    }
    to.append(this.item("erase", "erase progress", () => this.go("erase")), this.leave());
  }

  private erase(to: HTMLElement): void {
    to.append(
      node("p", "note ask", "This forgets every floor, every time and everyone you have freed. It cannot be undone."),
      this.item("no", "keep it", () => this.back()),
      this.item("yes", "erase it", () => this.host.erase())
    );
  }

  private ways(to: HTMLElement): void {
    const { save, fresh } = this.host;
    if (save.data.climb && save.data.climb.time > 0) to.append(node("p", "note ask", "This gives up the climb you are on. The floors you have reached stay open."));
    const way = (e: Difficulty, label: string, note: string): HTMLButtonElement => this.item(e, label, () => fresh(e), note);
    const as = way("true", "as intended", "Three strands, and more as you grow.");
    as.dataset.first = "";
    const bare = way("bare", "on one strand", save.finished ? "Nothing to spare." : "For those who have been to the top.");
    bare.disabled = !save.finished;
    to.append(way("gentle", "gently", GENTLE), as, bare, this.leave());
  }

  private credits(to: HTMLElement): void {
    const roll = node("div", "roll");
    const para = (cls: string, ...lines: string[]): void => lines.forEach((t) => roll.append(node("p", cls, t)));
    para("title", "silk");
    para("", "a game by Steven Casteel");
    para("", "made for Token Game Jam 1");
    para("head", "set in");
    para("", "Josefin Sans by Santiago Orozco");
    para("hers", "IM Fell English by Igino Marini");
    const freed = this.host.save.data.freed;
    if (freed.length > 0) {
      para("head", "and");
      para("them", ...freed.map((id) => FREED[id] ?? ""));
    }
    const link = (id: string, label: string, href: string): HTMLAnchorElement => {
      const a = document.createElement("a");
      a.href = href;
      a.dataset.id = id;
      a.textContent = label;
      return a;
    };
    const github = link("github", "github", "https://github.com/stevencasteel/silk");
    github.target = "_blank";
    github.rel = "noreferrer";
    const source = link("source", "source text", "./silk_source_code.txt");
    source.download = "silk_source_code.txt";
    const drift = node("div", "drift");
    drift.style.setProperty("--long", `${16 + roll.children.length * 1.6}s`);
    drift.append(roll);
    const row = node("div", "links");
    row.append(this.leave(), github, source);
    to.append(drift, row);
  }
}
