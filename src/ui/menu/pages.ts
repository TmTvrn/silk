import type { Levels } from "../../audio/levels.ts";
import { storeyOf } from "../../sim/floors.ts";
import type { Difficulty } from "../../sim/types.ts";
import { node } from "../dom.ts";
import { emblem } from "../marks/emblems.ts";
import { clock, floorName } from "../text.ts";
import { book } from "./book.ts";
import { credits } from "./credits.ts";
import { floors } from "./floors.ts";
import type { Menu } from "./menu.ts";
import { group, item, leave, level, list, toggle } from "./parts.ts";

/** What is on each page of the menu. */
export type Page = "main" | "floors" | "book" | "options" | "ways" | "erase" | "credits";
export const PARENT: Readonly<Record<Page, Page | null>> = { main: null, floors: "main", book: "main", options: "main", ways: "main", credits: "main", erase: "options" };
/** How far in each one is. */
export const DEPTH: Readonly<Record<Page, number>> = { main: 0, floors: 1, book: 1, options: 1, ways: 1, credits: 1, erase: 2 };

const GENTLE = "Two more strands, and she takes longer to strike.";

const LATCH = "Tap a side to take hold. Tap it again to let go, or the other to leap.";

export type Write = (to: HTMLElement, menu: Menu) => void;

const main: Write = (to, menu) => {
  const { host } = menu;
  const playing = host.playing();
  const { floor, time } = host.climb();
  menu.plate.head(floorName(floor), playing ? clock(time) : floor > 0 ? "where you left off" : "", storeyOf(floor), host.save.data.reached, emblem(floor));
  const rooms: HTMLElement[] = [
    item(menu, "floors", "floors", () => menu.go("floors")),
    item(menu, "book", "guest book", () => menu.go("book")),
    item(menu, "options", "options", () => menu.go("options")),
    item(menu, "ways", "begin a new climb", () => menu.go("ways")),
    item(menu, "credits", "credits", () => menu.go("credits"))
  ];
  if (host.save.refused) rooms.push(node("p", "note ask", "Your browser will not keep your place."));
  // In a climb the first thing is to get back to it, and nothing is where the way back was: a second tap there must not end it.
  if (playing) to.append(list(item(menu, "resume", "go on", () => menu.back()), ...rooms, item(menu, "title", "leave it here", () => host.title())));
  else to.append(list(...rooms), leave(menu));
};

const options: Write = (to, menu) => {
  const { host } = menu;
  const { data } = host.save;
  const o = data.options;
  menu.plate.head("options", "", 0, -1);
  const loud = (k: keyof Levels, label: string): HTMLElement =>
    level(menu, k, label, () => o[k], (v) => {
      o[k] = v;
      host.changed(k);
    });
  const either = (k: "shake" | "flashes" | "hints" | "latch", label: string, note = ""): HTMLElement =>
    toggle(menu, k, label, () => o[k], (v) => {
      o[k] = v;
      host.changed(k);
    }, note);
  const picture = group("picture", either("shake", "screen shake"), either("flashes", "flashes"));
  const help = group("help", either("hints", "hints"), either("latch", "tap to hold", LATCH));
  if (host.ease() === "true" || host.ease() === "gentle") help.append(toggle(menu, "gentle", "gentle mode", () => host.ease() === "gentle", (v) => host.gentle(v), GENTLE));
  if (document.fullscreenEnabled) {
    picture.append(toggle(menu, "full", "fullscreen", () => document.fullscreenElement !== null, (v) => {
      void (v ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => undefined);
    }));
  }
  to.append(
    list(
      group("sounds", loud("music", "music"), loud("sound", "sound"), loud("voice", "her voice")),
      picture, help,
      group("progress", item(menu, "erase", "erase progress", () => menu.go("erase")))
    ),
    leave(menu)
  );
};

const erase: Write = (to, menu) => {
  menu.plate.head("erase progress", "", 0, -1);
  const keep = leave(menu, "keep it");
  keep.dataset.first = "";
  to.append(
    list(
      node("p", "note ask", "This forgets every floor, every time and everyone you have freed. It cannot be undone."),
      item(menu, "yes", "erase it", () => menu.host.erase())
    ),
    keep
  );
};

const ways: Write = (to, menu) => {
  const { save, fresh } = menu.host;
  menu.plate.head("begin a new climb", "", 0, -1);
  const way = (e: Difficulty, strands: 1 | 3 | 5, label: string, note: string): HTMLButtonElement => {
    const b = item(menu, e, label, () => fresh(e), note, "way");
    const hung = node("span", "hung");
    hung.append(...Array.from({ length: strands }, () => node("i")));
    b.prepend(hung);
    b.dataset.reads = String(1 - strands / 6);
    return b;
  };
  const intended = way("true", 3, "as intended", "Three strands, and more as you grow.");
  intended.dataset.first = "";
  const bare = way("bare", 1, "on one strand", save.finished ? "Nothing to spare." : "For those who have been to the top.");
  bare.disabled = !save.finished;
  const late = way("late", 3, "after hours", save.finished ? "She has her legs back. The rooms have moved." : "For those who have been to the top.");
  late.disabled = !save.finished;
  const each = list(way("gentle", 5, "gently", GENTLE), intended, bare, late);
  if (save.data.climb && save.data.climb.time > 0) each.prepend(node("p", "note ask", "This gives up the climb you are on. The floors you have reached stay open."));
  to.append(each, leave(menu));
};

export const PAGES: Readonly<Record<Page, Write>> = { main, floors, book, options, ways, erase, credits };
