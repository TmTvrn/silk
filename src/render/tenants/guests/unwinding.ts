import { vary } from "../../../shared/math.ts";
import type { Point } from "../../../shared/point.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Crawl } from "../staff/crawler.ts";
import { drawCrawler, shadeCrawler } from "../staff/crawler.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import type { Bed, Kind } from "./wrapped.ts";
import { drawWrapped, shadeWrapped } from "./wrapped.ts";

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
    this.drawRope(s, w);
    drawWrapped(s, w, this.kind, this.bed);
    this.drawOver(s, w);
    this.drawBobbin(s, w);
    drawCrawler(s, w, this.hand);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    this.drawRope(s, w);
    shadeWrapped(s, w, this.bed);
    this.drawBobbin(s, w);
    shadeCrawler(s, w, this.hand);
  }
  pose(crew: Crew, w: Watch): void {
    // Round they go, as it comes off them.
    crew.guest(this.kind, this.bed, w, this.bed.size, Math.sin(this.wound * 0.95) * 0.6);
    crew.servant(this.hand, w);
  }

  private get bobbin(): Point {
    return { x: this.hand.x - this.side * 1.15, y: this.hand.y + 0.32 };
  }
  private drawRope(s: ShapeBatch, w: Watch): void {
    const { x, y } = this.bed;
    s.line(x, y + 0.1, x, y + 2.6, 0.032, 0.026, w.silk, 0.8);
  }
  private drawBobbin(s: ShapeBatch, w: Watch): void {
    const { x, y } = this.bobbin;
    s.shade(x, y, 0.9, 0.35);
    s.spool(x, y - 0.75, x, y + 0.75, 0.42 + 0.24 * (1 - this.bed.full), w.silk, this.wound * 0.3, 0, 0.05, 0);
  }
  /** The end of them, up and down the bobbin as it fills. */
  drawOver(s: ShapeBatch, w: Watch): void {
    const { bed, side, wound } = this;
    const { x, y } = this.bobbin;
    s.line(bed.x + side * 0.3, bed.y - 0.4 - ((wound * 0.07) % 1) * 1.1, x, y + Math.sin(wound * 0.8) * 0.4, 0.02, 0.02, w.silk, 0.95);
  }
}
