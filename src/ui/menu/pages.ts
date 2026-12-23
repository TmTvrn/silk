import type { Levels } from "../../audio/levels.ts";
import type { Memory } from "../../save/save.ts";
import { COCOONS_PER_FLOOR, FLOORS, SIBLINGS } from "../../sim/floors.ts";
import type { Difficulty } from "../../sim/types.ts";
import { FREED } from "../../story/story.ts";
import { node } from "../dom.ts";
import { clock, floorName } from "../text.ts";
import type { Menu } from "./menu.ts";

/** What is on each page of the menu. */
export type Page = "main" | "floors" | "options" | "ways" | "erase" | "credits";
export const PARENT: Readonly<Record<Page, Page | null>> = { main: null, floors: "main", options: "main", ways: "main", credits: "main", erase: "options" };

const GENTLE = "Two more strands, and she takes longer to strike.";

type Write = (to: HTMLElement, menu: Menu) => void;

const main: Write = (to, menu) => {
  const { host } = menu;
  const playing = host.playing();
  to.append(
    menu.item("resume", playing ? "go on" : "back", () => menu.back()),
    menu.item("floors", "floors", () => menu.go("floors")),
    menu.item("options", "options", () => menu.go("options")),
    menu.item("ways", "begin a new climb", () => menu.go("ways")),
    menu.item("credits", "credits", () => menu.go("credits"))
  );
  if (playing) to.append(menu.item("title", "leave it here", () => host.title()));
};

const floors: Write = (to, menu) => {
  const { data } = menu.host.save;
  const board = node("div", "board");
  for (let f = FLOORS.length - 1; f >= 0; f--) board.append(floorButton(menu, f));
  to.append(node("h2", "", "Hotel Mori"), board, node("p", "note", tally(data)), menu.leave());
};
function floorButton(menu: Menu, f: number): HTMLElement {
  const { data } = menu.host.save;
  const known = f <= data.reached;
  const name = floorName(f);
  const b = menu.item(`floor${f}`, known ? name : "", () => menu.host.floor(f), "", "floor");
  b.disabled = !known;
  const freed = Array.from({ length: COCOONS_PER_FLOOR }, (_, i) => data.freed.includes(f * COCOONS_PER_FLOOR + i));
  const marks = node("span", "sibs");
  marks.append(...freed.map((out) => node("i", out ? "free" : "")));
  const time = data.floors[f] ?? 0;
  b.append(marks, node("span", "time", time > 0 ? clock(time) : ""));
  const label = `${name}, ${freed.filter(Boolean).length} of ${COCOONS_PER_FLOOR} freed${time > 0 ? `, best ${clock(time)}` : ""}`;
  b.setAttribute("aria-label", known ? label : "a floor you have not reached");
  if (f === data.reached) b.dataset.first = "";
  return b;
}
function tally({ freed, best }: Memory): string {
  const whole = ([["", best.true], ["gently ", best.gentle], ["on one strand ", best.bare]] as const)
    .flatMap(([how, t]) => (t ? [how + clock(t)] : []));
  return `${freed.length} of ${SIBLINGS} freed${whole.length ? `. Lobby to roof: ${whole.join(", ")}` : ""}`;
}

const options: Write = (to, menu) => {
  const { host } = menu;
  const o = host.save.data.options;
  const level = (k: keyof Levels, label: string): HTMLElement =>
    menu.level(k, label, () => o[k], (v) => {
      o[k] = v;
      host.changed(k);
    });
  const toggle = (k: "shake" | "flashes" | "hints", label: string): HTMLElement =>
    menu.toggle(k, label, () => o[k], (v) => {
      o[k] = v;
      host.changed(k);
    });
  to.append(
    level("music", "music"), level("sound", "sound"), level("voice", "her voice"),
    toggle("shake", "screen shake"), toggle("flashes", "flashes"), toggle("hints", "hints")
  );
  if (host.ease() !== "bare") to.append(menu.toggle("gentle", "gentle mode", () => host.ease() === "gentle", (v) => host.gentle(v), GENTLE));
  if (document.fullscreenEnabled) {
    to.append(menu.toggle("full", "fullscreen", () => document.fullscreenElement !== null, (v) => {
      void (v ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => undefined);
    }));
  }
  to.append(menu.item("erase", "erase progress", () => menu.go("erase")), menu.leave());
};

const erase: Write = (to, menu) => {
  to.append(
    node("p", "note ask", "This forgets every floor, every time and everyone you have freed. It cannot be undone."),
    menu.item("no", "keep it", () => menu.back()),
    menu.item("yes", "erase it", () => menu.host.erase())
  );
};

const ways: Write = (to, menu) => {
  const { save, fresh } = menu.host;
  if (save.data.climb && save.data.climb.time > 0) to.append(node("p", "note ask", "This gives up the climb you are on. The floors you have reached stay open."));
  const way = (e: Difficulty, label: string, note: string): HTMLButtonElement => menu.item(e, label, () => fresh(e), note);
  const intended = way("true", "as intended", "Three strands, and more as you grow.");
  intended.dataset.first = "";
  const bare = way("bare", "on one strand", save.finished ? "Nothing to spare." : "For those who have been to the top.");
  bare.disabled = !save.finished;
  to.append(way("gentle", "gently", GENTLE), intended, bare, menu.leave());
};

const credits: Write = (to, menu) => {
  const roll = node("div", "roll");
  const para = (cls: string, ...lines: string[]): void => roll.append(...lines.map((t) => node("p", cls, t)));
  para("title", "silk");
  para("", "a game by Steven Casteel");
  para("", "made for Token Game Jam 1");
  para("head", "set in");
  para("", "Josefin Sans by Santiago Orozco");
  para("hers", "IM Fell English by Igino Marini");
  const { freed } = menu.host.save.data;
  if (freed.length > 0) {
    para("head", "and");
    para("them", ...freed.map((id) => FREED[id] ?? ""));
  }
  const drift = node("div", "drift");
  drift.style.setProperty("--long", `${16 + roll.children.length * 1.6}s`);
  drift.append(roll);

  const github = link("github", "github", "https://github.com/stevencasteel/silk");
  github.target = "_blank";
  github.rel = "noreferrer";
  const source = link("source", "source text", "./silk_source_code.txt");
  source.download = "silk_source_code.txt";
  const row = node("div", "links");
  row.append(menu.leave(), github, source);
  to.append(drift, row);
};
function link(id: string, label: string, href: string): HTMLAnchorElement {
  const a = document.createElement("a");
  a.href = href;
  a.dataset.id = id;
  a.textContent = label;
  return a;
}

export const PAGES: Readonly<Record<Page, Write>> = { main, floors, options, ways, erase, credits };
