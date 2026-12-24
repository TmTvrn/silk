/** Those she has put to bed. */
import type { Cocoon } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import { drawBehind, drawCocoon, drawOver } from "./drawCocoon.ts";
import { Husks } from "./husks.ts";
import type { HuskPuppets } from "./puppet/huskPuppets.ts";
import type { Nursery } from "./puppet/nursery.ts";
import { Sleeper } from "./sleeper.ts";

/** How far either side of its middle one reaches. */
const REACH = 2.5;

export class CocoonLife {
  /** The modelled ones, once there are any. */
  modelled: { nursery: Nursery; husks: HuskPuppets } | null = null;
  /** Ids of those that are up in the shaft. */
  readonly hanging = new Set<number>();
  private readonly seen: Sleeper[] = [];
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
    const { hanging, husks, modelled, seen } = this;
    seen.length = 0;
    hanging.clear();
    if (modelled) for (const { root } of modelled.nursery.all()) root.visible = false;
    for (const c of cocoons) {
      hanging.add(c.id);
      const m = this.minds.of(c);
      const puppet = modelled?.nursery.of(c.id, m.open);
      if (!view.shows(c.y, REACH)) {
        // They change places where nobody can see it.
        m.modelled = !!puppet;
        continue;
      }
      if (!m.modelled || !puppet) {
        drawCocoon(s, m, c.x, c.y, view.high + 2);
        continue;
      }
      seen.push(m);
      puppet.root.visible = true;
      puppet.hang(m, c.x, c.y + s.offsetY, view.high + 2);
      drawBehind(s, m, c.x, c.y, view.high + 2, puppet.end);
    }
    modelled?.husks.show(husks.items, s.offsetY);
    husks.draw(s);
  }
  /** Moves the joints of whoever was in the last picture. */
  pose(dt: number): void {
    for (const m of this.seen) this.modelled?.nursery.of(m.id, m.open)?.pose(m, dt);
  }
  /** Over those who are modelled. */
  drawOver(s: ShapeBatch): void {
    for (const m of this.seen) drawOver(s, m, m.x, m.y);
  }
}
