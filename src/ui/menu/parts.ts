/** What the pages of the menu are made of. */
import { LOUD } from "../../audio/levels.ts";
import { clamp } from "../../shared/math.ts";
import { node } from "../dom.ts";
import { refuse } from "../motion.ts";
import type { Menu } from "./menu.ts";
import { Tuner } from "./tuner.ts";

export function item(menu: Menu, id: string, label: string, act: () => void, note = "", cls = ""): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.id = id;
  b.className = cls;
  b.append(node("span", "name", label));
  if (note) b.append(node("small", "", note));
  b.addEventListener("click", () => {
    menu.host.tick("pick");
    act();
  });
  // One light, wherever it comes from.
  b.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" && document.activeElement !== b) b.focus({ preventScroll: true });
  });
  return b;
}
/** The way back. It is the last thing on its page, in the same place on all of them, and it never scrolls away. */
export const leave = (menu: Menu, label = "back"): HTMLButtonElement => item(menu, "back", label, () => menu.back(), "", "back");

/** Everything on a page but the way back. This is what moves when there is more of it than there is plate. */
export function list(...inside: readonly Node[]): HTMLElement {
  const n = node("div", "list");
  n.append(...inside);
  return n;
}
/** Things of one kind, close together. The name of the kind is only for ears: to the eye it is the room round them. */
export function group(kind: string, ...inside: readonly Node[]): HTMLElement {
  const n = node("div", "group");
  n.setAttribute("role", "group");
  n.setAttribute("aria-label", kind);
  n.append(...inside);
  return n;
}

/** Something from 0 to `LOUD`: a thread, and how tight it is. */
export function level(menu: Menu, id: string, label: string, get: () => number, set: (v: number) => void): HTMLElement {
  const tuner = new Tuner(LOUD);
  const change = (v: number, pushed: boolean): void => {
    // It will not go tighter than tight.
    if (pushed && v !== clamp(v, 0, LOUD)) refuse(tuner.el);
    set(clamp(v, 0, LOUD));
    tuner.tune(get());
    paint();
  };
  const b = item(menu, id, label, () => change(get() >= LOUD ? 0 : get() + 1, false), "", "level");
  b.append(tuner.el);
  const paint = (): void => {
    b.setAttribute("aria-label", `${label}, ${get()} of ${LOUD}`);
    menu.reading(b, get() / LOUD);
  };
  menu.slides.set(b, (d) => change(get() + d, true));
  tuner.rest(get());
  paint();
  return b;
}

/** Something on or off, and the switch for it. */
export function toggle(menu: Menu, id: string, label: string, get: () => boolean, set: (v: boolean) => void, note = ""): HTMLElement {
  const lever = node("span", "switch");
  lever.append(node("i"));
  const flip = (v: boolean): void => {
    if (v === get()) {
      refuse(lever);
      return;
    }
    set(v);
    paint();
  };
  const b = item(menu, id, label, () => flip(!get()), note, "toggle");
  const state = node("span", "state");
  const word = node("span");
  state.append(word, lever);
  b.querySelector(".name")?.after(state);
  const paint = (): void => {
    word.textContent = get() ? "on" : "off";
    b.classList.toggle("off", !get());
    b.setAttribute("aria-pressed", String(get()));
    menu.reading(b, get() ? 1 : 0);
  };
  menu.slides.set(b, (d) => flip(d > 0));
  paint();
  return b;
}
