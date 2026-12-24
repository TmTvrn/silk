import { vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Tenant } from "../tenant.ts";
import type { Traveller } from "../traveller/traveller.ts";
import type { Watch } from "../watch.ts";
import type { Crawl } from "./crawler.ts";
import { drawCrawler, shadeCrawler } from "./crawler.ts";

const SIZE = 0.58;

/** Those who have somebody over their heads, and go where he goes; or rather, the other way about. */
export class Bearers implements Tenant {
  private readonly me: Traveller;
  private readonly places: readonly number[];
  private readonly who: Crawl[];

  /** `places` is how far each of them is from his feet. */
  constructor(id: number, me: Traveller, shelf: number, places: readonly number[]) {
    this.me = me;
    this.places = places;
    this.who = places.map((x, i) => ({
      x: me.x + x, y: shelf + 0.4, heading: -Math.PI / 2, size: SIZE * (1 - 0.12 * vary(id, i)), walked: vary(id, i + 4), tuck: 0, paws: 0, beat: vary(id, i + 8) * 6, ground: shelf, hands: "up"
    }));
  }

  update(w: Watch): void {
    this.who.forEach((c, i) => {
      const x = this.me.x + (this.places[i] as number);
      c.walked += Math.abs(x - c.x) / c.size;
      c.x = x;
      c.beat += w.dt * 7;
    });
  }
  draw(s: ShapeBatch, w: Watch): void {
    for (const c of this.who) drawCrawler(s, w, c);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    for (const c of this.who) shadeCrawler(s, w, c);
  }
  pose(crew: Crew, w: Watch): void {
    for (const c of this.who) crew.servant(c, w);
  }
}
