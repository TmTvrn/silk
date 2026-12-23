import { vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crawl } from "../staff/crawler.ts";
import { drawCrawler } from "../staff/crawler.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import type { Bed, Kind } from "./wrapped.ts";
import { drawWrapped } from "./wrapped.ts";

/** Waste not, want not. One end of a guest, a bobbin, and somebody small to turn it. There is less of them each time. */
export class Unwinding implements Tenant {
  private readonly id: number;
  private readonly kind: Kind;
  private readonly bed: Bed;
  private readonly hand: Crawl;
  private readonly side: number;
  private wound = 0;

  constructor(id: number, x: number, y: number, side: number, kind: Kind, full: number) {
    this.id = id;
    this.kind = kind;
    this.side = side;
    this.bed = { x, y, size: 1.3, angle: 0, effort: 0, clock: vary(id, 1) * 9, pushAt: 0, pushSide: 1, push: 0, full };
    this.hand = { x: x + side * 3.5, y: y - 1.5, heading: side * 1.25, size: 0.52, walked: 0, tuck: 0.1, paws: 1, beat: 0 };
  }

  update(w: Watch): void {
    // It winds a while, stops to look at the work, and goes on.
    const working = (w.time * 0.16 + vary(this.id, 2)) % 1 < 0.78 && w.jolt < 0.3;
    if (working) {
      this.wound += w.dt * 1.6;
      this.hand.beat += w.dt * 9;
    }
    this.hand.tuck = working ? 0.1 : 0.3;
    const { bed } = this;
    bed.clock += w.dt;
    // Being turned, they nod.
    bed.angle = Math.sin(this.wound * 1.9) * 0.05;
    bed.effort = 0.05;
  }

  draw(s: ShapeBatch, w: Watch): void {
    const { bed, hand, side, wound } = this;
    const bx = hand.x - side * 1.15;
    const by = hand.y + 0.32;
    s.line(bed.x, bed.y + 0.1, bed.x, bed.y + 2.6, 0.032, 0.026, w.silk, 0.8);
    drawWrapped(s, w, this.kind, bed);
    // The end of them, up and down the bobbin as it fills.
    const from = bed.y - 0.4 - ((wound * 0.07) % 1) * 1.1;
    s.line(bed.x + side * 0.3, from, bx, by + Math.sin(wound * 0.8) * 0.4, 0.02, 0.02, w.silk, 0.95);
    s.shade(bx, by, 0.9, 0.35);
    s.spool(bx, by - 0.75, bx, by + 0.75, 0.42 + 0.24 * (1 - bed.full), w.silk, wound * 0.3, 0, 0.05, 0);
    drawCrawler(s, w, hand);
  }
}
