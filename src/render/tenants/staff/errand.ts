import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import { Route } from "./route.ts";
import type { Habits } from "./walker.ts";
import { Walker } from "./walker.ts";

/** One or two of them, out of one hole and into another. */
export class Errand implements Tenant {
  private readonly who: Walker[] = [];

  constructor(id: number, way: readonly (readonly [number, number])[], habits: Habits, many = 1) {
    const route = new Route(way);
    for (let i = 0; i < many; i++) this.who.push(new Walker(id + i * 13, route, { ...habits, size: habits.size * (1 - i * 0.16), after: (habits.after ?? 0) + i * 0.8 }));
  }

  update(w: Watch): void {
    for (const one of this.who) one.update(w);
  }
  draw(s: ShapeBatch, w: Watch): void {
    for (const one of this.who) one.draw(s, w);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    for (const one of this.who) one.drawUnder(s, w);
  }
  pose(crew: Crew, w: Watch): void {
    for (const one of this.who) one.pose(crew, w);
  }
}
