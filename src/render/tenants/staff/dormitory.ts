import { damp, distance, vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import type { Crawl } from "./crawler.ts";
import { drawCrawler, shadeCrawler } from "./crawler.ts";

/** The night shift, asleep in a heap, all breathing. One of them is awake. It will not tell. */
export class Dormitory implements Tenant {
  private readonly id: number;
  private readonly heap: Crawl[];
  private readonly rest: readonly number[];
  private readonly x: number;
  private roused = 0;

  constructor(id: number, x: number, y: number, many: number) {
    this.id = id;
    this.x = x;
    this.heap = Array.from({ length: many }, (_, i) => {
      const row = i < many * 0.6 ? 0 : 1;
      const place = row === 0 ? i - (many * 0.6 - 1) / 2 : i - many * 0.6 - (many * 0.4 - 1) / 2;
      return {
        x: x + place * 0.62 + (vary(id, i) - 0.5) * 0.2, y: y + row * 0.42 + vary(id, i + 20) * 0.14,
        heading: (vary(id, i + 40) - 0.5) * 3, size: 0.5 + vary(id, i + 60) * 0.12, walked: vary(id, i + 80), tuck: 1, paws: 0, beat: 0
      };
    });
    this.rest = this.heap.map((c) => c.size);
  }

  update(w: Watch): void {
    const awake = this.heap[this.heap.length - 1] as Crawl;
    this.heap.forEach((c, i) => {
      // Not quite together, as with any roomful of sleepers.
      c.size = (this.rest[i] as number) * (1 + 0.045 * Math.sin(w.time * 1.5 + i * 0.5 + vary(this.id, i)));
      if (c !== awake) c.tuck = 1 - w.jolt * 0.5;
    });
    const near = distance(w.youX - awake.x, w.youY - awake.y) < 9 ? 1 : 0;
    this.roused += (near - this.roused) * damp(near ? 2.2 : 0.7, w.dt);
    awake.tuck = 1 - 0.8 * this.roused;
    // It turns to keep you in sight, and then it waves.
    const to = Math.atan2(awake.x - w.youX, w.youY - awake.y);
    awake.heading += Math.atan2(Math.sin(to - awake.heading), Math.cos(to - awake.heading)) * damp(2.4, w.dt) * this.roused;
    awake.paws = Math.max(0, this.roused - 0.75) * 4 * (Math.sin(w.time * 0.9 + this.id) > 0.2 ? 1 : 0.2);
    awake.beat += w.dt * 7;
  }

  draw(s: ShapeBatch, w: Watch): void {
    this.drawBed(s, w);
    for (const c of this.heap) drawCrawler(s, w, c);
  }
  pose(crew: Crew, w: Watch): void {
    for (const c of this.heap) crew.servant(c, w);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    this.drawBed(s, w);
    for (const c of this.heap) shadeCrawler(s, w, c);
  }
  private drawBed(s: ShapeBatch, w: Watch): void {
    const mid = this.heap[0] as Crawl;
    // Somebody has put something soft under them.
    const w0 = this.heap.length * 0.19;
    s.shade(this.x, mid.y - 0.2, w0 + 1, 0.35);
    s.wound(this.x - w0, mid.y - 0.3, this.x + w0, mid.y - 0.34, 0.3, 0.3, w.silk, 0.6, 0, 0, 1.2);
  }
}
