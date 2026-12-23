import { ARENA } from "../../../sim/tuning.ts";
import type { Thorn } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import { Crawler } from "./crawler.ts";
import { drawThorn } from "./drawThorn.ts";

/** What is on the walls. */
export class ThornLife {
  private readonly minds = new Memories((n: Thorn) => new Crawler(n));
  private readonly now: Senses;

  constructor(now: Senses) {
    this.now = now;
  }
  clear(): void {
    this.minds.clear();
  }

  update(thorns: readonly Thorn[], scrollSpeed: number): void {
    const fall = scrollSpeed * this.now.dt;
    this.minds.update(thorns, (n, m) => {
      m.update(n, this.now, fall);
    });
  }

  draw(s: ShapeBatch, thorns: readonly Thorn[], view: View): void {
    for (const n of thorns) {
      if (!view.shows(n.y, 2)) continue;
      const m = this.minds.of(n);
      drawThorn(s, n.side * ARENA.HALF_WIDTH, n.y, (n.side * Math.PI) / 2, n.side, {
        id: n.id, floor: this.now.floor, clock: m.clock, gait: m.gait, going: m.going, raise: m.hackles.at, alert: m.alert, sniff: m.sniff, curl: 0
      });
    }
  }
}
