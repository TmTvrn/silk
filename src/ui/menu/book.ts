/** The guest book. She keeps it herself: a line when somebody comes, and another once you have got the better of them. */
import type { GuestKind } from "../../sim/types.ts";
import type { Entry } from "../../story/guests.ts";
import { GUEST_BOOK } from "../../story/guests.ts";
import { portrait } from "../art.ts";
import { node } from "../dom.ts";
import type { Menu } from "./menu.ts";
import { item, leave, list } from "./parts.ts";

const PAGES = Object.entries(GUEST_BOOK) as [GuestKind, Entry][];

export function book(to: HTMLElement, menu: Menu): void {
  const { met } = menu.host.save.data;
  const known = PAGES.filter(([kind]) => met.includes(kind)).length;
  menu.plate.head("guest book", known ? `${known} of ${PAGES.length} signed in` : "nobody yet", known / PAGES.length, -1);
  to.append(list(...PAGES.map((page, i) => line(menu, page, i))), leave(menu));
}

function line(menu: Menu, [kind, { name, room, note, after }]: [GuestKind, Entry], i: number): HTMLElement {
  const { met, bested } = menu.host.save.data;
  const known = met.includes(kind);
  // Reading a line is all there is to do with one, and there is no wrong way to do it.
  const b = item(menu, kind, known ? name : "", () => undefined, "", "entry");
  b.disabled = !known;
  b.dataset.reads = String(i / (PAGES.length - 1));
  if (!known) {
    b.setAttribute("aria-label", "a line nobody has signed");
    return b;
  }
  b.prepend(portrait(kind));
  const lines = node("span", "lines");
  lines.append(node("span", "room", room), node("span", "hers", note));
  if (after && bested.includes(kind)) lines.append(node("span", "hers after", after));
  b.append(lines);
  return b;
}
