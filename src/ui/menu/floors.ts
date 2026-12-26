/** The directory: every floor and its button, the roof at the top, and who has checked out. */
import { FLOORS, SIBLINGS, livingOn, storeyOf } from "../../sim/floors.ts";
import type { Memory } from "../../save/save.ts";
import { node } from "../dom.ts";
import { cocoon } from "../marks/creatures.ts";
import { ending } from "../marks/endings.ts";
import { emblem } from "../marks/emblems.ts";
import { clock, floorName } from "../text.ts";
import type { Menu } from "./menu.ts";
import { item, leave, list } from "./parts.ts";

const TOP = FLOORS.length - 1;
/** As they are in the building, from the top: so the Cellar is under the Lobby, dark until you have fallen into it. */
const ROWS = FLOORS.map((_, f) => f).sort((a, b) => storeyOf(b) - storeyOf(a));

export function floors(to: HTMLElement, menu: Menu): void {
  const { data } = menu.host.save;
  menu.plate.head("floors", `${data.freed.length} of ${SIBLINGS} checked out`, storeyOf(data.reached), data.reached);
  const board = node("div", "board");
  for (const f of ROWS) board.append(floorButton(menu, f));
  const all = list(board);
  const whole = wholeClimbs(data);
  if (whole) all.append(node("p", "note", whole));
  to.append(all, leave(menu));
}

function floorButton(menu: Menu, f: number): HTMLElement {
  const { data } = menu.host.save;
  const known = f <= data.reached;
  const name = floorName(f);
  const b = item(menu, `floor${f}`, known ? name : "", () => menu.host.floor(f), "", "floor");
  b.disabled = !known;
  b.dataset.reads = String(storeyOf(f) / TOP);
  const push = node("span", "push");
  push.append(emblem(f));
  b.prepend(push);
  const out = livingOn(f).map((id) => data.freed.includes(id));
  const guests = node("span", "guests");
  guests.append(...out.map((gone, i) => {
    const c = cocoon(gone);
    c.style.setProperty("--n", String((TOP - storeyOf(f)) * 2 + i));
    return c;
  }));
  const time = data.floors[f] ?? 0;
  // The ones who sleep there are on every row, so it is they who keep the edge.
  b.append(node("span", "time", time > 0 ? clock(time) : ""), guests);
  const { let: free, kept } = data.endings;
  // Once there has been one ending it can be seen that there is room for another.
  const over = f === TOP && (free || kept);
  if (over) {
    const ends = node("span", "ends");
    ends.append(ending("let", free), ending("kept", kept));
    b.querySelector(".name")?.append(ends);
  }
  const label = `${name}${over ? `, ${free && kept ? "both endings" : "one ending of two"} seen` : ""}, ${out.filter(Boolean).length} of ${out.length} checked out${time > 0 ? `, best ${clock(time)}` : ""}`;
  b.setAttribute("aria-label", known ? label : "a floor you have not reached");
  if (f === data.reached) b.dataset.first = "";
  return b;
}

function wholeClimbs({ best }: Memory): string {
  const each = ([["", best.true], ["gently ", best.gentle], ["on one strand ", best.bare], ["after hours ", best.late]] as const).flatMap(([how, t]) => (t ? [(how + clock(t)).replaceAll(" ", "\u00a0")] : []));
  return each.length ? `Lobby to roof: ${each.join(", ")}` : "";
}
