import { damp, vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import type { Crawl } from "./crawler.ts";
import { drawCrawler, shadeCrawler } from "./crawler.ts";

/** How far they sit above what they sit on. */
const GIRDER = 0.36;

/** Those who have come up on their hour off to see the light. As far as the girder, and no further. */
export class Gazers implements Tenant {
  private readonly id: number;
  private readonly floor: number;
  private readonly row: Crawl[];

  constructor(id: number, x: number, y: number, many: number) {
    this.id = id;
    this.floor = y;
    this.row = Array.from({ length: many }, (_, i) => ({
      x: x + (i - (many - 1) / 2) * 1.35 + (vary(id, i) - 0.5) * 0.3, y, heading: 0, size: 0.54 + vary(id, i + 9) * 0.14, walked: vary(id, i + 5), tuck: 0.2, paws: 0, beat: vary(id, i) * 6, ground: y - GIRDER, away: true
    }));
  }

  update(w: Watch): void {
    this.row.forEach((c, i) => {
      // Now and then one of them stands up on its back feet to it; thinks; and sits down again.
      const turn = (w.time * 0.085 + vary(this.id, i + 30)) % 1;
      const dare = turn < 0.3 ? Math.sin((turn / 0.3) * Math.PI) : 0;
      const to = this.floor + dare * 0.3 - w.jolt * 0.2;
      const before = c.y;
      c.y += (to - c.y) * damp(3, w.dt);
      c.walked += (c.y - before) / c.size;
      c.heading = Math.sin(w.time * 0.4 + i * 1.7) * 0.16 + (vary(this.id, i + 50) - 0.5) * 0.4;
      c.paws += ((dare > 0.4 ? 1 : 0) - c.paws) * damp(4, w.dt);
      c.tuck = 0.5 * (1 - dare);
    });
  }

  draw(s: ShapeBatch, w: Watch): void {
    for (const c of this.row) drawCrawler(s, w, c);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    for (const c of this.row) shadeCrawler(s, w, c);
  }
  pose(crew: Crew, w: Watch): void {
    for (const c of this.row) crew.servant(c, w);
  }
}
