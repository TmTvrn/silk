/** Who made it, and everyone who got out. */
import { FREED } from "../../story/story.ts";
import { node } from "../dom.ts";
import { moth } from "../marks/creatures.ts";
import { word } from "../marks/word.ts";
import type { Menu } from "./menu.ts";
import { leave } from "./parts.ts";

export function credits(to: HTMLElement, menu: Menu): void {
  const { freed } = menu.host.save.data;
  const roll = node("div", "roll");
  const para = (cls: string, ...lines: string[]): void => roll.append(...lines.map((t) => node("p", cls, t)));
  const title = node("p", "title");
  title.append(word(), node("span", "unseen", "silk"));
  roll.append(title);
  para("", "a game by Steven Casteel");
  para("", "made for Token Game Jam 1");
  para("head", "set in");
  para("", "Josefin Sans by Santiago Orozco");
  para("hers", "IM Fell English by Igino Marini");
  if (freed.length > 0) {
    para("head", "and");
    for (const id of freed) {
      const line = node("p", "them", FREED[id] ?? "");
      line.prepend(moth());
      line.style.setProperty("--n", String(id));
      roll.append(line);
    }
  }
  const drift = node("div", "drift");
  const long = 16 + roll.children.length * 1.6;
  drift.style.setProperty("--long", `${long}s`);
  menu.plate.head("credits", "", 0, -1);
  menu.plate.sweep(long);
  drift.append(roll);

  const github = link("github", "github", "https://github.com/stevencasteel/silk");
  github.target = "_blank";
  github.rel = "noreferrer";
  const source = link("source", "source text", "./silk_source_code.txt");
  source.download = "silk_source_code.txt";
  const row = node("div", "links");
  row.append(github, source);
  const out = leave(menu);
  out.dataset.first = "";
  to.append(drift, row, out);
}

function link(id: string, label: string, href: string): HTMLAnchorElement {
  const a = document.createElement("a");
  a.href = href;
  a.dataset.id = id;
  a.append(node("span", "name", label));
  return a;
}
