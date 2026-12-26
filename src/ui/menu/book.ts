/** The guest book. She keeps it herself: a line when somebody comes, and another once you have got the better of them. */
import type { Entry } from "../../story/guests.ts";
import { GENTLEMAN, GUEST_BOOK } from "../../story/guests.ts";
import { portrait } from "../art.ts";
import { node } from "../dom.ts";
import type { Menu } from "./menu.ts";
import { item, leave, list } from "./parts.ts";

const PAGES: readonly [string, Entry][] = Object.entries(GUEST_BOOK);

export function book(to: HTMLElement, menu: Menu): void {
  const { save } = menu.host;
  const met: readonly string[] = save.data.met;
  const bested: readonly string[] = save.data.bested;
  const pages = PAGES.map(([kind, entry]) => ({ kind, entry, known: met.includes(kind), after: bested.includes(kind) ? entry.after : undefined }));
  const { let: gone, kept } = save.data.endings;
  pages.push({ kind: "gentleman", entry: GENTLEMAN, known: gone || kept, after: gone ? GENTLEMAN.gone : GENTLEMAN.stayed });
  const known = pages.filter((p) => p.known).length;
  menu.plate.head("guest book", known ? `${known} of ${pages.length} signed in` : "nobody yet", known / pages.length, -1);
  to.append(list(...pages.map((page, i) => line(menu, page, i / (pages.length - 1)))), leave(menu));
}

interface Page {
  kind: string;
  entry: Entry;
  known: boolean;
  after: string | undefined;
}

/** `down` is how far down the book it is, 0 to 1. */
function line(menu: Menu, { kind, entry: { name, room, note }, known, after }: Page, down: number): HTMLElement {
  // Reading a line is all there is to do with one, and there is no wrong way to do it.
  const b = item(menu, kind, known ? name : "", () => undefined, "", "entry");
  b.disabled = !known;
  b.dataset.reads = String(down);
  if (!known) {
    b.setAttribute("aria-label", "a line nobody has signed");
    return b;
  }
  b.prepend(portrait(kind));
  const lines = node("span", "lines");
  lines.append(node("span", "room", room), node("span", "hers", note));
  if (after) lines.append(node("span", "hers after", after));
  b.append(lines);
  return b;
}
