import { damp, distance, vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { drawCrawler, shadeCrawler } from "../staff/crawler.ts";
import type { Crawl } from "../staff/crawler.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Watch } from "../watch.ts";
import type { Guest } from "./guest.ts";

/** Seconds of patting. */
const PATS = 1.7;

/** One of the staff, who sits by the bed. When its guest is restless it comes over and sees to them. */
export class Nurse implements Crawl {
  x: number;
  y: number;
  heading = 2.6;
  readonly size: number;
  walked = 0;
  tuck = 0.5;
  paws = 0;
  beat = 0;
  /** How much of the fight it has taken out of them, 0 to 1. */
  soothing = 0;
  private readonly homeX: number;
  private readonly homeY: number;
  private called = 0;
  private patting = 0;

  constructor(id: number, x: number, y: number, size: number) {
    const o = vary(id, 31) > 0.5 ? 1 : -1;
    this.homeX = x + o * size * (1.7 + vary(id, 32) * 0.5);
    this.homeY = y + size * (0.5 + vary(id, 33) * 0.7);
    this.x = this.homeX;
    this.y = this.homeY;
    this.size = 0.5 + vary(id, 34) * 0.1;
  }

  update(w: Watch, wanted: boolean, g: Guest): void {
    const o = this.homeX > g.x ? 1 : -1;
    this.called = wanted ? this.called + w.dt : 0;
    if (wanted && this.called > 0.25 && this.patting <= 0) this.patting = PATS + 0.6;
    const going = this.patting > 0;
    const tx = going ? g.x + o * g.size * 0.62 : this.homeX;
    const ty = going ? g.y - g.size * 0.45 : this.homeY;
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = distance(dx, dy);
    const there = d < 0.12;
    // It does not hurry. It has never needed to.
    const step = there ? 0 : Math.min(d, 1.9 * w.dt * Math.min(1, 0.35 + d));
    if (step > 0) {
      this.x += (dx / d) * step;
      this.y += (dy / d) * step;
      this.walked += step / this.size;
    }
    const face = there ? (going ? Math.atan2(this.x - g.x, 0.001) : 2.6) : Math.atan2(-dx, dy);
    this.heading += Math.atan2(Math.sin(face - this.heading), Math.cos(face - this.heading)) * damp(9, w.dt);
    const pats = going && there;
    if (pats) this.patting -= w.dt;
    this.paws += ((pats ? 1 : 0) - this.paws) * damp(12, w.dt);
    this.beat += w.dt * (pats ? 8.5 : 0);
    this.soothing += ((pats ? 1 : 0) - this.soothing) * damp(pats ? 2.4 : 1.2, w.dt);
    this.tuck += ((!going && there ? 0.5 : 0) - this.tuck) * damp(5, w.dt);
  }

  draw(s: ShapeBatch, w: Watch): void {
    this.drawThread(s, w);
    drawCrawler(s, w, this);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    this.drawThread(s, w);
    shadeCrawler(s, w, this);
  }
  pose(crew: Crew, w: Watch): void {
    crew.servant(this, w);
  }
  private drawThread(s: ShapeBatch, w: Watch): void {
    s.line(this.x, this.y, this.homeX, this.homeY + 0.4, 0.016, 0.02, w.silk, 0.5);
  }
}
