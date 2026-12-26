import { vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Tenant } from "../tenant.ts";
import { NEAR_WALL } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import type { Load } from "./cargo.ts";
import { Cargo, isModelled } from "./cargo.ts";
import { Route } from "./route.ts";
import { Walker } from "./walker.ts";

/** In single file along the ledge, each with something in its arms. The last is always behind. */
export class Procession implements Tenant {
  private readonly line: { who: Walker; what: Cargo | null }[] = [];

  /** `side` is where they come from, -1 the left; `shelf` the top of the ledge. */
  constructor(id: number, side: number, shelf: number, load: Load, many: number, start = 0) {
    const from = side * (NEAR_WALL + 1);
    for (let i = 0; i < many; i++) {
      const last = i === many - 1;
      const size = 0.6 + vary(id, i) * 0.1 - (last ? 0.16 : 0);
      const y = shelf + 0.45 + vary(id, i + 10) * 0.16;
      const route = new Route([[from, y], [side * 3, y + 0.08], [-side * 3, y - 0.05], [-from, y]]);
      const habits = { size, pace: 2.9 + (last ? 0.9 : 0), after: i * 1.2 + (last ? 1 : 0), again: 9, ground: shelf };
      this.line.push({ who: new Walker(id * 7 + i, route, habits, Math.max(0, start - i * 2)), what: last && many > 2 ? null : new Cargo(load) });
    }
  }

  update(w: Watch): void {
    for (const { who, what } of this.line) {
      who.update(w);
      what?.update(who, w);
    }
  }
  draw(s: ShapeBatch, w: Watch): void {
    for (const { who, what } of this.line) {
      who.draw(s, w);
      what?.draw(s, w, who);
    }
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    for (const { who } of this.line) who.drawUnder(s, w);
  }
  drawOver(s: ShapeBatch, w: Watch): void {
    for (const { what, who } of this.line) if (what && !isModelled(what.load)) what.draw(s, w, who);
  }
  pose(crew: Crew, w: Watch): void {
    for (const { what, who } of this.line) {
      if (what && isModelled(what.load)) who.pose(crew, w, what.load, what.late(who));
      else who.pose(crew, w);
    }
  }
}
