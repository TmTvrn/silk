import { vary } from "../../../shared/math.ts";
import { ARENA } from "../../../sim/tuning.ts";
import type { Thorn } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE } from "../../palette.ts";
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
      drawThorn(s, n.side * ARENA.HALF_WIDTH, n.y + m.recoil.at * 0.4, (n.side * Math.PI) / 2, n.side, {
        id: n.id, floor: this.now.floor, clock: m.clock, gait: m.gait, going: m.going, raise: m.hackles.at, alert: m.alert, sniff: m.sniff, curl: 0
      });
      if (m.sneezed < 0.5) drawTchoo(s, n, m.sneezed);
    }
  }
}

/** What came out: down the wall, and off to one side. */
function drawTchoo(s: ShapeBatch, n: Thorn, t: number): void {
  const x = n.side * (ARENA.HALF_WIDTH - 0.34);
  const y = n.y - 1.35;
  for (let i = 0; i < 5; i++) {
    const a = -1.5708 - n.side * (i - 1.2) * 0.3;
    const d = (0.3 + vary(n.id, 60 + i) * 0.5) * (1 - Math.exp(-t * 11)) * 1.9;
    const l = 0.16 * (1 - t * 2);
    s.line(x + Math.cos(a) * d, y + Math.sin(a) * d, x + Math.cos(a) * (d + l), y + Math.sin(a) * (d + l), 0.03, 0.012, BONE, 0.85 * (1 - t * 2));
  }
}
