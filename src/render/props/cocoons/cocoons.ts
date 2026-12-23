/** Those she has put to bed. */
import type { Cocoon } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import { drawCocoon } from "./drawCocoon.ts";
import { Husks } from "./husks.ts";
import { Sleeper } from "./sleeper.ts";

export class CocoonLife {
  private readonly husks = new Husks();
  private readonly now: Senses;
  private readonly minds = new Memories((c: Cocoon) => new Sleeper(c), (m) => {
    // Only from where you could have touched it: the rest have just gone by.
    if (this.now.toYou(m.x, m.y) < 4) this.husks.add(m);
  });

  constructor(now: Senses) {
    this.now = now;
  }
  clear(): void {
    this.minds.clear();
    this.husks.clear();
  }

  update(cocoons: readonly Cocoon[], scrollSpeed: number): void {
    this.minds.update(cocoons, (c, m) => {
      m.update(c, this.now);
    });
    this.husks.update(this.now.dt, scrollSpeed);
  }

  draw(s: ShapeBatch, cocoons: readonly Cocoon[], view: View): void {
    for (const c of cocoons) if (view.shows(c.y, 2.5)) drawCocoon(s, this.minds.of(c), c.x, c.y, view.high + 2);
    this.husks.draw(s);
  }
}
